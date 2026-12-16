export const CURRENCIES = ['USD', 'CNY'] as const

export type Currency = (typeof CURRENCIES)[number]

export type Period = 'offPeak' | 'peak'

export const PRICE_KINDS = ['cacheHit', 'cacheMiss', 'output'] as const

export type PriceKind = (typeof PRICE_KINDS)[number]

/** Official prices for one model in one currency, in currency units per 1M tokens. */
export interface PriceSet {
  cacheHit: number
  cacheMiss: number
  output: number
}

export type PeriodPrices = Record<Period, PriceSet>

export type ModelPrices = Partial<Record<Currency, PeriodPrices>>

export interface PricingModel {
  id: string
  version: string | null
  prices: ModelPrices
}

/** Peak windows are half-open intervals in minutes of the Asia/Shanghai day. */
export interface BillingSchedule {
  timezone: 'Asia/Shanghai'
  weekdays: number[]
  windows: Array<[number, number]>
}

export type SourceErrorCode = 'network' | 'http' | 'parse' | 'format'

export interface SourceStatus {
  /** Last successful validation (200 with fresh data, or 304). */
  verifiedAt: number | null
  checkedAt: number | null
  error: SourceErrorCode | null
}

export interface CurrencySourceState {
  link: string
  status: SourceStatus
}

/** Data the browser receives from the Host route. */
export interface BillingDto {
  schemaVersion: 1
  models: PricingModel[]
  schedule: BillingSchedule
  /** Legacy model ids mapped to the canonical model id billed at that price. */
  aliases: Record<string, string>
  currencySources: Record<Currency, CurrencySourceState>
  nextCheckAt: number
  ttlMs: number
  refreshing: boolean
  /** Capture time of the price snapshot embedded in the published package. */
  bundledAt: number | null
}
