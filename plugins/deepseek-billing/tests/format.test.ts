import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  durationParts,
  formatAge,
  formatBalance,
  formatDateTime,
  formatPrice,
  shortModelName,
  truncateToCents,
} from '../src/shared/format.ts'

test('formats sub-cent unit prices without rounding them to zero', () => {
  assert.equal(formatPrice(0.003, 'USD', 'en'), '$0.003')
  assert.equal(formatPrice(0.15, 'USD', 'en'), '$0.15')
  assert.equal(formatPrice(0.02, 'CNY', 'zh'), '¥0.02')
  assert.equal(formatPrice(27, 'CNY', 'zh'), '¥27.00')
})

test('formats wallet balances with cents, grouping, and a sub-cent marker', () => {
  assert.equal(formatBalance(41.76, 'USD', 'en'), '$41.76')
  assert.equal(formatBalance(2.30, 'USD', 'en'), '$2.30')
  assert.equal(formatBalance(4.35, 'USD', 'en'), '$4.35')
  assert.equal(formatBalance(9.95, 'USD', 'en'), '$9.95')
  assert.equal(formatBalance(298.40, 'CNY', 'zh'), '¥298.40')
  assert.equal(formatBalance(2.30 + 15.75, 'USD', 'en'), '$18.05')
  assert.equal(formatBalance(1234.567, 'USD', 'en'), '$1,234.56')
  assert.equal(formatBalance(0, 'CNY', 'zh'), '¥0.00')
  assert.equal(formatBalance(0.001, 'CNY', 'zh'), '<¥0.01')
  assert.equal(truncateToCents(1.239), 1.23)
  assert.equal(truncateToCents(1.23999999999), 1.23)
})

test('splits durations for localized countdown composition', () => {
  assert.deepEqual(durationParts(3 * 3600_000 + 12 * 60_000 + 30_000), {
    days: 0,
    hours: 3,
    minutes: 12,
    lessThanMinute: false,
    expired: false,
  })
  assert.deepEqual(durationParts(10 * 60_000 + 2 * 3600_000), {
    days: 0,
    hours: 2,
    minutes: 10,
    lessThanMinute: false,
    expired: false,
  })
  assert.equal(durationParts(30_000).lessThanMinute, true)
  assert.equal(durationParts(-1).expired, true)
  assert.equal(durationParts(Number.NaN).expired, true)
})

test('derives short model labels from official ids', () => {
  assert.equal(shortModelName('deepseek-flash'), 'Flash')
  assert.equal(shortModelName('deepseek-v4-pro'), 'V4 Pro')
  assert.equal(shortModelName('deepseek-v4.1-flash'), 'V4.1 Flash')
})

test('formats relative verification age and includes the year in absolute times', () => {
  const now = Date.UTC(2026, 11, 16, 12)
  assert.equal(formatAge(now - 5 * 60_000, now, 'en'), '5 minutes ago')
  assert.equal(formatAge(now - 5 * 60_000, now, 'zh'), '5分钟前')
  assert.equal(formatAge(now, now, 'en'), 'now')
  assert.equal(formatDateTime(Date.UTC(2026, 6, 1, 12), 'en').includes('2026'), true)
  assert.equal(formatAge(1e300, now, 'en'), '—')
  assert.equal(formatDateTime(1e300, 'en'), '—')
})
