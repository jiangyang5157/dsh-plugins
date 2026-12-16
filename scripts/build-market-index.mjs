import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildMarketDocument,
  buildPluginEntry,
  fetchPackument,
  readWorkspacePlugins,
  DEFAULT_INDEX_URL,
  DEFAULT_REGISTRY,
} from './market-index-lib.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const indexUrl = process.env.MARKET_INDEX_URL ?? DEFAULT_INDEX_URL
const registry = process.env.NPM_REGISTRY ?? DEFAULT_REGISTRY

async function main() {
  const workspacePlugins = await readWorkspacePlugins(root)
  const entries = []
  for (const plugin of workspacePlugins) {
    try {
      const packument = await fetchPackument(plugin.manifest.name, { registry })
      const entry = buildPluginEntry(plugin, packument)
      if (entry === null) {
        console.error(`${plugin.manifest.name}: no published version declares a DSH bundle`)
        continue
      }
      entries.push(entry)
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
    }
  }
  if (entries.length === 0) {
    throw new Error('No published DSH bundle was found; publish a package before generating the market index')
  }
  const document = buildMarketDocument(entries, indexUrl)
  const output = path.join(root, 'market', 'index.json')
  await mkdir(path.dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify(document, null, 2)}\n`, 'utf8')
  console.log(`Wrote ${entries.length} published plugin(s) to market/index.json`)
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
