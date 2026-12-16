import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import { DEFAULT_INDEX_URL } from './market-index-lib.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const indexUrl = process.env.MARKET_INDEX_URL ?? DEFAULT_INDEX_URL
const file = path.join(root, 'market', 'index.json')
const value = JSON.parse(await readFile(file, 'utf8'))
const parsed = parseMarketIndex(value, indexUrl)
console.log(`Validated ${parsed.plugins.length} plugin(s) and ${parsed.plugins.reduce((total, plugin) => total + plugin.versions.length, 0)} version(s) in ${path.relative(root, file)}`)
