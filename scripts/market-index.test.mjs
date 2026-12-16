import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import { buildMarketDocument, buildPluginEntry, readWorkspacePlugins } from './market-index-lib.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

test('builds a valid market entry from the workspace package and a published packument', async () => {
  const plugins = await readWorkspacePlugins(root)
  assert.equal(plugins.length, 1)
  const plugin = plugins[0]
  assert.ok(plugin !== undefined)
  const packument = {
    versions: {
      '0.1.0': {
        name: plugin.manifest.name,
        version: '0.1.0',
        dsh: { bundle: { patch: './cordis.patch.yml' } },
        engines: { dsh: '^0.3.0-rc.2' },
      },
      '0.0.1': {
        name: plugin.manifest.name,
        version: '0.0.1',
        deprecated: 'old test version',
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      },
      '0.0.0': {
        name: plugin.manifest.name,
        version: '0.0.0',
      },
    },
    time: {
      '0.1.0': '2026-12-16T00:00:00.000Z',
      '0.0.1': '2026-12-15T00:00:00.000Z',
      '0.0.0': '2026-12-14T00:00:00.000Z',
    },
  }
  const entry = buildPluginEntry(plugin, packument)
  assert.ok(entry !== null)
  assert.equal(entry.name, '@jiangyang5157/dsh-deepseek-billing')
  assert.equal(entry.versions.length, 1)
  assert.equal(entry.versions[0]?.version, '0.1.0')
  assert.equal(entry.versions[0]?.engines.dsh, '^0.3.0-rc.2')
  assert.deepEqual(entry.versions[0]?.source, { type: 'npm' })
  assert.equal(entry.versions[0]?.publishTimestamp, 1797379200)
  assert.match(entry.icon ?? '', /^data:image\/svg\+xml;base64,/)
  assert.equal(entry.title?.en, 'DeepSeek billing')
  assert.equal(entry.title?.zh, 'DeepSeek 计费')
  assert.equal(entry.repository?.directory, 'plugins/deepseek-billing')

  const document = {
    format: 1,
    title: { en: 'Test plugins' },
    metadata: {},
    plugins: [entry],
  }
  const parsed = parseMarketIndex(document, 'https://example.test/index.json')
  assert.equal(parsed.plugins.length, 1)
  assert.equal(parsed.plugins[0]?.versions.length, 1)
})

test('the index builder validates and sorts versions newest-first', async () => {
  const [plugin] = await readWorkspacePlugins(root)
  assert.ok(plugin !== undefined)
  const packument = {
    versions: {
      '0.1.0': {
        name: plugin.manifest.name,
        version: '0.1.0',
        dsh: { bundle: { patch: './cordis.patch.yml' } },
        engines: { dsh: '^0.3.0-rc.2' },
      },
      '0.2.0': {
        name: plugin.manifest.name,
        version: '0.2.0',
        dsh: { bundle: { patch: './cordis.patch.yml' } },
        engines: { dsh: '^0.3.0-rc.2' },
      },
    },
    time: {
      '0.1.0': '2026-12-16T00:00:00.000Z',
      '0.2.0': '2026-12-17T00:00:00.000Z',
    },
  }
  const entry = buildPluginEntry(plugin, packument)
  assert.ok(entry !== null)
  assert.equal(entry.versions.length, 2)
  const built = buildMarketDocument([entry], 'https://example.test/index.json')
  assert.deepEqual(built.plugins[0]?.versions.map(version => version.version), ['0.2.0', '0.1.0'])
})
