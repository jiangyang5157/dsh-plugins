import { SOURCE_URLS } from '../shared/constants.ts'
import type { Currency, SourceErrorCode } from '../shared/types.ts'
import { parsePricingMarkdown, type ParsedPage } from './parse.ts'

const MAX_SOURCE_BYTES = 512 * 1024
const REQUEST_TIMEOUT_MS = 8_000
const MAX_REDIRECTS = 5
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

export class SourceFetchError extends Error {
  readonly code: SourceErrorCode

  constructor(code: SourceErrorCode, message: string) {
    super(message)
    this.name = 'SourceFetchError'
    this.code = code
  }
}

export interface PageValidators {
  etag: string | null
  lastModified: string | null
}

export type SourceFetchResult =
  | {
      kind: 'updated'
      page: ParsedPage
      etag: string | null
      lastModified: string | null
    }
  | {
      kind: 'notModified'
      etag: string | null
      lastModified: string | null
    }

export interface FetchPricingOptions {
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

function isOfficialSource(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && parsed.hostname === 'api-docs.deepseek.com'
  } catch {
    return false
  }
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  if (response.body === null) return response.text()
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      throw new SourceFetchError('format', 'Pricing source exceeded the size limit')
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

interface FetchedPage {
  response: Response
  url: string
}

async function fetchOfficialPage(
  initialUrl: string,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<FetchedPage> {
  let current = initialUrl
  for (let redirects = 0; ; redirects += 1) {
    if (!isOfficialSource(current)) {
      throw new SourceFetchError('network', 'Pricing source is not an official api-docs.deepseek.com URL')
    }
    const response = await fetchImpl(current, {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal,
    })
    if (!REDIRECT_STATUSES.has(response.status)) return { response, url: current }

    const location = response.headers.get('location')
    await response.body?.cancel()
    if (location === null || location.trim() === '') {
      throw new SourceFetchError('http', `Pricing source redirected without a location (HTTP ${response.status})`)
    }
    if (redirects >= MAX_REDIRECTS) {
      throw new SourceFetchError('network', 'Pricing source redirected too many times')
    }
    let next: URL
    try {
      next = new URL(location, current)
    } catch {
      throw new SourceFetchError('network', 'Pricing source returned an invalid redirect location')
    }
    if (!isOfficialSource(next.href)) {
      throw new SourceFetchError('network', 'Pricing source redirected away from api-docs.deepseek.com')
    }
    current = next.href
  }
}

function classifyFetchFailure(error: unknown): SourceFetchError {
  if (error instanceof SourceFetchError) return error
  return new SourceFetchError('network', error instanceof Error ? error.message : String(error))
}

/**
 * Fetch and validate one official pricing page, conditionally when validators
 * are available. Network access stays on the Host and every failure retains
 * its typed cause so the cache can keep the last good snapshot.
 */
export async function fetchPricingPage(
  currency: Currency,
  validators: PageValidators,
  options: FetchPricingOptions = {},
): Promise<SourceFetchResult> {
  const url = SOURCE_URLS[currency]
  const headers: Record<string, string> = {
    accept: 'text/markdown, text/plain;q=0.9, */*;q=0.1',
  }
  if (validators.etag !== null) headers['if-none-match'] = validators.etag
  if (validators.lastModified !== null) headers['if-modified-since'] = validators.lastModified

  const controller = new AbortController()
  const abortFromCaller = (): void => controller.abort()
  if (options.signal?.aborted === true) controller.abort()
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true })
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const { response } = await fetchOfficialPage(url, headers, options.fetchImpl ?? fetch, controller.signal)

    if (response.status === 304) {
      return {
        kind: 'notModified',
        etag: response.headers.get('etag') ?? validators.etag,
        lastModified: response.headers.get('last-modified') ?? validators.lastModified,
      }
    }
    if (!response.ok) {
      throw new SourceFetchError('http', `Pricing source returned HTTP ${response.status}`)
    }
    const text = await readLimitedText(response, MAX_SOURCE_BYTES)
    let page: ParsedPage
    try {
      page = parsePricingMarkdown(text, currency)
    } catch (error) {
      throw new SourceFetchError('parse', error instanceof Error ? error.message : String(error))
    }
    return {
      kind: 'updated',
      page,
      etag: response.headers.get('etag'),
      lastModified: response.headers.get('last-modified'),
    }
  } catch (error) {
    throw classifyFetchFailure(error)
  } finally {
    clearTimeout(timeout)
    options.signal?.removeEventListener('abort', abortFromCaller)
  }
}
