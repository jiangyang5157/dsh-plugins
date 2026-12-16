import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'

export const DEFAULT_REGISTRY = 'https://registry.npmjs.org'
export const DEFAULT_INDEX_URL = 'https://jiangyang5157.github.io/dsh-plugins/index.json'
export const MARKET_TITLE = { en: 'DeepSeek Harness plugins', zh: 'DeepSeek Harness 插件' }
export const MARKET_DESCRIPTION = {
  en: 'Independent DeepSeek Harness plugins maintained by jiangyang5157.',
  zh: '由 jiangyang5157 维护的独立 DeepSeek Harness 插件。',
}

const ICON_TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

function exportPath(value) {
  if (typeof value === 'string') return value
  if (value === null || typeof value !== 'object') return undefined
  for (const name of ['default', 'import', 'require']) {
    if (typeof value[name] === 'string') return value[name]
  }
  return undefined
}

function cleanRepositoryUrl(value) {
  if (typeof value !== 'string') return undefined
  let url = value.replace(/^git\+/, '').replace(/\.git$/, '')
  if (url.startsWith('git@github.com:')) url = `https://github.com/${url.slice('git@github.com:'.length)}`
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    if (parsed.username !== '' || parsed.password !== '') return undefined
    parsed.search = ''
    parsed.hash = ''
    return parsed.href
  } catch {
    return undefined
  }
}

async function readLocalizedMetadata(pluginDir) {
  const localeDir = path.join(pluginDir, 'locale')
  let entries = []
  try {
    entries = await readdir(localeDir, { withFileTypes: true })
  } catch {
    return {}
  }
  const titles = {}
  const descriptions = {}
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue
    const language = entry.name.slice(0, -'.json'.length).toLowerCase()
    if (!/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/u.test(language)) continue
    let metadata
    try {
      metadata = JSON.parse(await readFile(path.join(localeDir, entry.name), 'utf8'))
    } catch {
      continue
    }
    if (typeof metadata?.meta?.title === 'string' && metadata.meta.title.trim() !== '') {
      titles[language] = metadata.meta.title
    }
    if (typeof metadata?.meta?.description === 'string' && metadata.meta.description.trim() !== '') {
      descriptions[language] = metadata.meta.description
    }
  }
  return {
    ...(Object.hasOwn(titles, 'en') ? { title: titles } : {}),
    ...(Object.hasOwn(descriptions, 'en') ? { description: descriptions } : {}),
  }
}

async function readIconDataUrl(pluginDir, manifest) {
  const iconPath = typeof manifest.icon === 'string'
    ? manifest.icon
    : exportPath(manifest.exports?.['./icon'])
  if (iconPath === undefined) return undefined
  const absolute = path.resolve(pluginDir, iconPath)
  if (!absolute.startsWith(`${pluginDir}${path.sep}`)) return undefined
  const type = ICON_TYPES[path.extname(absolute).toLowerCase()]
  if (type === undefined) return undefined
  const bytes = await readFile(absolute)
  if (bytes.byteLength > 32 * 1024) throw new Error(`Icon for ${manifest.name} exceeds the market's inline icon limit`)
  return `data:${type};base64,${bytes.toString('base64')}`
}

/** Read the publishable bundle packages in this workspace. */
export async function readWorkspacePlugins(workspaceRoot) {
  const pluginsDir = path.join(workspaceRoot, 'plugins')
  const entries = await readdir(pluginsDir, { withFileTypes: true })
  const plugins = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const pluginDir = path.join(pluginsDir, entry.name)
    const manifest = JSON.parse(await readFile(path.join(pluginDir, 'package.json'), 'utf8'))
    if (manifest.private === true || typeof manifest.dsh?.bundle?.patch !== 'string') continue
    const localized = await readLocalizedMetadata(pluginDir)
    const repositoryUrl = cleanRepositoryUrl(manifest.repository?.url)
    plugins.push({
      dir: pluginDir,
      manifest,
      localized,
      icon: await readIconDataUrl(pluginDir, manifest),
      repository: repositoryUrl === undefined
        ? undefined
        : {
            url: repositoryUrl,
            ...(typeof manifest.repository?.directory === 'string'
              ? { directory: manifest.repository.directory }
              : {}),
          },
    })
  }
  return plugins.sort((left, right) => left.manifest.name.localeCompare(right.manifest.name))
}

/** Query the full packument for the version manifests and publish times. */
export async function fetchPackument(packageName, options = {}) {
  const registry = (options.registry ?? DEFAULT_REGISTRY).replace(/\/+$/, '')
  const encoded = packageName.startsWith('@') ? packageName.replace('/', '%2F') : packageName
  const response = await (options.fetchImpl ?? fetch)(`${registry}/${encoded}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  })
  if (response.status === 404) throw new Error(`${packageName} is not published to npm`)
  if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status} for ${packageName}`)
  const value = await response.json()
  if (value === null || typeof value !== 'object' || value.versions === null || typeof value.versions !== 'object') {
    throw new Error(`npm registry returned an unexpected packument for ${packageName}`)
  }
  return value
}

/** Convert one published npm packument into a format-1 market plugin entry. */
export function buildPluginEntry(workspacePlugin, packument) {
  const { manifest, localized, icon, repository } = workspacePlugin
  const versions = []
  for (const [version, versionManifest] of Object.entries(packument.versions ?? {})) {
    if (versionManifest === null || typeof versionManifest !== 'object') continue
    if (versionManifest.deprecated !== undefined && versionManifest.deprecated !== false) continue
    if (typeof versionManifest.dsh?.bundle?.patch !== 'string') continue
    const published = packument.time?.[version]
    const timestamp = typeof published === 'string' ? Date.parse(published) : Number.NaN
    if (!Number.isFinite(timestamp)) continue
    const dsh = versionManifest.engines?.dsh
    versions.push({
      version,
      publishTimestamp: Math.floor(timestamp / 1000),
      source: { type: 'npm' },
      engines: typeof dsh === 'string' ? { dsh } : {},
    })
  }
  if (versions.length === 0) return null
  return {
    name: manifest.name,
    ...localized,
    ...(icon === undefined ? {} : { icon }),
    ...(typeof manifest.author === 'string' ? { author: manifest.author } : {}),
    ...(typeof manifest.homepage === 'string' ? { homepage: manifest.homepage } : {}),
    ...(repository === undefined ? {} : { repository }),
    metadata: {
      ...(Array.isArray(manifest.keywords) ? { keywords: manifest.keywords } : {}),
    },
    versions,
  }
}

/** Build and validate the complete format-1 market document. */
export function buildMarketDocument(plugins, indexUrl = DEFAULT_INDEX_URL) {
  const document = {
    format: 1,
    title: MARKET_TITLE,
    description: MARKET_DESCRIPTION,
    metadata: { categories: {}, labels: {}, sortKeys: {} },
    plugins,
  }
  return parseMarketIndex(document, indexUrl)
}
