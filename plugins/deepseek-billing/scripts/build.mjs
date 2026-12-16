import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const outDir = path.join(root, 'lib')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

await mkdir(outDir, { recursive: true })

await build({
  absWorkingDir: root,
  entryPoints: ['src/host/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  legalComments: 'none',
  sourcemap: false,
  logLevel: 'info',
})

const client = await build({
  absWorkingDir: root,
  entryPoints: ['src/client/index.tsx'],
  outfile: 'lib/client.js',
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  external: ['react'],
  minify: true,
  legalComments: 'none',
  sourcemap: false,
  logLevel: 'info',
})

const compiled = client.outputFiles[0]?.text
if (compiled === undefined) throw new Error('esbuild did not produce a client bundle')

const wrapped = [
  'window.__ModuleLoader__.load({',
  `  id: ${JSON.stringify(manifest.name)},`,
  '  factory(require) {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  compiled,
  '    return module.exports;',
  '  },',
  '});',
  '',
].join('\n')

await writeFile(path.join(outDir, 'client.js'), wrapped, 'utf8')
console.log(`Built ${manifest.name} ${manifest.version}`)
