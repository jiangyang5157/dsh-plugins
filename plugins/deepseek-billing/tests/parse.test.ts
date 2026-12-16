import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { mergeAliases, mergeModels, parsePricingMarkdown } from '../src/host/parse.ts'

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
const english = readFileSync(path.join(fixtureDir, 'pricing.en.md'), 'utf8')
const chinese = readFileSync(path.join(fixtureDir, 'pricing.zh.md'), 'utf8')

test('parses the English table, versions, schedule, and legacy aliases', () => {
  const page = parsePricingMarkdown(english, 'USD')
  assert.equal(page.currency, 'USD')
  assert.deepEqual(page.models.map(model => model.id), ['deepseek-flash', 'deepseek-v4-pro'])
  assert.equal(page.models[0]?.version, 'DeepSeek-V4.1-Flash-1214')
  assert.equal(page.models[1]?.version, 'DeepSeek-V4-Pro-0813')
  assert.deepEqual(page.models[0]?.prices.offPeak, { cacheHit: 0.003, cacheMiss: 0.15, output: 0.6 })
  assert.deepEqual(page.models[0]?.prices.peak, { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 })
  assert.deepEqual(page.models[1]?.prices.offPeak, { cacheHit: 0.022, cacheMiss: 0.66, output: 1.98 })
  assert.deepEqual(page.models[1]?.prices.peak, { cacheHit: 0.044, cacheMiss: 1.32, output: 3.96 })
  assert.deepEqual(page.schedule, {
    timezone: 'Asia/Shanghai',
    weekdays: [1, 2, 3, 4, 5],
    windows: [[9 * 60, 12 * 60], [14 * 60, 18 * 60]],
  })
  assert.deepEqual(page.aliases, {
    'deepseek-v4-flash': 'deepseek-flash',
    'deepseek-v4-flash-vision-exp': 'deepseek-flash',
  })
})

test('parses the Chinese table in CNY and normalizes the same Beijing windows', () => {
  const page = parsePricingMarkdown(chinese, 'CNY')
  assert.deepEqual(page.models.map(model => model.id), ['deepseek-flash', 'deepseek-v4-pro'])
  assert.deepEqual(page.models[0]?.prices.offPeak, { cacheHit: 0.02, cacheMiss: 1, output: 4 })
  assert.deepEqual(page.models[0]?.prices.peak, { cacheHit: 0.04, cacheMiss: 2, output: 8 })
  assert.deepEqual(page.models[1]?.prices.offPeak, { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 })
  assert.deepEqual(page.models[1]?.prices.peak, { cacheHit: 0.3, cacheMiss: 9, output: 27 })
  assert.deepEqual(page.schedule.windows, [[9 * 60, 12 * 60], [14 * 60, 18 * 60]])
  assert.deepEqual(page.aliases, {
    'deepseek-v4-flash': 'deepseek-flash',
    'deepseek-v4-flash-vision-exp': 'deepseek-flash',
  })
})

test('merges both currency pages into one model list', () => {
  const usd = parsePricingMarkdown(english, 'USD')
  const cny = parsePricingMarkdown(chinese, 'CNY')
  const models = mergeModels({ USD: usd, CNY: cny })
  assert.deepEqual(models.map(model => model.id), ['deepseek-flash', 'deepseek-v4-pro'])
  assert.equal(models[0]?.prices.USD?.offPeak.cacheMiss, 0.15)
  assert.equal(models[0]?.prices.CNY?.offPeak.cacheMiss, 1)
  assert.deepEqual(mergeAliases({ USD: usd, CNY: cny }), {
    'deepseek-v4-flash': 'deepseek-flash',
    'deepseek-v4-flash-vision-exp': 'deepseek-flash',
  })
})

test('fails closed on an unreadable price table or missing schedule', () => {
  assert.throws(() => parsePricingMarkdown(english.replace('| PRICING(2) | 1M OUTPUT TOKENS | PEAK | $1.2 | $3.96 |\n', ''), 'USD'), /Incomplete price table/)
  assert.throws(() => parsePricingMarkdown(english.replace(/\(2\) Off-peak[^\n]+/, ''), 'USD'), /Peak-hours footnote/)
  assert.throws(() => parsePricingMarkdown(english.replace('Monday through Friday', 'every day'), 'USD'), /Weekday range/)
})

test('fails closed on empty or symbol-only price cells', () => {
  assert.throws(
    () => parsePricingMarkdown(english.replace('| $0.003 |', '|  |'), 'USD'),
    /Unparseable price/,
  )
  assert.throws(
    () => parsePricingMarkdown(english.replace('| $0.003 |', '| $ |'), 'USD'),
    /Unparseable price/,
  )
})

test('handles explicit UTC+8 footnotes without shifting the times again', () => {
  const shifted = english.replace(
    '01:00 - 04:00 and 06:00 - 10:00 UTC',
    '09:00 - 12:00 and 14:00 - 18:00 UTC+8',
  )
  const page = parsePricingMarkdown(shifted, 'USD')
  assert.deepEqual(page.schedule.windows, [[9 * 60, 12 * 60], [14 * 60, 18 * 60]])
})

test('rejects a footnote that mixes UTC and Beijing time', () => {
  const mixed = english.replace(
    '01:00 - 04:00 and 06:00 - 10:00 UTC',
    '01:00 - 04:00 and 06:00 - 10:00 UTC, 09:00 - 12:00 and 14:00 - 18:00 Beijing time',
  )
  assert.throws(() => parsePricingMarkdown(mixed, 'USD'), /mixed/)
})
