import * as React from 'react'
import {
  BALANCE_REFRESH_MS,
  OFFICIAL_PROVIDER_IDS,
  PRICE_TTL_MS,
} from '../shared/constants.ts'
import {
  DAY_MINUTES,
  dayHorizon,
  periodState,
} from '../shared/calendar.ts'
import type { BeijingDayInfo, DayHorizon, PeriodState } from '../shared/calendar.ts'
import {
  durationParts,
  formatAge,
  formatBalance,
  formatDateTime,
  formatPrice,
} from '../shared/format.ts'
import {
  CURRENCIES,
  PRICE_KINDS,
} from '../shared/types.ts'
import type {
  Currency,
  Period,
  PricingModel,
  SourceErrorCode,
} from '../shared/types.ts'
import type { AccountRemote, WalletGroup } from './account.ts'
import {
  createTranslator,
  dictionaries,
  LOCALE_NS,
  type LocaleBinding,
  type MessageKey,
  type Translator,
} from './i18n.ts'
import { placePanel, type PanelPosition } from './position.ts'
import { BillingStore } from './store.ts'
import { DOCK_CSS } from './styles.ts'

const PACKAGE_NAME = '@jiangyang5157/dsh-deepseek-billing'
const STYLE_ID = `${PACKAGE_NAME}/dock`
const SLOT = 'conversation.composer.dock'
const CELL_ID = 'deepseek-billing'
const CELL_ORDER = 2
const HORIZON_TICKS = ['00', '06', '12', '18', '24'] as const

type Freshness = 'live' | 'updating' | 'bundled' | 'stale' | 'error'
type ChipTone = 'accent' | 'success' | 'warn' | 'error'

const FRESHNESS_KEY: Record<Freshness, MessageKey> = {
  live: 'fresh.live',
  updating: 'fresh.updating',
  bundled: 'fresh.bundled',
  stale: 'fresh.stale',
  error: 'fresh.error',
}

const SOURCE_ERROR_KEY: Record<SourceErrorCode, MessageKey> = {
  network: 'error.network',
  http: 'error.http',
  parse: 'error.parse',
  format: 'error.format',
}

const PROVIDER_LABEL: Record<string, MessageKey> = {
  'deepseek-account': 'provider.account',
  'deepseek-official': 'provider.official',
}

interface ModelSelection {
  provider: string
  model: string
}

interface ModelSelectionProjection {
  lastUsed?: ModelSelection | null
  next?: ModelSelection | null
}

interface PortalProps {
  children?: React.ReactNode
}

interface SlotProps {
  useProjection(name: string): unknown
  useDocumentPortal(): React.ComponentType<PortalProps>
}

interface ClientLocale extends LocaleBinding {
  subscribe(listener: () => void): () => void
  getSnapshot(): { active: string }
}

interface SlotsService {
  inject(slot: string, callback: () => (() => void) | void): () => void
  register(
    options: { name: string; id: string; order?: number },
    component: React.ComponentType<SlotProps>,
  ): () => void
}

interface RemoteAccessService {
  whenAccess(action: string, callback: () => (() => void) | void): () => void
}

interface AccountScope {
  remote: { account: AccountRemote }
  remoteAccess: RemoteAccessService
  effect(setup: () => (() => void) | void, label?: string): unknown
}

interface ClientContext {
  locale: ClientLocale
  slots: SlotsService
  effect(setup: () => (() => void) | void, label?: string): unknown
  inject(services: readonly string[], callback: (scope: AccountScope) => void): unknown
}

interface BillingDockProps extends SlotProps {
  store: BillingStore
  t: Translator
  locale: ClientLocale
}

interface PillView {
  error: boolean
  periodLabel: string | null
  switchLabel: string | null
  countdown: string | null
  freshnessFlag: string | null
  balanceText: string | null
  balanceStale: boolean
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

function minuteLabel(minute: number): string {
  return `${pad2(Math.floor(minute / 60))}:${pad2(minute % 60)}`
}

function selectionFromProjection(value: unknown): ModelSelection | null {
  if (value === null || typeof value !== 'object') return null
  const projection = value as ModelSelectionProjection
  for (const candidate of [projection.next, projection.lastUsed]) {
    if (
      candidate !== null &&
      candidate !== undefined &&
      typeof candidate.provider === 'string' &&
      candidate.provider.length > 0 &&
      typeof candidate.model === 'string' &&
      candidate.model.length > 0
    ) {
      return { provider: candidate.provider, model: candidate.model }
    }
  }
  return null
}

function providerLabel(provider: string, t: Translator): string {
  const key = PROVIDER_LABEL[provider]
  return key === undefined ? provider : t(key)
}

function formatRemaining(milliseconds: number, t: Translator): string {
  const parts = durationParts(milliseconds)
  if (parts.expired) return t('duration.expired')
  if (parts.lessThanMinute) return t('duration.lessThanMinute')
  if (parts.days > 0) {
    return parts.hours > 0
      ? t('duration.daysHours', { days: parts.days, hours: parts.hours })
      : t('duration.days', { days: parts.days })
  }
  if (parts.hours > 0) {
    return parts.minutes > 0
      ? t('duration.hoursMinutes', { hours: parts.hours, minutes: parts.minutes })
      : t('duration.hours', { hours: parts.hours })
  }
  return t('duration.minutes', { minutes: parts.minutes })
}

function dayTag(day: BeijingDayInfo, t: Translator): { label: string; tone?: ChipTone } {
  if (!day.holidayCoverage) return { label: t('day.uncovered'), tone: 'warn' }
  if (day.kind === 'weekend') return { label: t('day.weekend'), tone: 'accent' }
  if (day.kind === 'holiday') return { label: t('day.holiday'), tone: 'accent' }
  return { label: t('day.weekday') }
}

function dayHint(day: BeijingDayInfo, t: Translator): { text: string; warn: boolean } | null {
  if (!day.holidayCoverage) return { text: t('period.uncoveredHint'), warn: true }
  if (day.kind === 'weekend') return { text: t('day.weekendHint'), warn: false }
  if (day.kind === 'holiday') return { text: t('day.holidayHint'), warn: false }
  return null
}

function pricesAreHalfPrice(models: PricingModel[], currency: Currency): boolean {
  let found = false
  for (const model of models) {
    const prices = model.prices[currency]
    if (prices === undefined) continue
    found = true
    for (const kind of PRICE_KINDS) {
      if (Math.abs(prices.offPeak[kind] * 2 - prices.peak[kind]) > 1e-9) return false
    }
  }
  return found
}

function samePosition(left: PanelPosition, right: PanelPosition): boolean {
  return left.placement === right.placement &&
    left.left === right.left &&
    left.top === right.top &&
    left.bottom === right.bottom &&
    left.width === right.width &&
    left.maxHeight === right.maxHeight
}

function isOfficialProvider(provider: string): boolean {
  return (OFFICIAL_PROVIDER_IDS as readonly string[]).includes(provider)
}

function freshTone(freshness: Freshness): string {
  return freshness
}

function Horizon({ horizon, t }: { horizon: DayHorizon; t: Translator }): React.ReactElement {
  const tag = dayTag(horizon.day, t)
  const segmentText = horizon.segments
    .map(segment => t('chart.segment', {
      period: segment.period === 'peak' ? t('period.peak') : t('period.offPeak'),
      from: minuteLabel(segment.from),
      to: minuteLabel(segment.to),
    }))
    .join(', ')
  const allDay = horizon.segments.length === 1 &&
    horizon.segments[0]?.period === 'offPeak' &&
    horizon.segments[0]?.from === 0 &&
    horizon.segments[0]?.to === DAY_MINUTES
  const ariaLabel = allDay
    ? t('chart.allDayOffPeak')
    : t('chart.horizonAria', { segments: segmentText })
  const nowPercent = Math.max(0, Math.min(100, (horizon.day.minutes / DAY_MINUTES) * 100))

  return (
    <>
      <div className="dsb-horizonHead">
        <span>{t('period.today')}</span>
        <span className="dsb-chip" data-tone={tag.tone}>{tag.label}</span>
      </div>
      <div className="dsb-horizon" role="img" aria-label={ariaLabel}>
        <div className="dsb-horizonTrack">
          {horizon.segments
            .filter(segment => segment.period === 'peak')
            .map(segment => (
              <span
                key={`${segment.from}-${segment.to}`}
                className="dsb-horizonPeak"
                style={{
                  left: `${(segment.from / DAY_MINUTES) * 100}%`,
                  width: `${((segment.to - segment.from) / DAY_MINUTES) * 100}%`,
                }}
              />
            ))}
        </div>
        <span
          className="dsb-horizonNow"
          style={{ left: `${nowPercent}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="dsb-horizonTicks" aria-hidden="true">
        {HORIZON_TICKS.map(tick => <span key={tick}>{tick}</span>)}
      </div>
    </>
  )
}

/**
 * The day's peak bands in the composer row. The larger panel horizon carries
 * labels and ticks; this one keeps the same geometry so the row and the panel
 * read as one instrument rather than two unrelated indicators.
 */
function MiniHorizon({ horizon, t }: { horizon: DayHorizon; t: Translator }): React.ReactElement {
  const nowPercent = Math.max(0, Math.min(100, (horizon.day.minutes / DAY_MINUTES) * 100))
  return (
    <span className="dsb-miniHorizon" aria-hidden="true" title={t('period.today')}>
      <span className="dsb-miniTrack">
        {horizon.segments
          .filter(segment => segment.period === 'peak')
          .map(segment => (
            <span
              key={`${segment.from}-${segment.to}`}
              className="dsb-miniPeak"
              style={{
                left: `${(segment.from / DAY_MINUTES) * 100}%`,
                width: `${((segment.to - segment.from) / DAY_MINUTES) * 100}%`,
              }}
            />
          ))}
      </span>
      <span className="dsb-miniNow" style={{ left: `${nowPercent}%` }} />
    </span>
  )
}

interface PriceTableProps {
  models: PricingModel[]
  currency: Currency
  activePeriod: Period | null
  currentModelId: string | null
  t: Translator
  locale: string
}

function PriceTable({
  models,
  currency,
  activePeriod,
  currentModelId,
  t,
  locale,
}: PriceTableProps): React.ReactElement {
  const periods: Period[] = ['offPeak', 'peak']
  return (
    <div className="dsb-tableWrap">
      <table className="dsb-table">
        <caption className="dsb-srOnly">{t('price.tableCaption', { currency })}</caption>
        <thead>
          <tr>
            <th scope="col" className="dsb-colRail" aria-hidden="true" />
            <th scope="col" className="dsb-colModel">{t('price.model')}</th>
            <th scope="col" className="dsb-colPeriod">{t('price.period')}</th>
            <th scope="col" className="dsb-colNumber">{t('price.cacheHit')}</th>
            <th scope="col" className="dsb-colNumber">{t('price.cacheMiss')}</th>
            <th scope="col" className="dsb-colNumber">{t('price.output')}</th>
          </tr>
        </thead>
        {models.map((model, modelIndex) => {
            const prices = model.prices[currency]
            return (
              <React.Fragment key={model.id}>
                <tbody>
                {periods.map((period, index) => {
                  const active = activePeriod === period
                  const current = currentModelId === model.id
                  return (
                    <tr
                      key={`${model.id}-${period}`}
                      className="dsb-dataRow"
                      data-active={active ? 'true' : undefined}
                      data-current={current ? 'true' : undefined}
                    >
                      <td className="dsb-rowRail" aria-hidden="true" />
                      {index === 0
                        ? (
                          <th scope="rowgroup" rowSpan={2} className="dsb-modelCell">
                            <span className="dsb-modelName">{model.id}</span>
                            {model.version !== null
                              ? <span className="dsb-modelMeta">{model.version}</span>
                              : null}
                            {current
                              ? <span className="dsb-currentTag">{t('session.currentTag')}</span>
                              : null}
                          </th>
                          )
                        : null}
                      <td className="dsb-periodCell">
                        {period === 'peak' ? t('period.peakShort') : t('period.offPeakShort')}
                        {active
                          ? <span className="dsb-srOnly"> {t('price.currentPeriod')}</span>
                          : null}
                      </td>
                      {prices === undefined
                        ? (
                          <td className="dsb-priceUnavailable" colSpan={3}>
                            {t('price.notListed')}
                          </td>
                          )
                        : PRICE_KINDS.map(kind => (
                          <td key={kind} className="dsb-priceCell">
                            {formatPrice(prices[period][kind], currency, locale)}
                          </td>
                        ))}
                    </tr>
                  )
                })}
                </tbody>
                {modelIndex < models.length - 1
                  ? (
                    <tbody aria-hidden="true">
                      <tr className="dsb-groupGap">
                        <td colSpan={6} />
                      </tr>
                    </tbody>
                    )
                  : null}
              </React.Fragment>
            )
          })}
      </table>
    </div>
  )
}

function WalletBlock({
  wallet,
  t,
  locale,
}: {
  wallet: WalletGroup
  t: Translator
  locale: string
}): React.ReactElement {
  const total = wallet.total
  const toppedUpShare = total > 0 ? Math.max(0, Math.min(100, (wallet.toppedUp / total) * 100)) : 0
  const grantedShare = total > 0 ? Math.max(0, Math.min(100, (wallet.granted / total) * 100)) : 0
  const totalText = formatBalance(total, wallet.currency, locale)
  const toppedUpText = formatBalance(wallet.toppedUp, wallet.currency, locale)
  const grantedText = formatBalance(wallet.granted, wallet.currency, locale)
  const compositionAria = t('balance.compositionAria', {
    currency: wallet.currency,
    total: totalText,
    toppedUp: toppedUpText,
    granted: grantedText,
  })

  return (
    <div className="dsb-wallet">
      <div className="dsb-walletHead">
        <span className="dsb-walletLabel">{wallet.currency}</span>
        <span className="dsb-walletAmount">{totalText}</span>
      </div>
      {total > 0
        ? (
          <div className="dsb-walletBar" role="img" aria-label={compositionAria}>
            {toppedUpShare > 0
              ? <span className="dsb-walletTopped" style={{ width: `${toppedUpShare}%` }} />
              : null}
            {grantedShare > 0
              ? <span className="dsb-walletGranted" style={{ width: `${grantedShare}%` }} />
              : null}
          </div>
          )
        : null}
      <div className="dsb-walletLegend">
        <span className="dsb-legendItem" data-kind="toppedUp">
          <span className="dsb-swatch" data-kind="toppedUp" aria-hidden="true" />
          {t('balance.toppedUp')} {toppedUpText}
        </span>
        <span className="dsb-legendItem" data-kind="granted">
          <span className="dsb-swatch" data-kind="granted" aria-hidden="true" />
          {t('balance.granted')} {grantedText}
        </span>
      </div>
    </div>
  )
}

function RefreshIcon({ spinning }: { spinning: boolean }): React.ReactElement {
  return (
    <svg
      className={spinning ? 'dsb-spin' : undefined}
      viewBox="0 0 16 16"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M13.2 8a5.2 5.2 0 1 1-1.52-3.68" />
      <path d="M13.2 2.8v3.2h-3.2" />
    </svg>
  )
}

function CloseIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 4l8 8" />
      <path d="M12 4l-8 8" />
    </svg>
  )
}

function ExternalIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 12 12"
      width="10"
      height="10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 2.5h5v5" />
      <path d="M9.5 2.5L2.5 9.5" />
    </svg>
  )
}

function BillingDock({
  store,
  t,
  locale,
  useProjection,
  useDocumentPortal,
}: BillingDockProps): React.ReactElement | null {
  const snapshot = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const subscribeLocale = React.useCallback(
    (listener: () => void) => locale.subscribe(listener),
    [locale],
  )
  const getLocaleSnapshot = React.useCallback(() => locale.getSnapshot(), [locale])
  const localeSnapshot = React.useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getLocaleSnapshot,
  )
  const activeLocale = localeSnapshot.active
  const projection = useProjection('modelSelection')
  const Portal = useDocumentPortal()
  const selection = selectionFromProjection(projection)

  const [open, setOpen] = React.useState(false)
  const [position, setPosition] = React.useState<PanelPosition | null>(null)
  const rootRef = React.useRef<HTMLSpanElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const focusedOnOpen = React.useRef(false)

  React.useEffect(() => {
    store.retain()
    return () => {
      store.release()
    }
  }, [store])

  const closePanel = React.useCallback((restoreFocus: boolean): void => {
    setOpen(false)
    setPosition(null)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const togglePanel = (): void => {
    if (open) {
      closePanel(false)
      return
    }
    setPosition(null)
    setOpen(true)
  }

  React.useLayoutEffect(() => {
    if (!open) return undefined
    const trigger = triggerRef.current
    if (trigger === null) return undefined
    let frame = 0
    let observer: ResizeObserver | null = null

    const update = (): void => {
      const current = triggerRef.current
      if (current === null) return
      const rect = current.getBoundingClientRect()
      const next = placePanel(
        { width: window.innerWidth, height: window.innerHeight },
        { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
      )
      setPosition(previous => previous !== null && samePosition(previous, next) ? previous : next)
    }
    const schedule = (): void => {
      if (frame !== 0) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }

    update()
    window.addEventListener('resize', schedule)
    document.addEventListener('scroll', schedule, true)
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(schedule)
      observer.observe(trigger)
    }
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('scroll', schedule, true)
      observer?.disconnect()
    }
  }, [open])

  React.useEffect(() => {
    if (!open) {
      focusedOnOpen.current = false
      return
    }
    if (position !== null && !focusedOnOpen.current) {
      focusedOnOpen.current = true
      panelRef.current?.focus({ preventScroll: true })
    }
  }, [open, position])

  React.useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (rootRef.current?.contains(target) === true) return
      if (panelRef.current?.contains(target) === true) return
      closePanel(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      const active = document.activeElement
      const inside = active !== null && (
        panelRef.current?.contains(active) === true ||
        rootRef.current?.contains(active) === true
      )
      if (!inside) return
      event.preventDefault()
      event.stopPropagation()
      closePanel(true)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, closePanel])

  const pricing = snapshot.pricing
  const availableCurrencies = React.useMemo(
    () => CURRENCIES.filter(currency =>
      pricing?.models.some(model => model.prices[currency] !== undefined) === true),
    [pricing],
  )
  const effectiveCurrency = availableCurrencies.includes(snapshot.currency)
    ? snapshot.currency
    : availableCurrencies[0] ?? snapshot.currency
  const schedule = pricing?.schedule
  const peakWindows = React.useMemo(() => {
    if (schedule === undefined) return ''
    const windows = schedule.windows.map(([from, to]) => `${minuteLabel(from)}–${minuteLabel(to)}`)
    if (windows.length <= 1) return windows[0] ?? ''
    if (activeLocale.startsWith('zh')) return windows.join('、')
    return `${windows.slice(0, -1).join(', ')} and ${windows[windows.length - 1]}`
  }, [schedule, activeLocale])
  const priceTtlHours = Math.round((pricing?.ttlMs ?? PRICE_TTL_MS) / 3_600_000)
  const balanceRefreshMinutes = Math.round(BALANCE_REFRESH_MS / 60_000)
  const periodView: PeriodState | null = React.useMemo(
    () => schedule === undefined ? null : periodState(snapshot.now, schedule),
    [schedule, snapshot.now],
  )
  const horizon: DayHorizon | null = React.useMemo(
    () => schedule === undefined ? null : dayHorizon(snapshot.now, schedule),
    [schedule, snapshot.now],
  )
  const officialRoute = selection !== null && isOfficialProvider(selection.provider)
  const canonicalModelId = selection === null
    ? null
    : pricing?.aliases[selection.model] ?? selection.model
  const currentModel = officialRoute && canonicalModelId !== null
    ? pricing?.models.find(model => model.id === canonicalModelId) ?? null
    : null
  const pricingBusy = snapshot.pricingFetching || pricing?.refreshing === true
  const busy = pricingBusy || snapshot.accountFetching
  const noPriceData = pricing !== null && !availableCurrencies.includes(effectiveCurrency)
  const source = pricing?.currencySources[effectiveCurrency]
  const sourceError = source?.status.error ?? null
  const verifiedAt = source?.status.verifiedAt ?? null
  const ageStale = pricing !== null &&
    verifiedAt !== null &&
    snapshot.now - verifiedAt > pricing.ttlMs
  const dataStale = pricing === null ||
    source === undefined ||
    sourceError !== null ||
    verifiedAt === null ||
    snapshot.pricingError ||
    noPriceData ||
    ageStale

  let freshness: Freshness
  if (pricing === null) {
    freshness = snapshot.pricingError ? 'error' : 'updating'
  } else if (pricingBusy) {
    freshness = 'updating'
  } else if (snapshot.pricingError) {
    freshness = 'stale'
  } else if (noPriceData) {
    freshness = 'error'
  } else if (sourceError !== null) {
    freshness = 'stale'
  } else if (verifiedAt === null) {
    freshness = 'bundled'
  } else if (ageStale) {
    freshness = 'stale'
  } else {
    freshness = 'live'
  }

  const errorKey: MessageKey | null = snapshot.pricingError
    ? pricing === null ? 'error.fetchNoData' : 'error.fetch'
    : sourceError !== null
      ? SOURCE_ERROR_KEY[sourceError]
      : freshness === 'error' && pricing === null
        ? 'error.fetch'
        : null
  const pillError = pricing === null && snapshot.pricingError
  const mode = periodView?.period ?? null
  const modeShort = mode === 'peak' ? t('period.peakShort') : mode === 'offPeak' ? t('period.offPeakShort') : null
  const switchLabel = mode === 'peak' ? t('period.switchToOffPeak') : mode === 'offPeak' ? t('period.switchToPeak') : null
  const remaining = periodView?.to != null ? Math.max(0, periodView.to - snapshot.now) : null
  const countdown = remaining === null ? null : formatRemaining(remaining, t)
  const balanceText = snapshot.accountState === 'ready' && snapshot.wallets.length > 0
    ? snapshot.wallets.map(wallet => formatBalance(wallet.total, wallet.currency, activeLocale)).join(' · ')
    : null
  const balanceStale = snapshot.accountState === 'ready' && snapshot.accountError
  const balanceUpdated = snapshot.accountState === 'ready' && snapshot.accountUpdatedAt !== null
    ? t('balance.updatedAt', {
      time: formatDateTime(snapshot.accountUpdatedAt, activeLocale),
    })
    : null
  let freshnessFlag: string | null = null
  if (pricing !== null && !pricingBusy && dataStale) {
    if (snapshot.pricingError || sourceError !== null || ageStale) {
      freshnessFlag = t('fresh.staleShort')
    } else if (noPriceData) {
      freshnessFlag = t('fresh.errorShort')
    } else if (verifiedAt === null) {
      freshnessFlag = t('fresh.bundledShort')
    } else {
      freshnessFlag = t('fresh.staleShort')
    }
  }
  const pricesHalf = periodView?.period === 'offPeak' &&
    pricing !== null &&
    pricesAreHalfPrice(pricing.models, effectiveCurrency)
  const sourceLink = source?.link
  const freshnessWhen = source?.status.verifiedAt ??
    pricing?.bundledAt ??
    source?.status.checkedAt ??
    null
  const freshnessTime = freshnessWhen === null ? null : formatDateTime(freshnessWhen, activeLocale)
  const freshnessAge = freshnessWhen === null ? null : formatAge(freshnessWhen, snapshot.now, activeLocale)
  const freshnessAt = freshnessTime === null ? null : t('fresh.at', { time: freshnessTime })
  const hint = horizon === null ? null : dayHint(horizon.day, t)
  const pillView: PillView = {
    error: pillError,
    periodLabel: modeShort,
    switchLabel,
    countdown,
    freshnessFlag,
    balanceText,
    balanceStale,
  }
  const balanceAnnouncement = !snapshot.accountAvailable
    ? t('balance.disabled')
    : snapshot.accountState === 'ready'
      ? snapshot.accountError ? t('balance.stale') : t('balance.ready')
      : snapshot.accountState === 'signedOut'
        ? t('balance.signedOut')
        : snapshot.accountState === 'unavailable'
          ? t('balance.unavailable')
          : t('balance.loading')

  if (pricing === null && !snapshot.pricingError) return null

  const panelStyle: React.CSSProperties = {
    position: 'fixed',
    left: position?.left,
    top: position?.top,
    bottom: position?.bottom,
    width: position?.width,
    maxHeight: position?.maxHeight,
  }
  const triggerTone = pillError || freshness === 'error' ? 'error' : undefined
  const showMode = pillView.error || pillView.periodLabel !== null || pricing !== null
  const showErrorMode = pillView.error && mode === null
  const showBalance = pillView.balanceText !== null

  const panel = open && position !== null
    ? (
      <Portal>
        <div
          ref={panelRef}
          className="dsb-panel"
          style={panelStyle}
          role="dialog"
          aria-label={t('panel.title')}
          aria-modal="true"
          tabIndex={-1}
          data-period={mode ?? undefined}
          data-tone={triggerTone}
          data-placement={position.placement}
          data-freshness={freshTone(freshness)}
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return
            const panel = panelRef.current
            if (panel === null) return
            const focusable = [...panel.querySelectorAll<HTMLElement>(
              'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
            )].filter(element => element.offsetParent !== null || element === document.activeElement)
            if (focusable.length === 0) {
              event.preventDefault()
              return
            }
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (first === undefined || last === undefined) return
            const active = document.activeElement
            if (event.shiftKey) {
              if (active === first || active === panel) {
                event.preventDefault()
                last.focus()
              }
            } else if (active === last) {
              event.preventDefault()
              first.focus()
            }
          }}
        >
          <div className="dsb-panelHeader">
            <div className="dsb-titleGroup">
              <div className="dsb-overline">{t('panel.eyebrow')}</div>
              <h2 className="dsb-title">{t('panel.title')}</h2>
            </div>
            <div className="dsb-headerActions">
              <span
                className="dsb-freshness"
                data-tone={freshTone(freshness)}
                role="status"
                title={freshnessAt ?? undefined}
              >
                <span className="dsb-freshDot" aria-hidden="true" />
                <span>
                  {t(FRESHNESS_KEY[freshness])}
                  {freshnessAge !== null
                    ? <span className="dsb-freshAge" aria-hidden="true"> · {freshnessAge}</span>
                    : null}
                  {freshnessAt !== null
                    ? <span className="dsb-srOnly"> · {freshnessAt}</span>
                    : null}
                </span>
              </span>
              <button
                type="button"
                className="dsb-iconButton"
                aria-label={t('panel.refresh')}
                aria-disabled={busy ? 'true' : undefined}
                title={busy ? t('fresh.updating') : t('panel.refresh')}
                onClick={() => {
                  if (!busy) store.refreshNow()
                }}
              >
                <RefreshIcon spinning={busy} />
              </button>
              <button
                type="button"
                className="dsb-iconButton"
                aria-label={t('panel.closeButton')}
                title={t('panel.closeButton')}
                onClick={() => closePanel(true)}
              >
                <CloseIcon />
              </button>
            </div>
          </div>
          <div className="dsb-srOnly" role="status" aria-live="polite">
            {balanceAnnouncement}
          </div>

          {pricing === null && errorKey !== null
            ? (
              <div className="dsb-section">
                <div className="dsb-stateCard">
                  <span className="dsb-stateTitle">{t('fresh.error')}</span>
                  <span>{t(errorKey)}</span>
                </div>
              </div>
              )
            : null}

          {pricing !== null && periodView !== null
            ? (
              <div className="dsb-periodBlock">
                <div className="dsb-modeHero">
                  <span className="dsb-modeOrb" aria-hidden="true" />
                  <div className="dsb-modeText">
                    <div className="dsb-modeLine">
                      <span className="dsb-modeHeadline">
                        {periodView.period === 'peak' ? t('period.peak') : t('period.offPeak')}
                      </span>
                      {pricesHalf
                        ? <span className="dsb-chip" data-tone="success">{t('period.halfPrice')}</span>
                        : null}
                    </div>
                    {switchLabel !== null && countdown !== null
                      ? (
                        <div className="dsb-modeCountdown">
                          {switchLabel} {countdown}
                        </div>
                        )
                      : null}
                  </div>
                </div>
                {horizon !== null ? <Horizon horizon={horizon} t={t} /> : null}
                {hint !== null
                  ? (
                    <p className={`dsb-note${hint.warn ? ' dsb-warnText' : ''}`}>
                      {hint.text}
                    </p>
                    )
                  : null}
                <p className="dsb-rule">{t('period.rule', { windows: peakWindows })}</p>
              </div>
              )
            : null}

          {pricing !== null
            ? (
              <section className="dsb-section">
                <div className="dsb-sectionHead">
                  <h3 className="dsb-sectionTitle">{t('session.title')}</h3>
                </div>
                {selection === null
                  ? <p className="dsb-note">{t('session.none')}</p>
                  : (
                    <>
                      <div className="dsb-sessionLine">
                        <span className="dsb-sessionValue">
                          {providerLabel(selection.provider, t)} · {selection.model}
                        </span>
                        <span
                          className="dsb-chip"
                          data-tone={officialRoute ? 'success' : 'warn'}
                        >
                          {officialRoute ? t('session.official') : t('session.unofficialChip')}
                        </span>
                      </div>
                      {officialRoute && currentModel !== null && selection !== null && selection.model !== currentModel.id
                        ? (
                          <p className="dsb-note">
                            {t('session.alias', { selected: selection.model, billed: currentModel.id })}
                          </p>
                          )
                        : null}
                      {!officialRoute
                        ? <p className="dsb-note dsb-warnText">{t('session.unofficial')}</p>
                        : currentModel === null
                          ? <p className="dsb-note dsb-warnText">{t('session.unpriced')}</p>
                          : null}
                    </>
                    )}
              </section>
              )
            : null}

          <section className="dsb-section">
            <div className="dsb-sectionHead">
              <h3 className="dsb-sectionTitle">{t('balance.title')}</h3>
              {balanceUpdated !== null
                ? <span className="dsb-sectionMeta">{balanceUpdated}</span>
                : null}
            </div>
            {!snapshot.accountAvailable
              ? <div className="dsb-stateCard">{t('balance.disabled')}</div>
              : snapshot.accountState === 'ready'
                ? (
                  <>
                    {snapshot.wallets.length === 0
                      ? <p className="dsb-note">{t('balance.empty')}</p>
                      : snapshot.wallets.map(wallet => (
                        <WalletBlock key={wallet.currency} wallet={wallet} t={t} locale={activeLocale} />
                      ))}
                    {snapshot.accountError
                      ? <p className="dsb-note dsb-warnText">{t('balance.stale')}</p>
                      : null}
                  </>
                  )
                : snapshot.accountState === 'signedOut'
                  ? <div className="dsb-stateCard">{t('balance.signedOut')}</div>
                  : snapshot.accountState === 'unavailable'
                    ? <div className="dsb-stateCard">{t('balance.unavailable')}</div>
                    : (
                      <div className="dsb-skeleton" aria-busy="true">
                        <span className="dsb-srOnly">{t('balance.loading')}</span>
                        <span className="dsb-skeletonBar" style={{ width: '42%' }} aria-hidden="true" />
                        <span className="dsb-skeletonBar" style={{ width: '72%' }} aria-hidden="true" />
                        <span className="dsb-skeletonBar" style={{ width: '58%' }} aria-hidden="true" />
                      </div>
                      )}
          </section>

          {pricing !== null
            ? (
              <section className="dsb-section">
                <div className="dsb-sectionHead">
                  <div className="dsb-sectionTitleGroup">
                    <h3 className="dsb-sectionTitle">{t('price.title')}</h3>
                    {sourceLink !== undefined
                      ? (
                        <a
                          className="dsb-sourceLink"
                          href={sourceLink}
                          target="_blank"
                          rel="noreferrer"
                          title={sourceLink}
                        >
                          {t('fresh.sourceLink')}
                          <ExternalIcon />
                        </a>
                        )
                      : null}
                  </div>
                  {availableCurrencies.length > 1
                    ? (
                      <div
                        className="dsb-segment"
                        role="group"
                        aria-label={t('price.currencyAria')}
                      >
                        {availableCurrencies.map(currency => (
                          <button
                            key={currency}
                            type="button"
                            className="dsb-segmentButton"
                            aria-pressed={effectiveCurrency === currency}
                            onClick={() => store.setCurrency(currency)}
                          >
                            {currency}
                          </button>
                        ))}
                      </div>
                      )
                    : availableCurrencies.length === 1
                      ? <span className="dsb-chip">{effectiveCurrency}</span>
                      : null}
                </div>
                {availableCurrencies.length === 0
                  ? <p className="dsb-note">{t('price.noData')}</p>
                  : (
                    <>
                      <p className="dsb-unitHint">{t('price.unit')}</p>
                      <PriceTable
                        models={pricing.models}
                        currency={effectiveCurrency}
                        activePeriod={periodView?.period ?? null}
                        currentModelId={currentModel?.id ?? null}
                        t={t}
                        locale={activeLocale}
                      />
                    </>
                    )}
                {errorKey !== null
                  ? <p className="dsb-note dsb-errorText">{t(errorKey)}</p>
                  : freshness === 'bundled'
                    ? <p className="dsb-note">{t('fresh.never')}</p>
                    : null}
              </section>
              )
            : null}

          <footer className="dsb-footer">
            <span className="dsb-cadence">
              {t('fresh.cadence', {
                priceHours: String(priceTtlHours),
                balanceMinutes: String(balanceRefreshMinutes),
              })}
            </span>
          </footer>
        </div>
      </Portal>
      )
    : null

  return (
    <span ref={rootRef} className="dsb-root">
      <button
        ref={triggerRef}
        type="button"
        className="dsb-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={open ? t('panel.close') : t('panel.open')}
        data-period={mode ?? undefined}
        data-tone={triggerTone}
        onClick={togglePanel}
      >
        {showMode
          ? (
            <span className="dsb-mode">
              {showErrorMode || horizon === null
                ? <span className="dsb-dot" aria-hidden="true" />
                : <MiniHorizon horizon={horizon} t={t} />}
              {showErrorMode || pillView.periodLabel === null
                ? (
                  <span className="dsb-modeLabel">
                    {pillView.error ? t('error.billingPill') : t('panel.title')}
                  </span>
                  )
                : (
                  <>
                    <span className="dsb-modeLabel">{pillView.periodLabel}</span>
                    {pillView.switchLabel !== null && pillView.countdown !== null
                      ? (
                        <>
                          <span className="dsb-middot dsb-modeDot" aria-hidden="true">·</span>
                          <span className="dsb-count">
                            {pillView.switchLabel} {pillView.countdown}
                          </span>
                        </>
                        )
                      : null}
                    {pillView.freshnessFlag !== null
                      ? <span className="dsb-freshFlag">{pillView.freshnessFlag}</span>
                      : null}
                  </>
                  )}
            </span>
            )
          : null}

        {showBalance
          ? (
            <>
              {showMode ? <span className="dsb-sep" aria-hidden="true" /> : null}
              <span className={`dsb-balance${pillView.balanceStale ? ' dsb-stale' : ''}`}>
                <span className="dsb-balanceLabel">{t('balance.titleShort')}</span>
                <span className="dsb-balanceValue">{pillView.balanceText}</span>
                {pillView.balanceStale
                  ? <span className="dsb-freshFlag">{t('fresh.staleShort')}</span>
                  : null}
              </span>
            </>
            )
          : null}

        <span className="dsb-chevron" aria-hidden="true">
          <svg
            viewBox="0 0 10 6"
            width="9"
            height="6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M1 1l4 4 4-4" />
          </svg>
        </span>

      </button>
      {panel}
    </span>
  )
}

function ensureStyle(): HTMLStyleElement {
  const existing = document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`)
  if (existing instanceof HTMLStyleElement) return existing
  const style = document.createElement('style')
  style.dataset.plugin = PACKAGE_NAME
  style.dataset.pluginCss = STYLE_ID
  style.textContent = DOCK_CSS
  document.head.appendChild(style)
  return style
}

export const inject = ['slots', 'locale'] as const

export function apply(ctx: ClientContext): void {
  const t = createTranslator(ctx.locale)
  const store = new BillingStore(ctx)

  ctx.effect(
    () => ctx.locale.register(LOCALE_NS, dictionaries),
    'deepseek-billing: dictionaries',
  )
  ctx.effect(() => {
    const style = ensureStyle()
    style.textContent = DOCK_CSS
    return () => {
      style.remove()
    }
  }, 'deepseek-billing: styles')
  ctx.effect(() => () => {
    store.dispose()
  }, 'deepseek-billing: store')

  const Dock = (slotProps: SlotProps): React.ReactElement | null => (
    <BillingDock
      {...slotProps}
      store={store}
      t={t}
      locale={ctx.locale}
    />
  )

  ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT,
    id: CELL_ID,
    order: CELL_ORDER,
  }, Dock))

  // Balance is optional: the dock renders prices without it. Only a child
  // plugin that can resolve both the account remote and its permission service
  // attaches the account; access loss detaches it immediately.
  // `remote` must accompany its account namespace: this top-level plugin
  // intentionally does not inject remote, so the child context needs the
  // parent remote service before it can read `remote.account`.
  ctx.inject(['remote', 'remote.account', 'remoteAccess'], (accountContext) => {
    const account = accountContext.remote.account
    accountContext.effect(() => {
      const disposeAccess = accountContext.remoteAccess.whenAccess('account/watch', () => {
        store.attachAccount(account)
        return () => {
          store.detachAccount()
        }
      })
      return () => {
        disposeAccess()
        store.detachAccount()
      }
    }, 'deepseek-billing: account access')
  })
}
