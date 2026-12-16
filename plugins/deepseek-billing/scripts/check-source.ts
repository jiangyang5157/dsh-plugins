import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchPricingPage } from '../src/host/source-fetch.ts'
import { mergeAliases, mergeModels, type ParsedPage } from '../src/host/parse.ts'
import type { BillingSchedule, Currency, PricingModel } from '../src/shared/types.ts'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const currencies: Currency[] = ['USD', 'CNY']

interface FallbackFile {
  models: PricingModel[]
  schedule: BillingSchedule
  aliases: Record<string, string>
}

function stableAliases(aliases: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(aliases).sort(([left], [right]) => left.localeCompare(right)))
}

function describe(label: string, left: unknown, right: unknown): string | null {
  return JSON.stringify(left) === JSON.stringify(right) ? null : label
}

async function main(): Promise<void> {
  const fallback = JSON.parse(await readFile(path.join(root, 'src', 'fallback.json'), 'utf8')) as FallbackFile
  const pages: ParsedPage[] = []
  for (const currency of currencies) {
    const result = await fetchPricingPage(currency, { etag: null, lastModified: null })
    if (result.kind !== 'updated') throw new Error(`No fresh pricing page for ${currency}`)
    pages.push(result.page)
  }
  const [usd, cny] = pages
  if (usd === undefined || cny === undefined) throw new Error('Both pricing pages are required')
  if (JSON.stringify(usd.schedule) !== JSON.stringify(cny.schedule)) {
    throw new Error('The English and Chinese pages disagree on the peak schedule')
  }

  const liveModels = mergeModels({ USD: usd, CNY: cny })
  const liveAliases = stableAliases(mergeAliases({ USD: usd, CNY: cny }))
  const changes = [
    describe('models/prices', fallback.models, liveModels),
    describe('schedule', fallback.schedule, cny.schedule),
    describe('aliases', stableAliases(fallback.aliases), liveAliases),
  ].filter((label): label is string => label !== null)

  console.log(`Parsed ${liveModels.length} official models and ${cny.schedule.windows.length} peak windows.`)
  if (changes.length > 0) {
    console.error(`Bundled snapshot differs from the live official pages: ${changes.join(', ')}.`)
    console.error('Run the fallback update and review the changed data before the next release.')
    process.exitCode = 1
    return
  }
  console.log('Bundled snapshot matches the live official pages.')
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
