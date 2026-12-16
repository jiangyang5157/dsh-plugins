import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const requiredFiles = [
  'lib/index.js',
  'lib/client.js',
  'cordis.patch.yml',
  'locale/en.json',
  'locale/zh.json',
  'docs/DETAIL.md',
  'docs/DETAIL.zh.md',
  'docs/REFERENCE.md',
  'docs/DEVELOPMENT.md',
  'docs/preview.en.webp',
  'docs/preview.zh.webp',
  'icon.svg',
  'README.md',
]

for (const file of requiredFiles) {
  await access(path.join(root, file))
}

assert.match(manifest.engines?.dsh ?? '', /^\^0\.3\.0-rc\.2$/)
assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
assert.equal(manifest.dsh?.client?.platform, 'web')
assert.equal(manifest.main, 'lib/index.js')
assert.equal(manifest.exports?.['.'], './lib/index.js')
assert.equal(manifest.exports?.['./client'], './lib/client.js')
assert.ok(manifest.files.includes('lib'))

const host = await import(`${pathToFileURL(path.join(root, 'lib/index.js')).href}?check=${Date.now()}`)
assert.equal(typeof host.apply, 'function')
assert.deepEqual(host.inject, ['webServer'])

const client = await readFile(path.join(root, 'lib/client.js'), 'utf8')
assert.ok(client.includes('window.__ModuleLoader__.load({'))
assert.ok(client.includes(`id: ${JSON.stringify(manifest.name)},`))
assert.ok(client.includes('factory(require) {'))
assert.ok(client.includes('return module.exports;'))
// The account child must carry `remote` with its namespace; without it the
// child cannot read `remote.account` and the balance stays disabled.
assert.match(client, /\[\s*(["'])remote\1\s*,\s*\1remote\.account\1\s*,\s*\1remoteAccess\1\s*\]/)

let registration
const sandbox = {
  console,
  document: undefined,
  localStorage: undefined,
  navigator: {},
  window: {
    __ModuleLoader__: {
      load(entry) {
        registration = entry
      },
    },
  },
}
vm.createContext(sandbox)
vm.runInContext(client, sandbox, { filename: 'lib/client.js' })
assert.equal(registration?.id, manifest.name)
const react = {
  createElement() { return null },
  Fragment: Symbol.for('react.fragment'),
  useCallback() {},
  useEffect() {},
  useLayoutEffect() {},
  useMemo() {},
  useRef() {},
  useState() {},
  useSyncExternalStore() {},
}
const clientExports = registration.factory((id) => {
  if (id === 'react') return react
  throw new Error(`client unexpectedly requires ${id}`)
})
assert.equal(typeof clientExports.apply, 'function')
assert.deepEqual([...clientExports.inject], ['slots', 'locale'])

const detailByLocale = {
  en: 'docs/DETAIL.md',
  zh: 'docs/DETAIL.zh.md',
}
for (const locale of ['en', 'zh']) {
  const metadata = JSON.parse(await readFile(path.join(root, 'locale', `${locale}.json`), 'utf8'))
  assert.ok(typeof metadata.meta?.title === 'string' && metadata.meta.title.length > 0)
  assert.ok(typeof metadata.meta?.description === 'string' && metadata.meta.description.length > 0)
  assert.equal(metadata.meta?.detail, detailByLocale[locale])
  const detailPath = path.join(root, metadata.meta.detail)
  const detail = await readFile(detailPath, 'utf8')
  const images = [...detail.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/gu)]
  assert.equal(images.length, 1, `${locale} detail document must contain one feature image`)
  assert.ok(images[0][1].trim().length > 0, `${locale} feature image needs alt text`)
  const imagePath = path.resolve(path.dirname(detailPath), images[0][2])
  assert.ok(imagePath.startsWith(`${root}${path.sep}`), `${locale} feature image must stay inside the package`)
  await access(imagePath)
  assert.equal(path.extname(imagePath), '.webp')
}

console.log(`Artifact checks passed for ${manifest.name}@${manifest.version}`)
