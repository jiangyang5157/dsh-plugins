import fallbackFile from '../fallback.json'
import {
  MANUAL_REFRESH_COOLDOWN_MS,
  PRICE_RETRY_BASE_MS,
  PRICE_TTL_MS,
  SOURCE_PAGE_URLS,
} from '../shared/constants.ts'
import type {
  BillingDto,
  BillingSchedule,
  Currency,
  PricingModel,
  SourceStatus,
} from '../shared/types.ts'
import { mergeAliases, mergeModels, type ParsedPage } from './parse.ts'
import {
  fetchPricingPage,
  SourceFetchError,
  type PageValidators,
  type SourceFetchResult,
} from './source-fetch.ts'

interface FallbackFile {
  schemaVersion: number
  capturedAt: string
  models: PricingModel[]
  schedule: BillingSchedule
  aliases: Record<string, string>
}

interface SourceEntry {
  page: ParsedPage | null
  status: SourceStatus
  etag: string | null
  lastModified: string | null
}

interface RefreshOutcome {
  currency: Currency
  result?: SourceFetchResult
  error?: SourceFetchError
}

const fallback = fallbackFile as unknown as FallbackFile
const CURRENCIES = ['USD', 'CNY'] as const

function initialPage(currency: Currency): ParsedPage | null {
  const models = fallback.models.flatMap(model => {
    const prices = model.prices[currency]
    if (prices === undefined) return []
    return [{ id: model.id, version: model.version, prices }]
  })
  if (models.length === 0) return null
  return {
    currency,
    models,
    schedule: fallback.schedule,
    aliases: fallback.aliases,
  }
}

function retryDelay(failures: number): number {
  const exponent = Math.min(10, Math.max(0, failures - 1))
  return Math.min(PRICE_TTL_MS, PRICE_RETRY_BASE_MS * (2 ** exponent))
}

function sourceError(error: unknown): SourceFetchError {
  if (error instanceof SourceFetchError) return error
  return new SourceFetchError('network', error instanceof Error ? error.message : String(error))
}

/**
 * Process-local price cache. It starts from the snapshot embedded in the
 * package, revalidates the two official pages lazily on request, and never
 * writes to disk. Only one refresh may run at a time; a failed source keeps
 * its last good page and retries with bounded exponential backoff.
 */
export class BillingStore {
  private readonly sources: Record<Currency, SourceEntry>
  private readonly bundledAt: number | null
  private schedule: BillingSchedule
  private nextCheckAt = 0
  private failures = 0
  private lastManualStartAt = 0
  private inflight: Promise<void> | null = null
  private abortController: AbortController | null = null
  private disposed = false

  constructor() {
    this.sources = {
      USD: {
        page: initialPage('USD'),
        status: { verifiedAt: null, checkedAt: null, error: null },
        etag: null,
        lastModified: null,
      },
      CNY: {
        page: initialPage('CNY'),
        status: { verifiedAt: null, checkedAt: null, error: null },
        etag: null,
        lastModified: null,
      },
    }
    const capturedAt = Date.parse(fallback.capturedAt)
    this.bundledAt = Number.isFinite(capturedAt) ? capturedAt : null
    this.schedule = fallback.schedule
  }

  getDto(): BillingDto {
    const usd = this.sources.USD
    const cny = this.sources.CNY
    const pages: Partial<Record<Currency, ParsedPage | null>> = {
      USD: usd.page,
      CNY: cny.page,
    }
    return {
      schemaVersion: 1,
      models: mergeModels(pages),
      schedule: this.schedule,
      aliases: mergeAliases(pages),
      currencySources: {
        USD: { link: SOURCE_PAGE_URLS.USD, status: { ...usd.status } },
        CNY: { link: SOURCE_PAGE_URLS.CNY, status: { ...cny.status } },
      },
      nextCheckAt: this.nextCheckAt,
      ttlMs: PRICE_TTL_MS,
      refreshing: this.inflight !== null,
      bundledAt: this.bundledAt,
    }
  }

  /**
   * Start a background refresh when the TTL elapsed. Manual requests may
   * bypass the TTL, but only once per short cooldown. No request ever waits on
   * the network; the Client follows the `refreshing` flag with a short retry.
   */
  requestRefresh(options: { manual?: boolean; force?: boolean } = {}): boolean {
    if (this.disposed || this.inflight !== null) return false
    const now = Date.now()
    if (options.force !== true && now < this.nextCheckAt) return false
    if (options.manual === true) {
      if (now - this.lastManualStartAt < MANUAL_REFRESH_COOLDOWN_MS) return false
      this.lastManualStartAt = now
    }

    const controller = new AbortController()
    this.abortController = controller
    this.inflight = this.runRefresh(controller.signal)
      .catch(error => {
        console.error('deepseek-billing: pricing refresh failed', error)
      })
      .finally(() => {
        this.inflight = null
        this.abortController = null
      })
    return true
  }

  dispose(): void {
    this.disposed = true
    this.abortController?.abort()
  }

  private async runRefresh(signal: AbortSignal): Promise<void> {
    const outcomes = await Promise.all(CURRENCIES.map(currency => this.refreshSource(currency, signal)))
    if (this.disposed) return

    const now = Date.now()
    const candidateSchedules = outcomes.flatMap(outcome => {
      const entry = this.sources[outcome.currency]
      const page = outcome.error !== undefined || outcome.result === undefined
        ? entry.page
        : outcome.result.kind === 'updated'
          ? outcome.result.page
          : entry.page
      return page === null ? [] : [page.schedule]
    })
    const firstSchedule = candidateSchedules[0]
    const scheduleMismatch = firstSchedule !== undefined &&
      candidateSchedules.some(schedule => JSON.stringify(schedule) !== JSON.stringify(firstSchedule))
    if (scheduleMismatch) {
      for (const currency of CURRENCIES) {
        const entry = this.sources[currency]
        entry.status = {
          verifiedAt: entry.status.verifiedAt,
          checkedAt: now,
          error: 'format',
        }
      }
      this.failures += 1
      this.nextCheckAt = now + retryDelay(this.failures)
      return
    }

    let anyFailure = false
    for (const outcome of outcomes) {
      const entry = this.sources[outcome.currency]
      const error = outcome.error
      if (error !== undefined) {
        entry.status = {
          verifiedAt: entry.status.verifiedAt,
          checkedAt: now,
          error: error.code,
        }
        anyFailure = true
        continue
      }
      const result = outcome.result
      if (result === undefined) {
        entry.status = {
          verifiedAt: entry.status.verifiedAt,
          checkedAt: now,
          error: 'format',
        }
        anyFailure = true
        continue
      }
      if (result.kind === 'notModified' && entry.page === null) {
        entry.status = {
          verifiedAt: entry.status.verifiedAt,
          checkedAt: now,
          error: 'format',
        }
        anyFailure = true
        continue
      }
      if (result.kind === 'updated') {
        entry.page = result.page
        entry.etag = result.etag
        entry.lastModified = result.lastModified
      } else {
        entry.etag = result.etag ?? entry.etag
        entry.lastModified = result.lastModified ?? entry.lastModified
      }
      entry.status = { verifiedAt: now, checkedAt: now, error: null }
    }

    if (firstSchedule !== undefined) this.schedule = firstSchedule
    this.failures = anyFailure ? this.failures + 1 : 0
    this.nextCheckAt = now + (anyFailure ? retryDelay(this.failures) : PRICE_TTL_MS)
  }

  private async refreshSource(currency: Currency, signal: AbortSignal): Promise<RefreshOutcome> {
    const entry = this.sources[currency]
    const validators: PageValidators = {
      etag: entry.etag,
      lastModified: entry.lastModified,
    }
    try {
      const result = await fetchPricingPage(currency, validators, { signal })
      return { currency, result }
    } catch (error) {
      return { currency, error: sourceError(error) }
    }
  }
}
