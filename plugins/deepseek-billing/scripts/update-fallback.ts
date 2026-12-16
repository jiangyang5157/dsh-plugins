import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchPricingPage } from '../src/host/source-fetch.ts'
import { mergeAliases, mergeModels } from '../src/host/parse.ts'
import type { Currency } from '../src/shared/types.ts'

const here = path.dirname(fileURLToPath(import.meta.url))
const output = path.join(here, '..', 'src', 'fallback.json')
const currencies: Currency[] = ['USD', 'CNY']

async function main(): Promise<void> {
  const results = await Promise.all(currencies.map(async currency => {
    const result = await fetchPricingPage(currency, { etag: null, lastModified: null })
    if (result.kind !== 'updated') throw new Error(`No fresh pricing page for ${currency}`)
    return result.page
  }))
  const [usd, cny] = results
  if (usd === undefined || cny === undefined) throw new Error('Both pricing pages are required')
  if (JSON.stringify(usd.schedule) !== JSON.stringify(cny.schedule)) {
    throw new Error('The English and Chinese pages disagree on the peak schedule; refusing to update the fallback')
  }
  const fallback = {
    schemaVersion: 1 as const,
    capturedAt: new Date().toISOString(),
    models: mergeModels({ USD: usd, CNY: cny }),
    schedule: cny.schedule,
    aliases: mergeAliases({ USD: usd, CNY: cny }),
  }
  await writeFile(output, `${JSON.stringify(fallback, null, 2)}\n`, 'utf8')
  console.log(`Wrote ${path.relative(process.cwd(), output)} with ${fallback.models.length} models.`)
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
