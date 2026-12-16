import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { fetchPricingPage, SourceFetchError } from '../src/host/source-fetch.ts'

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
const english = readFileSync(path.join(fixtureDir, 'pricing.en.md'), 'utf8')

test('does not follow a redirect away from the official host', async () => {
  const calls: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    calls.push(String(input))
    return new Response(null, {
      status: 302,
      headers: { location: 'https://example.invalid/pricing.md' },
    })
  }) as typeof fetch

  await assert.rejects(
    fetchPricingPage('USD', { etag: null, lastModified: null }, { fetchImpl }),
    (error: unknown) => error instanceof SourceFetchError && error.code === 'network',
  )
  assert.equal(calls.length, 1)
})

test('follows a redirect that stays on the official host', async () => {
  let calls = 0
  const fetchImpl = (async () => {
    calls += 1
    if (calls === 1) {
      return new Response(null, {
        status: 302,
        headers: { location: '/quick_start/pricing.md?redirected=1' },
      })
    }
    return new Response(english, { status: 200, headers: { etag: '"official"' } })
  }) as typeof fetch

  const result = await fetchPricingPage('USD', { etag: null, lastModified: null }, { fetchImpl })
  assert.equal(result.kind, 'updated')
  if (result.kind === 'updated') {
    assert.equal(result.page.models[0]?.id, 'deepseek-flash')
    assert.equal(result.etag, '"official"')
  }
  assert.equal(calls, 2)
})

test('rejects an oversized response body', async () => {
  const fetchImpl = (async () => new Response('x'.repeat(512 * 1024 + 1), { status: 200 })) as typeof fetch
  await assert.rejects(
    fetchPricingPage('USD', { etag: null, lastModified: null }, { fetchImpl }),
    (error: unknown) => error instanceof SourceFetchError && error.code === 'format',
  )
})

test('returns notModified for an official 304 response', async () => {
  const fetchImpl = (async () => new Response(null, {
    status: 304,
    headers: { etag: '"official"' },
  })) as typeof fetch

  const result = await fetchPricingPage('USD', { etag: '"official"', lastModified: null }, { fetchImpl })
  assert.equal(result.kind, 'notModified')
  if (result.kind === 'notModified') assert.equal(result.etag, '"official"')
})
