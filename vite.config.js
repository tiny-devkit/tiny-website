import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { docsPlugin } from './vite-plugin-docs.js'

const root = path.dirname(fileURLToPath(import.meta.url))

// GitHub Pages project sites live under `/<repo>/`; local dev and preview use
// `/`. The value is baked into asset URLs and every internal link.
const rawBase = process.env.TINY_SITE_BASE || '/'
const siteBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
// The SSR pass renders markup only; copying the devtool build again would just
// waste time.
const isSsrBuild = process.env.TINY_SSR === '1'
const publicDir = path.resolve(root, '.cache/site-public')

// Brand assets are source files in `assets/` at the repo root. Stage them into
// the public dir so Vite serves them in dev and emits them as real files under
// `dist/` on build.
function stageBrandAssets() {
  if (isSsrBuild) return
  fs.mkdirSync(publicDir, { recursive: true })
  for (const file of ['favicon.svg']) {
    fs.copyFileSync(path.resolve(root, 'assets', file), path.join(publicDir, file))
  }
}

stageBrandAssets()

// Static docs builds may omit the debugger or ship only selected fixtures.
const registry = path.join(publicDir, 'devtool/runtime/apps.json')
const exampleIds = fs.existsSync(registry)
  ? JSON.parse(fs.readFileSync(registry, 'utf8')).apps.map((app) => app.id)
  : []

export default defineConfig({
  base: siteBase,
  define: { __TINY_EXAMPLE_IDS__: JSON.stringify(exampleIds) },
  // The embedded devtool is a build artifact, not source. `build:devtool`
  // writes it here so Vite serves it in dev and copies it to `dist/devtool/`
  // on build without polluting git.
  publicDir: isSsrBuild ? false : publicDir,
  plugins: [docsPlugin({ root })],
  server: {
    host: '127.0.0.1',
    port: 4173,
    fs: { allow: [root] },
  },
  preview: { host: '127.0.0.1', port: 4173 },
})
