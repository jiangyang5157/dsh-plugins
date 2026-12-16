import { CURRENCIES } from '../shared/types.ts'
import type { Currency } from '../shared/types.ts'

export interface RemoteResult<T> {
  ok: boolean
  value?: T
  error?: unknown
}

export interface AccountWallet {
  currency: string
  balance: string
}

export interface AccountBalanceReady {
  status: 'ready'
  value?: readonly AccountWallet[]
  bonusWallets?: readonly AccountWallet[]
}

export interface AccountBalanceFailed {
  status: 'failed'
}

export type AccountBalance = AccountBalanceReady | AccountBalanceFailed

export interface AccountView {
  status: 'signed-out' | 'credential-stored'
}

export interface AccountClientMetadata {
  version: string
  locale: string
  timezoneOffsetSeconds: number
}

export interface AccountUpdate {
  type?: string
  state?: {
    status?: 'signed-out' | 'credential-stored'
  }
}

export interface AccountRemote {
  getState(): Promise<RemoteResult<AccountView>>
  getBalance(client: AccountClientMetadata): Promise<RemoteResult<AccountBalance | null>>
  watch?(signal: AbortSignal): AsyncIterable<AccountUpdate>
}

export interface BillingClientContext {
  locale: {
    getSnapshot(): { active: string }
  }
}

export interface WalletGroup {
  currency: Currency
  toppedUp: number
  granted: number
  total: number
}

export function isSupportedCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value)
}

export function isWalletCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && isSupportedCurrency(value)
}

/** Combine the platform's topped-up and bonus wallet rows per currency. */
export function groupWallets(balance: AccountBalance | null | undefined): WalletGroup[] {
  if (balance === null || balance === undefined || balance.status !== 'ready') return []
  const totals = new Map<Currency, { toppedUp: number; granted: number }>()
  const add = (wallet: AccountWallet, field: 'toppedUp' | 'granted'): void => {
    if (!isWalletCurrency(wallet.currency)) return
    const amount = Number(wallet.balance)
    if (!Number.isFinite(amount)) return
    const current = totals.get(wallet.currency) ?? { toppedUp: 0, granted: 0 }
    current[field] += amount
    totals.set(wallet.currency, current)
  }
  for (const wallet of balance.value ?? []) add(wallet, 'toppedUp')
  for (const wallet of balance.bonusWallets ?? []) add(wallet, 'granted')
  return CURRENCIES.flatMap(currency => {
    const current = totals.get(currency)
    if (current === undefined) return []
    return [{ currency, toppedUp: current.toppedUp, granted: current.granted, total: current.toppedUp + current.granted }]
  })
}

export function defaultCurrency(locale: string): Currency {
  return locale.startsWith('zh') ? 'CNY' : 'USD'
}

export function resolveInitialCurrency(locale: string, stored: string | null): Currency {
  if (stored !== null && isSupportedCurrency(stored)) return stored
  return defaultCurrency(locale)
}
