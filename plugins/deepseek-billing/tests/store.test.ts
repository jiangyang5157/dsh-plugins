import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { BillingStore } from '../src/host/store.ts'

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
const english = readFileSync(path.join(fixtureDir, 'pricing.en.md'), 'utf8')
const chinese = readFileSync(path.join(fixtureDir, 'pricing.zh.md'), 'utf8')

async function waitFor(predicate: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (predicate()) return
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  throw new Error('Timed out waiting for the pricing refresh')
}

test('starts with the bundled snapshot, refreshes, revalidates, and retains last-good data', async () => {
  const originalFetch = globalThis.fetch
  let mode: 'ok' | 'notModified' | 'httpError' = 'ok'
  const requests: Array<{ url: string; headers: Record<string, string> }> = []

  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const headers = (init.headers ?? {}) as Record<string, string>
    requests.push({ url, headers })
    if (mode === 'httpError') return new Response(null, { status: 500 })
    if (mode === 'notModified') {
      return new Response(null, { status: 304, headers: { etag: '"test-etag"' } })
    }
    const body = url.includes('/zh-cn/') ? chinese : english
    return new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/markdown', etag: '"test-etag"' },
    })
  }

  const store = new BillingStore()
  try {
    const initial = store.getDto()
    assert.equal(initial.models.length, 2)
    assert.equal(initial.schedule.windows.length, 2)
    assert.equal(initial.currencySources.USD.status.verifiedAt, null)
    assert.equal(initial.refreshing, false)
    assert.equal(initial.bundledAt !== null, true)

    assert.equal(store.requestRefresh({ force: true }), true)
    assert.equal(store.getDto().refreshing, true)
    await waitFor(() => !store.getDto().refreshing)
    assert.equal(requests.length, 2)
    const afterSuccess = store.getDto()
    assert.equal(afterSuccess.refreshing, false)
    assert.equal(afterSuccess.currencySources.USD.status.error, null)
    assert.equal(afterSuccess.currencySources.CNY.status.error, null)
    assert.equal(afterSuccess.currencySources.USD.status.verifiedAt !== null, true)
    assert.equal(afterSuccess.models[0]?.prices.USD?.peak.cacheMiss, 0.3)

    mode = 'notModified'
    assert.equal(store.requestRefresh({ force: true }), true)
    await waitFor(() => !store.getDto().refreshing)
    assert.equal(requests.length, 4)
    const secondRound = requests.slice(2)
    assert.ok(secondRound.every(request => request.headers['if-none-match'] === '"test-etag"'))
    assert.equal(store.getDto().currencySources.USD.status.error, null)
    assert.equal(store.getDto().currencySources.USD.status.verifiedAt !== null, true)

    mode = 'httpError'
    assert.equal(store.requestRefresh({ force: true }), true)
    await waitFor(() => !store.getDto().refreshing)
    const afterFailure = store.getDto()
    assert.equal(afterFailure.currencySources.USD.status.error, 'http')
    assert.equal(afterFailure.currencySources.CNY.status.error, 'http')
    assert.equal(afterFailure.models.length, 2)
    assert.ok(afterFailure.nextCheckAt > Date.now())
  } finally {
    store.dispose()
    globalThis.fetch = originalFetch
  }
})

test('refuses a schedule when one language page is newer than the other', async () => {
  const originalFetch = globalThis.fetch
  let phase: 'old' | 'new' = 'old'
  const changedEnglish = english
    .replace('01:00 - 04:00 and 06:00 - 10:00 UTC', '02:00 - 05:00 and 06:00 - 10:00 UTC')
    .replace('| $0.003 |', '| $0.004 |')

  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const headers = (init.headers ?? {}) as Record<string, string>
    assert.ok(headers.accept !== undefined)
    if (phase === 'new' && url.includes('/zh-cn/')) {
      return new Response(null, { status: 304, headers: { etag: '"zh"' } })
    }
    const body = url.includes('/zh-cn/') ? chinese : phase === 'new' ? changedEnglish : english
    return new Response(body, {
      status: 200,
      headers: { etag: url.includes('/zh-cn/') ? '"zh"' : '"usd"' },
    })
  }

  const store = new BillingStore()
  try {
    assert.equal(store.requestRefresh({ force: true }), true)
    await waitFor(() => !store.getDto().refreshing)
    assert.deepEqual(store.getDto().schedule.windows, [[540, 720], [840, 1080]])
    assert.equal(store.getDto().models[0]?.prices.USD?.offPeak.cacheHit, 0.003)

    phase = 'new'
    assert.equal(store.requestRefresh({ force: true }), true)
    await waitFor(() => !store.getDto().refreshing)
    const after = store.getDto()
    assert.deepEqual(after.schedule.windows, [[540, 720], [840, 1080]])
    assert.equal(after.models[0]?.prices.USD?.offPeak.cacheHit, 0.003)
    assert.equal(after.currencySources.USD.status.error, 'format')
    assert.equal(after.currencySources.CNY.status.error, 'format')
  } finally {
    store.dispose()
    globalThis.fetch = originalFetch
  }
})
