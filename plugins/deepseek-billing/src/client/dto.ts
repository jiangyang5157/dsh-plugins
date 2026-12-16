import { CURRENCIES, PRICE_KINDS } from '../shared/types.ts'
import type {
  BillingDto,
  BillingSchedule,
  Currency,
  PeriodPrices,
  PriceSet,
  PricingModel,
  SourceErrorCode,
  SourceStatus,
} from '../shared/types.ts'

const ERROR_CODES: readonly SourceErrorCode[] = ['network', 'http', 'parse', 'format']

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isNullableTimestamp(value: unknown): value is number | null {
  return value === null ||
    (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15)
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isPriceSet(value: unknown): value is PriceSet {
  return isRecord(value) && PRICE_KINDS.every(kind => isNonNegativeNumber(value[kind]))
}

function isPeriodPrices(value: unknown): value is PeriodPrices {
  return isRecord(value) && isPriceSet(value.offPeak) && isPriceSet(value.peak)
}

function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value)
}

function isModel(value: unknown): value is PricingModel {
  if (!isRecord(value) || !isString(value.id)) return false
  if (value.version !== null && typeof value.version !== 'string') return false
  if (!isRecord(value.prices)) return false
  let currencies = 0
  for (const [currency, prices] of Object.entries(value.prices)) {
    if (!isCurrency(currency) || !isPeriodPrices(prices)) return false
    currencies += 1
  }
  return currencies > 0
}

function isSchedule(value: unknown): value is BillingSchedule {
  if (!isRecord(value) || value.timezone !== 'Asia/Shanghai') return false
  if (!Array.isArray(value.weekdays) || !Array.isArray(value.windows)) return false
  if (!value.weekdays.every(day => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6)) {
    return false
  }
  return value.windows.every(window =>
    Array.isArray(window) &&
    window.length === 2 &&
    typeof window[0] === 'number' &&
    typeof window[1] === 'number' &&
    Number.isInteger(window[0]) &&
    Number.isInteger(window[1]) &&
    window[0] >= 0 &&
    window[0] < window[1] &&
    window[1] <= 1440)
}

function isStatus(value: unknown): value is SourceStatus {
  if (!isRecord(value)) return false
  if (!isNullableTimestamp(value.verifiedAt) || !isNullableTimestamp(value.checkedAt)) return false
  if (value.error === null) return true
  return typeof value.error === 'string' && (ERROR_CODES as readonly string[]).includes(value.error)
}

function isRecordOfStrings(value: unknown): value is Record<string, string> {
  return isRecord(value) &&
    Object.entries(value).every(([key, member]) => key.length > 0 && typeof member === 'string')
}

/**
 * Validate the Host pricing payload in full. A version-skewed or corrupted
 * payload is rejected before any render code can dereference it; the caller
 * keeps the previous verified snapshot and marks the route unavailable.
 */
export function isBillingDto(value: unknown): value is BillingDto {
  if (!isRecord(value)) return false
  if (value.schemaVersion !== 1) return false
  if (!Array.isArray(value.models) || value.models.length === 0 || !value.models.every(isModel)) return false
  if (!isSchedule(value.schedule)) return false
  if (!isRecordOfStrings(value.aliases)) return false
  if (!isRecord(value.currencySources)) return false

  for (const currency of CURRENCIES) {
    const source = value.currencySources[currency]
    if (!isRecord(source) || !isString(source.link) || !isStatus(source.status)) return false
  }

  return isNonNegativeNumber(value.nextCheckAt) &&
    isNonNegativeNumber(value.ttlMs) &&
    value.ttlMs > 0 &&
    typeof value.refreshing === 'boolean' &&
    isNullableTimestamp(value.bundledAt)
}
