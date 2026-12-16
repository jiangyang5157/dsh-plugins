import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayHorizon, findSwitches, periodAt, periodState, SHANGHAI_OFFSET_MS } from '../src/shared/calendar.ts'
import { isHoliday, isHolidayCalendarCovered } from '../src/shared/holidays.ts'
import type { BillingSchedule } from '../src/shared/types.ts'

const schedule: BillingSchedule = {
  timezone: 'Asia/Shanghai',
  weekdays: [1, 2, 3, 4, 5],
  windows: [[9 * 60, 12 * 60], [14 * 60, 18 * 60]],
}

function atBeijing(year: number, month: number, day: number, hour: number, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute) - SHANGHAI_OFFSET_MS
}

test('weekday peak windows are half-open and weekend/holiday days are off-peak', () => {
  assert.equal(periodAt(atBeijing(2026, 12, 16, 8, 59), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2026, 12, 16, 9), schedule), 'peak')
  assert.equal(periodAt(atBeijing(2026, 12, 16, 11, 59), schedule), 'peak')
  assert.equal(periodAt(atBeijing(2026, 12, 16, 12), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2026, 12, 16, 14), schedule), 'peak')
  assert.equal(periodAt(atBeijing(2026, 12, 16, 18), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2026, 12, 19, 10), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2026, 10, 1, 10), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2027, 5, 3, 10), schedule), 'offPeak')
  assert.equal(periodAt(atBeijing(2027, 5, 6, 10), schedule), 'peak')
})

test('holiday data covers the published 2026-2027 notices and marks later dates unknown', () => {
  assert.equal(isHoliday('2026-01-01'), true)
  assert.equal(isHoliday('2026-10-07'), true)
  assert.equal(isHoliday('2027-06-09'), true)
  assert.equal(isHoliday('2027-06-10'), false)
  assert.equal(isHolidayCalendarCovered('2027-12-31'), true)
  assert.equal(isHolidayCalendarCovered('2028-01-01'), false)
  assert.equal(periodAt(atBeijing(2028, 1, 4, 10), schedule), 'peak')
  const state = periodState(atBeijing(2028, 1, 4, 10), schedule)
  assert.equal(state.day.holidayCoverage, false)
  assert.equal(state.day.kind, 'weekday')
})

test('locates the switches around a time and the elapsed phase', () => {
  const hour = 60 * 60 * 1000
  const beforeOpen = periodState(atBeijing(2026, 12, 16, 8), schedule)
  assert.equal(beforeOpen.period, 'offPeak')
  assert.equal(beforeOpen.from, atBeijing(2026, 12, 15, 18))
  assert.equal(beforeOpen.to, atBeijing(2026, 12, 16, 9))
  assert.equal(beforeOpen.progress, 14 / 15)

  const peak = periodState(atBeijing(2026, 12, 16, 10), schedule)
  assert.equal(peak.period, 'peak')
  assert.equal(peak.from, atBeijing(2026, 12, 16, 9))
  assert.equal(peak.to, atBeijing(2026, 12, 16, 12))
  assert.equal(peak.progress, 1 / 3)

  const weekend = findSwitches(atBeijing(2026, 12, 19, 10), schedule)
  assert.equal(weekend.from, atBeijing(2026, 12, 18, 18))
  assert.equal(weekend.to, atBeijing(2026, 12, 21, 9))
  assert.equal((weekend.to ?? 0) - (weekend.from ?? 0), 63 * hour)
})

test('a holiday suppresses the peak lanes for the whole Beijing day', () => {
  const normal = dayHorizon(atBeijing(2026, 12, 16, 10), schedule)
  assert.deepEqual(normal.segments, [
    { period: 'offPeak', from: 0, to: 540 },
    { period: 'peak', from: 540, to: 720 },
    { period: 'offPeak', from: 720, to: 840 },
    { period: 'peak', from: 840, to: 1080 },
    { period: 'offPeak', from: 1080, to: 1440 },
  ])
  const holiday = dayHorizon(atBeijing(2026, 10, 1, 10), schedule)
  assert.deepEqual(holiday.segments, [{ period: 'offPeak', from: 0, to: 1440 }])
  const weekend = dayHorizon(atBeijing(2026, 12, 19, 10), schedule)
  assert.deepEqual(weekend.segments, [{ period: 'offPeak', from: 0, to: 1440 }])
})
