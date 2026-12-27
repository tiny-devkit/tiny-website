#!/usr/bin/env node
/**
 * Package the embedded Tiny devtool + compiled fixtures into `.cache/site-public/devtool`.
 *
 * Uses installed packages (`@tiny-devkit/compiler` + `@tiny-devkit/cli`'s bundled
 * fixture-free `dist/devtool-ui`) and compiles fixtures discovered under `TINY_TESTS_DIR`
 * (or `--fixtures <dir>`). Never hardcodes cross-repository relative paths.
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileMiniProgram } from '@tiny-devkit/compiler'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = path.join(rootDir, '.cache/site-public/devtool')
const runtimeDir = path.join(publicDir, 'runtime')
const require = createRequire(import.meta.url)

const FIXTURE_ROOTS = ['apps', 'e2e']
const PREFERRED_ORDER = ['demo', 'mini', 'todo', 'wechat-demo', 'echarts']

const args = process.argv.slice(2)
let fixturesRootArg = process.env.TINY_TESTS_DIR || ''
let devtoolUiDirArg = process.env.TINY_DEVTOOL_UI_DIR || ''
const optional = args.includes('--optional')

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--fixtures' && args[i + 1]) {
    fixturesRootArg = args[++i]
  } else if (args[i] === '--devtool-ui' && args[i + 1]) {
    devtoolUiDirArg = args[++i]
  }
}

const requestedApps = (process.env.TINY_SITE_DEVTOOL_APPS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

function fail(message) {
  console.error(`[site:devtool] ${message}`)
  process.exit(1)
}

function resolveDevtoolUiDir() {
  if (devtoolUiDirArg) {
    const resolved = path.resolve(rootDir, devtoolUiDirArg)
    if (!fs.existsSync(path.join(resolved, 'index.html'))) {
      fail(`TINY_DEVTOOL_UI_DIR missing index.html: ${resolved}`)
    }
    return resolved
  }
  const cliEntry = require.resolve('@tiny-devkit/cli')
  const candidate = path.join(path.dirname(cliEntry), 'devtool-ui')
  if (!fs.existsSync(path.join(candidate, 'index.html'))) {
    fail(
      `Missing bundled devtool UI at ${candidate}. ` +
        'Build `@tiny-devkit/cli` (`pnpm build:devtool-ui`) or set TINY_DEVTOOL_UI_DIR.',
    )
  }
  return candidate
}

function resolveAppConfigPath(sourceDir) {
  const tinyConfigPath = path.join(sourceDir, 'tiny.config.json')
  if (!fs.existsSync(tinyConfigPath)) return path.join(sourceDir, 'app.json')
  try {
    const config = JSON.parse(fs.readFileSync(tinyConfigPath, 'utf8'))
    const appConfig = config?.compatibility?.files?.appConfig
    if (typeof appConfig === 'string' && appConfig.trim().length > 0) {
      return path.resolve(sourceDir, appConfig.trim())
    }
  } catch (error) {
    fail(`Failed to parse ${tinyConfigPath}: ${error instanceof Error ? error.message : String(error)}`)
  }
  return path.join(sourceDir, 'app.json')
}

function discoverFixtures(testsRoot) {
  const apps = []
  const seen = new Map()
  for (const subRoot of FIXTURE_ROOTS) {
    const dir = path.join(testsRoot, subRoot)
    if (!fs.existsSync(dir)) continue
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      if (seen.has(entry.name)) {
        fail(`Duplicate fixture id "${entry.name}" in ${seen.get(entry.name)} and ${subRoot}`)
      }
      seen.set(entry.name, subRoot)
      const sourceDir = path.join(dir, entry.name)
      const configPath = resolveAppConfigPath(sourceDir)
      if (!fs.existsSync(configPath)) continue
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
      const pages = Array.isArray(config.pages)
        ? config.pages.filter((page) => typeof page === 'string' && page.length > 0)
        : []
      if (pages.length === 0) continue
      const subPackages = Array.isArray(config.subPackages)
        ? config.subPackages
        : Array.isArray(config.subpackages) ? config.subpackages : []
      const subPages = subPackages.reduce(
        (count, sub) => count + (Array.isArray(sub?.pages) ? sub.pages.length : 0),
        0,
      )
      apps.push({
        id: entry.name,
        label: `${subRoot}/${entry.name}`,
        title: typeof config.window?.navigationBarTitleText === 'string'
          ? config.window.navigationBarTitleText
          : '',
        pages: pages.length + subPages,
        firstPage: pages[0],
        sourceDir,
      })
    }
  }
  return apps.sort((left, right) => {
    const li = PREFERRED_ORDER.indexOf(left.id)
    const ri = PREFERRED_ORDER.indexOf(right.id)
    if (li !== ri) {
      if (li === -1) return 1
      if (ri === -1) return -1
      return li - ri
    }
    return left.id.localeCompare(right.id)
  })
}

function walkFiles(target) {
  const files = []
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = path.join(target, entry.name)
    if (entry.isDirectory()) files.push(...walkFiles(full))
    else if (entry.isFile()) files.push(full)
  }
  return files
}

function stripManifestSourceMapPaths(value) {
  if (Array.isArray(value)) {
    for (const child of value) stripManifestSourceMapPaths(child)
    return
  }
  if (!value || typeof value !== 'object') return
  delete value.sourceMapPath
  delete value.lowPrioritySourceMapPath
  for (const child of Object.values(value)) stripManifestSourceMapPaths(child)
}

function stripSourceMaps(appOutputDir) {
  let removed = 0
  for (const file of walkFiles(appOutputDir)) {
    if (file.endsWith('.map')) {
      fs.rmSync(file)
      removed += 1
      continue
    }
    if (!file.endsWith('.js') && !file.endsWith('.css')) continue
    const content = fs.readFileSync(file, 'utf8')
    const stripped = file.endsWith('.js')
      ? content.replace(/^[ \t]*\/\/[#@] sourceMappingURL=.*\r?\n?/gm, '')
      : content.replace(/\/\*[#@] sourceMappingURL=[\s\S]*?\*\/\s*/g, '')
    if (stripped !== content) fs.writeFileSync(file, stripped)
  }
  const manifestPath = path.join(appOutputDir, 'manifest.json')
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    stripManifestSourceMapPaths(manifest)
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  }
  return removed
}

if (!fixturesRootArg) {
  if (optional) {
    console.log('[site:devtool] TINY_TESTS_DIR not set; skipping embedded devtool staging (--optional).')
    process.exit(0)
  }
  fail('Set TINY_TESTS_DIR=/path/to/tiny-tests (or pass --fixtures <dir>) to build the embedded devtool.')
}

const fixturesRoot = path.resolve(rootDir, fixturesRootArg)
if (!fs.existsSync(fixturesRoot)) {
  fail(`Fixtures directory does not exist: ${fixturesRoot}`)
}

const devtoolUiDir = resolveDevtoolUiDir()
const discovered = discoverFixtures(fixturesRoot)
if (discovered.length === 0) fail(`No fixtures found under ${fixturesRoot}/{apps,e2e}`)

const selectedApps = requestedApps.length > 0
  ? [...new Set(requestedApps)].map((id) => {
      const app = discovered.find((item) => item.id === id)
      if (!app) fail(`Unknown fixture "${id}" in TINY_SITE_DEVTOOL_APPS`)
      return app
    })
  : discovered

fs.rmSync(publicDir, { recursive: true, force: true })
fs.mkdirSync(publicDir, { recursive: true })
fs.cpSync(devtoolUiDir, publicDir, { recursive: true })
fs.rmSync(runtimeDir, { recursive: true, force: true })
fs.mkdirSync(runtimeDir, { recursive: true })

let strippedMaps = 0
for (const app of selectedApps) {
  const startedAt = Date.now()
  const outDir = path.join(runtimeDir, 'apps', app.id, 'generated')
  const result = await compileMiniProgram({
    sourceDir: app.sourceDir,
    outputDir: outDir,
    clean: true,
  })
  const errors = result.diagnostics.filter((item) => item.severity === 'error')
  if (errors.length > 0) {
    fail(`Failed to compile ${app.id}: ${errors.map((item) => item.message).join('; ')}`)
  }
  strippedMaps += stripSourceMaps(outDir)
  console.log(`[site:devtool] compiled ${app.id} (${Date.now() - startedAt}ms)`)
}

const registryPayload = {
  schemaVersion: 1,
  apps: selectedApps.map(({ id, label, title, pages, firstPage }) => ({
    id,
    label,
    title,
    pages,
    firstPage,
  })),
}
fs.writeFileSync(path.join(runtimeDir, 'apps.json'), `${JSON.stringify(registryPayload, null, 2)}\n`)
console.log(
  `[site:devtool] staged ${selectedApps.length} fixture(s) into ${path.relative(rootDir, publicDir)} ` +
    `(stripped ${strippedMaps} source map(s))`,
)
