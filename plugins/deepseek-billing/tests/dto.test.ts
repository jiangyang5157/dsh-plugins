import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBillingDto } from '../src/client/dto.ts'

function validDto() {
  return {
    schemaVersion: 1,
    models: [
      {
        id: 'deepseek-flash',
        version: 'DeepSeek-V4.1-Flash-1214',
        prices: {
          USD: {
            offPeak: { cacheHit: 0.003, cacheMiss: 0.15, output: 0.6 },
            peak: { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 },
          },
        },
      },
    ],
    schedule: {
      timezone: 'Asia/Shanghai',
      weekdays: [1, 2, 3, 4, 5],
      windows: [[540, 720], [840, 1080]],
    },
    aliases: { 'deepseek-v4-flash': 'deepseek-flash' },
    currencySources: {
      USD: {
        link: 'https://api-docs.deepseek.com/quick_start/pricing/',
        status: { verifiedAt: 1, checkedAt: 2, error: null },
      },
      CNY: {
        link: 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/',
        status: { verifiedAt: null, checkedAt: null, error: null },
      },
    },
    nextCheckAt: 3,
    ttlMs: 21_600_000,
    refreshing: false,
    bundledAt: null,
  }
}

test('accepts a complete format-1 pricing payload', () => {
  assert.equal(isBillingDto(validDto()), true)
})

test('rejects payloads that would break render-time assumptions', () => {
  const cases: Array<(dto: any) => void> = [
    dto => { delete (dto as { ttlMs?: number }).ttlMs },
    dto => { dto.currencySources.USD.status.error = 'surprise' as never },
    dto => { dto.schedule.windows = [[600, 600]] },
    dto => { dto.schedule.windows = [[840, 720]] },
    dto => { delete dto.models[0]?.prices.USD },
    dto => { dto.aliases[''] = 'deepseek-flash' },
    dto => { dto.models[0]!.prices = { USD: { offPeak: { cacheHit: 0.1, cacheMiss: 0.2, output: 0.3 } } } as never },
    dto => { (dto as { schemaVersion: number }).schemaVersion = 2 },
    dto => { dto.currencySources.USD.status.verifiedAt = 1e300 },
    dto => { dto.currencySources.USD.status.checkedAt = 1e300 },
    dto => { (dto as { bundledAt: number | null }).bundledAt = 1e300 },
  ]
  for (const [index, mutate] of cases.entries()) {
    const dto = validDto()
    mutate(dto)
    assert.equal(isBillingDto(dto), false, `malformed case ${index}`)
  }
})
