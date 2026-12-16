import {
  BALANCE_REFRESH_MS,
  BALANCE_RETRY_MS,
  BILLING_API_PATH,
  COUNTDOWN_TICK_MS,
} from '../shared/constants.ts'
import type { BillingDto, Currency } from '../shared/types.ts'
import {
  groupWallets,
  isSupportedCurrency,
  resolveInitialCurrency,
  type AccountClientMetadata,
  type AccountRemote,
  type AccountUpdate,
  type BillingClientContext,
  type WalletGroup,
} from './account.ts'
import { isBillingDto } from './dto.ts'

const CURRENCY_STORAGE_KEY = 'dsh-deepseek-billing:currency'
const PRICE_CLIENT_RETRY_MS = 60_000
const PRICE_FETCH_TIMEOUT_MS = 15_000
const FOCUS_REFRESH_MIN_AGE_MS = 30_000
const PRICE_FOLLOW_UP_DELAYS_MS = [700, 1_500, 3_000, 5_000, 8_000, 10_000, 15_000]
const ACCOUNT_WATCH_RETRY_MIN_MS = 5_000
const ACCOUNT_WATCH_RETRY_MAX_MS = 30_000

export type AccountDisplayState = 'unknown' | 'loading' | 'signedOut' | 'ready' | 'unavailable'

export interface BillingStoreSnapshot {
  now: number
  pricing: BillingDto | null
  pricingFetching: boolean
  pricingError: boolean
  currency: Currency
  /** True once a DSH DeepSeek account remote is attached and access is granted. */
  accountAvailable: boolean
  accountState: AccountDisplayState
  accountFetching: boolean
  accountError: boolean
  accountUpdatedAt: number | null
  wallets: WalletGroup[]
}

type Listener = () => void

function readStoredCurrency(): string | null {
  if (typeof document === 'undefined') return null
  try {
    return globalThis.localStorage?.getItem(CURRENCY_STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function persistCurrency(currency: Currency): void {
  if (typeof document === 'undefined') return
  try {
    globalThis.localStorage?.setItem(CURRENCY_STORAGE_KEY, currency)
  } catch {
    // A storage refusal only loses the preference; pricing stays usable.
  }
}

function bootVersion(): string {
  const boot = (globalThis as {
    __DSH_BOOT__?: { release?: { version?: unknown } }
  }).__DSH_BOOT__
  const version = boot?.release?.version
  return typeof version === 'string' && version.length > 0 ? version : '0.0.0'
}

function abortableDelay(signal: AbortSignal, milliseconds: number): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve()
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, milliseconds)
    const onAbort = (): void => {
      window.clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Browser-local data and refresh coordinator.
 *
 * Price data is always available. A DSH account remote is attached only when
 * the account service exists and the calling peer has account/watch access, so
 * a profile without account integration still gets the pricing row, and a
 * signed-out or revoked account cannot keep showing a stale wallet.
 */
export class BillingStore {
  private readonly ctx: BillingClientContext
  private snapshot: BillingStoreSnapshot
  private readonly listeners = new Set<Listener>()
  private retained = 0
  private disposed = false
  private tickTimer: number | null = null
  private priceFollowUpTimer: number | null = null
  private priceFollowUpAttempt = 0
  private pricingInFlight = false
  private pricingAbort: AbortController | null = null
  private nextPricingRequestAt = 0
  private balanceInFlight = false
  private nextBalanceRequestAt = 0
  private lastBalanceAttemptAt = 0
  private balanceFailures = 0
  private account: AccountRemote | null = null
  private accountGeneration = 0
  private accountNeedsRefresh = false
  private accountWatch: AbortController | null = null
  private currencyChosenByUser: boolean

  constructor(ctx: BillingClientContext) {
    this.ctx = ctx
    const locale = ctx.locale.getSnapshot().active
    const storedCurrency = readStoredCurrency()
    this.currencyChosenByUser = storedCurrency !== null && isSupportedCurrency(storedCurrency)
    this.snapshot = {
      now: Date.now(),
      pricing: null,
      pricingFetching: false,
      pricingError: false,
      currency: resolveInitialCurrency(locale, storedCurrency),
      accountAvailable: false,
      accountState: 'unavailable',
      accountFetching: false,
      accountError: false,
      accountUpdatedAt: null,
      wallets: [],
    }
  }

  getSnapshot = (): BillingStoreSnapshot => this.snapshot

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  retain(): void {
    if (this.disposed) return
    this.retained += 1
    if (this.retained > 1) return
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('focus', this.onFocus)
    if (this.account !== null) this.startAccountWatch()
    this.tick()
  }

  release(): void {
    this.retained = Math.max(0, this.retained - 1)
    if (this.retained > 0 || this.disposed) return
    this.detachListeners()
    this.clearTickTimer()
    this.cancelPriceFollowUp()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.retained = 0
    this.detachListeners()
    this.clearTickTimer()
    this.cancelPriceFollowUp()
    this.stopAccountWatch()
    this.account = null
    this.accountGeneration += 1
    this.pricingAbort?.abort()
    this.pricingAbort = null
    this.listeners.clear()
  }

  setCurrency(currency: Currency): void {
    if (this.disposed || !isSupportedCurrency(currency)) return
    const changed = this.snapshot.currency !== currency
    this.currencyChosenByUser = true
    persistCurrency(currency)
    if (changed) this.patch({ currency })
  }

  /** Attach the account remote offered by a permission-gated child injection. */
  attachAccount(remote: AccountRemote): void {
    if (this.disposed || this.account === remote) return
    if (this.account !== null) this.stopAccountWatch()
    this.account = remote
    this.accountGeneration += 1
    this.accountNeedsRefresh = true
    this.balanceFailures = 0
    this.lastBalanceAttemptAt = 0
    this.nextBalanceRequestAt = 0
    this.patch({
      accountAvailable: true,
      accountState: 'loading',
      accountError: false,
      wallets: [],
      accountUpdatedAt: null,
    })
    this.startAccountWatch()
    if (this.retained === 0) return
    if (!this.balanceInFlight) void this.requestBalance({ manual: true })
  }

  detachAccount(): void {
    if (this.account === null && !this.snapshot.accountAvailable) return
    this.account = null
    this.accountGeneration += 1
    this.accountNeedsRefresh = false
    this.balanceFailures = 0
    this.stopAccountWatch()
    this.nextBalanceRequestAt = 0
    this.patch({
      accountAvailable: false,
      accountState: 'unavailable',
      accountFetching: false,
      accountError: false,
      accountUpdatedAt: null,
      wallets: [],
    })
  }

  refreshNow(): void {
    if (this.disposed) return
    this.cancelPriceFollowUp()
    void this.requestPricing({ manual: true })
    void this.requestBalance({ manual: true })
  }

  private patch(patch: Partial<BillingStoreSnapshot>): void {
    if (this.disposed) return
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of [...this.listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('deepseek-billing: subscriber failed', error)
      }
    }
  }

  private detachListeners(): void {
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('focus', this.onFocus)
  }

  private readonly onVisibility = (): void => {
    if (this.disposed) return
    if (document.visibilityState === 'hidden') {
      this.clearTickTimer()
      return
    }
    this.tick()
    this.requestBalance({ wake: true })
  }

  private readonly onFocus = (): void => {
    if (this.disposed) return
    this.tick()
    this.requestBalance({ wake: true })
  }

  private clearTickTimer(): void {
    if (this.tickTimer !== null) {
      window.clearTimeout(this.tickTimer)
      this.tickTimer = null
    }
  }

  private scheduleTick(): void {
    this.clearTickTimer()
    if (this.disposed || this.retained === 0 || document.visibilityState === 'hidden') return
    const delay = COUNTDOWN_TICK_MS - (Date.now() % COUNTDOWN_TICK_MS) + 50
    this.tickTimer = window.setTimeout(() => {
      this.tickTimer = null
      this.tick()
    }, delay)
  }

  private tick(): void {
    if (this.disposed || this.retained === 0 || document.visibilityState === 'hidden') return
    const now = Date.now()
    this.patch({ now })
    this.maybeRequestPricing(now)
    this.maybeRequestBalance(now)
    this.scheduleTick()
  }

  private maybeRequestPricing(now: number): void {
    if (this.pricingInFlight || this.disposed) return
    if (this.snapshot.pricing?.refreshing === true) {
      if (this.priceFollowUpTimer === null) this.schedulePriceFollowUp()
      return
    }
    if (now < this.nextPricingRequestAt) return
    void this.requestPricing()
  }

  private maybeRequestBalance(now: number): void {
    if (this.account === null || this.balanceInFlight || this.disposed) return
    if (this.accountNeedsRefresh) this.nextBalanceRequestAt = 0
    if (now < this.nextBalanceRequestAt) return
    void this.requestBalance()
  }

  private async requestPricing(options: { manual?: boolean; followUp?: boolean } = {}): Promise<void> {
    if (this.disposed || this.pricingInFlight) return
    const followUp = options.followUp === true
    if (followUp) {
      if (this.snapshot.pricing?.refreshing !== true) return
    } else {
      this.cancelPriceFollowUp()
      if (options.manual !== true) {
        if (Date.now() < this.nextPricingRequestAt) return
        if (this.snapshot.pricing?.refreshing === true) return
      }
    }

    this.pricingInFlight = true
    this.patch({ pricingFetching: true })
    const controller = new AbortController()
    this.pricingAbort = controller
    const timeout = window.setTimeout(() => controller.abort(), PRICE_FETCH_TIMEOUT_MS)
    try {
      const response = await fetch(options.manual === true ? `${BILLING_API_PATH}?refresh=1` : BILLING_API_PATH, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`pricing route returned HTTP ${response.status}`)
      const body: unknown = await response.json()
      if (!isBillingDto(body)) throw new Error('pricing route returned an unexpected payload')
      if (this.disposed) return
      this.patch({ pricing: body, pricingError: false })
      this.nextPricingRequestAt = body.nextCheckAt
      if (body.refreshing && this.retained > 0) this.schedulePriceFollowUp()
      else if (!body.refreshing) this.cancelPriceFollowUp()
    } catch {
      if (this.disposed) return
      this.patch({ pricingError: true })
      this.nextPricingRequestAt = Date.now() + PRICE_CLIENT_RETRY_MS
    } finally {
      window.clearTimeout(timeout)
      if (this.pricingAbort === controller) this.pricingAbort = null
      if (!this.disposed) {
        this.pricingInFlight = false
        this.patch({ pricingFetching: false })
      }
    }
  }

  private schedulePriceFollowUp(): void {
    if (this.disposed || this.priceFollowUpTimer !== null) return
    const index = Math.min(this.priceFollowUpAttempt, PRICE_FOLLOW_UP_DELAYS_MS.length - 1)
    const delay = PRICE_FOLLOW_UP_DELAYS_MS[index] ?? 15_000
    this.priceFollowUpAttempt += 1
    this.priceFollowUpTimer = window.setTimeout(() => {
      this.priceFollowUpTimer = null
      if (this.disposed || this.retained === 0) return
      if (document.visibilityState === 'hidden') return
      if (this.snapshot.pricing?.refreshing !== true) {
        this.priceFollowUpAttempt = 0
        return
      }
      void this.requestPricing({ followUp: true })
    }, delay)
  }

  private cancelPriceFollowUp(): void {
    if (this.priceFollowUpTimer !== null) {
      window.clearTimeout(this.priceFollowUpTimer)
      this.priceFollowUpTimer = null
    }
    this.priceFollowUpAttempt = 0
  }

  private clientMetadata(): AccountClientMetadata {
    return {
      version: bootVersion(),
      locale: this.ctx.locale.getSnapshot().active,
      timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
    }
  }

  private async requestBalance(options: { manual?: boolean; wake?: boolean } = {}): Promise<void> {
    const remote = this.account
    if (remote === null || this.disposed || this.balanceInFlight) return
    const now = Date.now()
    if (options.manual !== true) {
      if (options.wake === true) {
        if (this.snapshot.accountError) return
        if (now - this.lastBalanceAttemptAt < FOCUS_REFRESH_MIN_AGE_MS) return
      } else if (now < this.nextBalanceRequestAt) {
        return
      }
    }

    this.lastBalanceAttemptAt = now
    this.balanceInFlight = true
    this.accountNeedsRefresh = false
    const generation = this.accountGeneration
    this.patch({
      accountFetching: true,
      ...(this.snapshot.accountState === 'unknown' ? { accountState: 'loading' as const } : {}),
    })
    try {
      const state = await remote.getState()
      if (this.disposed || this.account !== remote || generation !== this.accountGeneration) return
      if (!state.ok) throw new Error('account state read failed')
      if (state.value?.status !== 'credential-stored') {
        this.applySignedOut()
        return
      }
      const balance = await remote.getBalance(this.clientMetadata())
      if (this.disposed || this.account !== remote || generation !== this.accountGeneration) return
      if (!balance.ok) throw new Error('account balance read failed')
      if (balance.value === null || balance.value === undefined) {
        this.applySignedOut()
        return
      }
      if (balance.value.status !== 'ready') throw new Error('account balance read failed')
      const wallets = groupWallets(balance.value)
      const completedAt = Date.now()
      this.balanceFailures = 0
      this.nextBalanceRequestAt = completedAt + BALANCE_REFRESH_MS
      const autoCurrency = this.autoCurrency(wallets)
      this.patch({
        accountState: 'ready',
        wallets,
        accountError: false,
        accountUpdatedAt: completedAt,
        ...(autoCurrency === null ? {} : { currency: autoCurrency }),
      })
    } catch {
      if (this.disposed || this.account !== remote || generation !== this.accountGeneration) return
      this.balanceFailures += 1
      const failedAt = Date.now()
      this.nextBalanceRequestAt = failedAt +
        Math.min(BALANCE_REFRESH_MS, BALANCE_RETRY_MS * (2 ** (this.balanceFailures - 1)))
      this.patch({
        accountState: this.snapshot.accountState === 'ready' ? 'ready' : 'unavailable',
        accountError: true,
      })
    } finally {
      if (!this.disposed) {
        this.balanceInFlight = false
        this.patch({ accountFetching: false })
        if (this.accountNeedsRefresh && this.account !== null && this.retained > 0) {
          this.accountNeedsRefresh = false
          this.nextBalanceRequestAt = 0
          void this.requestBalance({ manual: true })
        }
      }
    }
  }

  private autoCurrency(wallets: WalletGroup[]): Currency | null {
    if (this.currencyChosenByUser || wallets.length === 0) return null
    const currencies = new Set(wallets.map(wallet => wallet.currency))
    if (currencies.size !== 1) return null
    const [only] = currencies
    return only !== undefined && only !== this.snapshot.currency ? only : null
  }

  private applySignedOut(): void {
    const now = Date.now()
    this.balanceFailures = 0
    this.nextBalanceRequestAt = now + BALANCE_REFRESH_MS
    this.patch({
      accountState: 'signedOut',
      wallets: [],
      accountError: false,
      accountUpdatedAt: null,
    })
  }

  private startAccountWatch(): void {
    const remote = this.account
    if (remote?.watch === undefined || this.accountWatch !== null || this.disposed) return
    const controller = new AbortController()
    this.accountWatch = controller
    void this.runAccountWatch(remote, controller)
  }

  /**
   * The cached wallet belongs to the stream that produced it. A reconnect can
   * follow a credential change, so discard it and read the accepted account
   * again instead of continuing to show the previous account's balance.
   */
  private resyncAccountAfterWatchReconnect(): void {
    if (this.disposed || this.account === null) return
    this.accountGeneration += 1
    this.accountNeedsRefresh = true
    this.balanceFailures = 0
    this.nextBalanceRequestAt = 0
    this.patch({
      accountState: 'loading',
      wallets: [],
      accountError: false,
      accountUpdatedAt: null,
    })
    if (this.retained > 0 && !this.balanceInFlight) {
      this.accountNeedsRefresh = false
      void this.requestBalance({ manual: true })
    }
  }

  private stopAccountWatch(): void {
    if (this.accountWatch !== null) {
      this.accountWatch.abort()
      this.accountWatch = null
    }
  }

  private async runAccountWatch(remote: AccountRemote, controller: AbortController): Promise<void> {
    const watch = remote.watch
    if (watch === undefined) return
    let retry = ACCOUNT_WATCH_RETRY_MIN_MS
    let connected = false
    while (!controller.signal.aborted && this.account === remote && !this.disposed) {
      if (connected) this.resyncAccountAfterWatchReconnect()
      try {
        for await (const update of watch.call(remote, controller.signal)) {
          if (controller.signal.aborted) break
          retry = ACCOUNT_WATCH_RETRY_MIN_MS
          this.consumeAccountUpdate(update)
        }
      } catch {
        // A closed carrier is retried with bounded backoff below.
      }
      connected = true
      if (controller.signal.aborted || this.account !== remote || this.disposed) break
      await abortableDelay(controller.signal, retry)
      retry = Math.min(ACCOUNT_WATCH_RETRY_MAX_MS, retry * 2)
    }
    if (this.accountWatch === controller) this.accountWatch = null
  }

  private consumeAccountUpdate(update: AccountUpdate): void {
    if (this.disposed) return
    const status = update.state?.status
    if (status === 'signed-out') {
      this.accountGeneration += 1
      this.accountNeedsRefresh = false
      this.applySignedOut()
      return
    }
    if (status !== 'credential-stored') return
    const credentialsChanged = update.type === 'credentials-changed'
    if (!credentialsChanged && (this.snapshot.accountState === 'ready' || this.snapshot.accountState === 'loading')) {
      return
    }
    this.accountGeneration += 1
    this.accountNeedsRefresh = true
    this.balanceFailures = 0
    this.nextBalanceRequestAt = 0
    this.patch({
      wallets: [],
      accountState: 'loading',
      accountError: false,
      accountUpdatedAt: null,
    })
    if (!this.balanceInFlight && this.retained > 0) {
      this.accountNeedsRefresh = false
      void this.requestBalance({ manual: true })
    }
  }
}
