import type { BillingSchedule, Period } from './types.ts'
import { isHolidayCalendarCovered, isHoliday } from './holidays.ts'

export const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000
export const DAY_MINUTES = 24 * 60

export type DayKind = 'weekday' | 'weekend' | 'holiday'

export interface BeijingDayInfo {
  dateKey: string
  weekday: number
  minutes: number
  kind: DayKind
  holidayCoverage: boolean
}

export interface PeriodState {
  period: Period
  day: BeijingDayInfo
  /** Start of the current peak/off-peak interval, or null when it cannot be located. */
  from: number | null
  /** Start of the next period, or null when it cannot be located. */
  to: number | null
  /** Fraction of the current interval elapsed, in [0, 1], or null when unknown. */
  progress: number | null
}

export interface HorizonSegment {
  period: Period
  /** Inclusive start minute of the Asia/Shanghai day. */
  from: number
  /** Exclusive end minute of the Asia/Shanghai day. */
  to: number
}

export interface DayHorizon {
  day: BeijingDayInfo
  segments: HorizonSegment[]
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

function dayStartUtc(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - SHANGHAI_OFFSET_MS
}

/**
 * Convert an instant into the Asia/Shanghai calendar and clock fields the
 * billing rules use. China has a fixed UTC+8 offset and no daylight saving.
 */
export function beijingDayInfo(instant: number, schedule: BillingSchedule): BeijingDayInfo {
  const date = new Date(instant + SHANGHAI_OFFSET_MS)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  const day = date.getUTCDate()
  const dateKey = `${year}-${pad2(month)}-${pad2(day)}`
  const weekday = date.getUTCDay()
  const holiday = isHoliday(dateKey)
  const kind: DayKind = holiday
    ? 'holiday'
    : schedule.weekdays.includes(weekday)
      ? 'weekday'
      : 'weekend'
  return {
    dateKey,
    weekday,
    minutes: date.getUTCHours() * 60 + date.getUTCMinutes(),
    kind,
    holidayCoverage: isHolidayCalendarCovered(dateKey),
  }
}

export function isPeakDay(day: BeijingDayInfo, schedule: BillingSchedule): boolean {
  return day.kind !== 'holiday' && schedule.weekdays.includes(day.weekday)
}

export function periodAt(instant: number, schedule: BillingSchedule): Period {
  const day = beijingDayInfo(instant, schedule)
  if (!isPeakDay(day, schedule)) return 'offPeak'
  return schedule.windows.some(([start, end]) => day.minutes >= start && day.minutes < end)
    ? 'peak'
    : 'offPeak'
}

function candidateBoundaries(instant: number, schedule: BillingSchedule): number[] {
  const reference = new Date(instant + SHANGHAI_OFFSET_MS)
  const year = reference.getUTCFullYear()
  const month = reference.getUTCMonth() + 1
  const day = reference.getUTCDate()
  const candidates = new Set<number>()
  // The longest possible off-peak run is a holiday period plus its surrounding
  // weekend. Twenty days either side comfortably covers Spring Festival.
  for (let offset = -20; offset <= 20; offset += 1) {
    const start = startOfBeijingDay(year, month, day + offset)
    candidates.add(start)
    for (const [windowStart, windowEnd] of schedule.windows) {
      candidates.add(start + windowStart * 60_000)
      candidates.add(start + windowEnd * 60_000)
    }
  }
  return [...candidates].sort((left, right) => left - right)
}

function startOfBeijingDay(year: number, month: number, day: number): number {
  return dayStartUtc(year, month, day)
}

/**
 * Locate the switches surrounding an instant. A switch exists only where the
 * period on the preceding millisecond differs from the period at the boundary,
 * so inactive weekend window edges are ignored.
 */
export function findSwitches(
  instant: number,
  schedule: BillingSchedule,
): { from: number | null; to: number | null } {
  let from: number | null = null
  let to: number | null = null
  for (const boundary of candidateBoundaries(instant, schedule)) {
    if (periodAt(boundary - 1, schedule) === periodAt(boundary, schedule)) continue
    if (boundary <= instant) {
      from = boundary
    } else if (to === null || boundary < to) {
      to = boundary
    }
  }
  return { from, to }
}

export function periodState(instant: number, schedule: BillingSchedule): PeriodState {
  const day = beijingDayInfo(instant, schedule)
  const period = periodAt(instant, schedule)
  const { from, to } = findSwitches(instant, schedule)
  const progress = from !== null && to !== null && to > from
    ? Math.min(1, Math.max(0, (instant - from) / (to - from)))
    : null
  return { period, day, from, to, progress }
}

function pushSegment(segments: HorizonSegment[], period: Period, from: number, to: number): void {
  if (to <= from) return
  const previous = segments.at(-1)
  if (previous !== undefined && previous.period === period && previous.to === from) {
    previous.to = to
    return
  }
  segments.push({ period, from, to })
}

/** Build the 24-hour price lanes for the current Asia/Shanghai calendar day. */
export function dayHorizon(instant: number, schedule: BillingSchedule): DayHorizon {
  const day = beijingDayInfo(instant, schedule)
  if (!isPeakDay(day, schedule)) {
    return { day, segments: [{ period: 'offPeak', from: 0, to: DAY_MINUTES }] }
  }
  const sorted = [...schedule.windows].sort((left, right) => left[0] - right[0])
  const segments: HorizonSegment[] = []
  let cursor = 0
  for (const [start, end] of sorted) {
    if (start > cursor) pushSegment(segments, 'offPeak', cursor, start)
    pushSegment(segments, 'peak', start, end)
    cursor = Math.max(cursor, end)
  }
  if (cursor < DAY_MINUTES) pushSegment(segments, 'offPeak', cursor, DAY_MINUTES)
  return { day, segments }
}
