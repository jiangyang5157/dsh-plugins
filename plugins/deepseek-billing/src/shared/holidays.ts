export interface DateRange {
  from: string
  to: string
}

/**
 * Chinese mainland public-holiday periods from the State Council notices for
 * 2026 and 2027. Weekends are off-peak regardless of make-up workdays, so only
 * the published holiday dates are needed here.
 */
export const HOLIDAY_RANGES: readonly DateRange[] = [
  { from: '2026-01-01', to: '2026-01-03' },
  { from: '2026-02-15', to: '2026-02-23' },
  { from: '2026-04-04', to: '2026-04-06' },
  { from: '2026-05-01', to: '2026-05-05' },
  { from: '2026-06-19', to: '2026-06-21' },
  { from: '2026-09-25', to: '2026-09-27' },
  { from: '2026-10-01', to: '2026-10-07' },
  { from: '2027-01-01', to: '2027-01-03' },
  { from: '2027-02-05', to: '2027-02-13' },
  { from: '2027-04-03', to: '2027-04-05' },
  { from: '2027-05-01', to: '2027-05-05' },
  { from: '2027-06-09', to: '2027-06-09' },
  { from: '2027-09-15', to: '2027-09-15' },
  { from: '2027-10-01', to: '2027-10-07' },
] as const

export const HOLIDAY_COVERAGE = {
  from: '2026-01-01',
  to: '2027-12-31',
} as const

function expandRanges(ranges: readonly DateRange[]): Set<string> {
  const dates = new Set<string>()
  for (const range of ranges) {
    const start = Date.parse(`${range.from}T00:00:00Z`)
    const end = Date.parse(`${range.to}T00:00:00Z`)
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      throw new Error(`Invalid holiday range: ${range.from}..${range.to}`)
    }
    for (let current = start; current <= end; current += 86_400_000) {
      dates.add(new Date(current).toISOString().slice(0, 10))
    }
  }
  return dates
}

const HOLIDAYS = expandRanges(HOLIDAY_RANGES)

export function isHoliday(dateKey: string): boolean {
  return HOLIDAYS.has(dateKey)
}

export function isHolidayCalendarCovered(dateKey: string): boolean {
  return dateKey >= HOLIDAY_COVERAGE.from && dateKey <= HOLIDAY_COVERAGE.to
}
