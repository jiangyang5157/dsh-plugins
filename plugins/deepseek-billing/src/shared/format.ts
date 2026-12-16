import type { Currency } from './types.ts'

/** Map DSH's short locale ids to useful Intl tags. */
export function intlLocale(locale: string): string {
  if (locale === 'zh') return 'zh-CN'
  if (locale === 'en') return 'en-US'
  return locale || 'en-US'
}

/**
 * Format a per-million-token price. Unit prices can be much smaller than a
 * cent, so this deliberately keeps up to six fractional digits while grouping
 * and localizing the currency.
 */
export function formatPrice(value: number, currency: Currency, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(value)
}

/** Truncate to cents, matching the Platform account presentation. */
export function truncateToCents(value: number): number {
  if (!Number.isFinite(value)) return value
  const scaled = value * 100
  const nearest = Math.round(scaled)
  // Correct representation error from decimal strings and sums without
  // changing genuine sub-cent values (for example 1.239 must stay 1.23).
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(scaled)) * 8
  const cents = Math.abs(scaled - nearest) <= tolerance ? nearest : Math.trunc(scaled)
  return cents / 100
}

/**
 * Format a wallet amount with two decimals and a sub-cent marker, matching
 * the Account settings balance card while keeping currency symbols compact.
 */
export function formatBalance(value: number, currency: Currency, locale: string): string {
  const formatter = new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  if (value > 0 && value < 0.01) return `<${formatter.format(0.01)}`
  return formatter.format(truncateToCents(value))
}

export interface DurationParts {
  days: number
  hours: number
  minutes: number
  /** True when the remaining time is below one minute but above zero. */
  lessThanMinute: boolean
  expired: boolean
}

export function durationParts(milliseconds: number): DurationParts {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    return { days: 0, hours: 0, minutes: 0, lessThanMinute: false, expired: true }
  }
  const totalMinutes = Math.floor(milliseconds / 60_000)
  if (totalMinutes === 0) {
    return { days: 0, hours: 0, minutes: 0, lessThanMinute: true, expired: false }
  }
  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60
  return { days, hours, minutes, lessThanMinute: false, expired: false }
}

export function formatClock(instant: number, locale: string): string {
  if (!Number.isFinite(instant) || Math.abs(instant) > 8.64e15) return '—'
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant))
}

export function formatDateTime(instant: number, locale: string): string {
  if (!Number.isFinite(instant) || Math.abs(instant) > 8.64e15) return '—'
  return new Intl.DateTimeFormat(intlLocale(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant))
}

/**
 * Describe how long ago a verification or balance read happened, e.g.
 * "5 hours ago" / "5小时前". Relative recency avoids hiding build-time
 * snapshots behind a yearless local clock time.
 */
export function formatAge(earlier: number, now: number, locale: string): string {
  if (!Number.isFinite(earlier) || !Number.isFinite(now) || Math.abs(earlier) > 8.64e15 || Math.abs(now) > 8.64e15) {
    return '—'
  }
  const formatter = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' })
  const elapsed = Math.max(0, now - earlier)

  if (elapsed < 60_000) {
    return formatter.format(-Math.round(elapsed / 1_000), 'second')
  }
  if (elapsed < 3_600_000) {
    return formatter.format(-Math.round(elapsed / 60_000), 'minute')
  }
  if (elapsed < 86_400_000) {
    return formatter.format(-Math.round(elapsed / 3_600_000), 'hour')
  }
  const days = elapsed / 86_400_000
  if (days < 30) return formatter.format(-Math.round(days), 'day')
  if (days < 365) return formatter.format(-Math.round(days / 30), 'month')
  return formatter.format(-Math.round(days / 365), 'year')
}

/** A short derived label for a model id, e.g. deepseek-v4-pro -> "V4 Pro". */
export function shortModelName(id: string): string {
  const base = id.startsWith('deepseek-') ? id.slice('deepseek-'.length) : id
  return base
    .split('-')
    .filter(part => part.length > 0)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
