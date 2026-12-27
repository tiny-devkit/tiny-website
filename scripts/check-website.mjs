#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
const problems = []
const requireDevtool = process.env.TINY_REQUIRE_DEVTOOL === '1'
const requestedFixtureIds = (process.env.TINY_SITE_DEVTOOL_APPS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

function readJson(relativePath) {
  const filePath = path.join(rootDir, relativePath)
  if (!fs.existsSync(filePath)) {
    problems.push(`missing ${relativePath}`)
    return null
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    problems.push(`invalid JSON in ${relativePath}: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

function walkFiles(target) {
  const files = []
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const fullPath = path.join(target, entry.name)
    if (entry.isDirectory()) files.push(...walkFiles(fullPath))
    else if (entry.isFile()) files.push(fullPath)
  }
  return files
}

const siteBaseRaw = process.env.TINY_SITE_BASE || '/'
const siteBase = siteBaseRaw.endsWith('/') ? siteBaseRaw : `${siteBaseRaw}/`
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function checkRelativeHtml(relativePath) {
  const filePath = path.join(rootDir, relativePath)
  if (!fs.existsSync(filePath)) {
    problems.push(`missing ${relativePath}`)
    return ''
  }
  const html = fs.readFileSync(filePath, 'utf8')
  const htmlDir = path.dirname(filePath)
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|data:|#)/.test(target)) continue
    if (target.startsWith('/')) {
      problems.push(`root-absolute asset path in ${relativePath}: ${target}`)
      continue
    }
    const file = path.resolve(htmlDir, target.split(/[?#]/)[0])
    if (!file.startsWith(rootDir + path.sep)) {
      problems.push(`asset escapes dist in ${relativePath}: ${target}`)
    } else if (!fs.existsSync(file)) {
      problems.push(`missing asset referenced by ${relativePath}: ${target}`)
    }
  }
  return html
}

function checkSitePage(relativePath) {
  const filePath = path.join(rootDir, relativePath)
  if (!fs.existsSync(filePath)) {
    problems.push(`missing prerendered page ${relativePath}`)
    return
  }
  const html = fs.readFileSync(filePath, 'utf8')
  if (!/<div id="root">\s*</.test(html)) {
    problems.push(`no prerendered markup in ${relativePath}`)
  }
  if (!new RegExp(`<script[^>]+src="${escapeRegExp(siteBase)}assets/`).test(html)) {
    problems.push(`JS entry does not use the site base in ${relativePath}`)
  }
  if (!/<title>[^<]+<\/title>/.test(html)) {
    problems.push(`missing <title> in ${relativePath}`)
  }
  if (!/<link rel="canonical" href="[^"]+" \/>/.test(html)) {
    problems.push(`missing canonical link in ${relativePath}`)
  }
  if (!/<script type="application\/ld\+json">/.test(html)) {
    problems.push(`missing JSON-LD in ${relativePath}`)
  }
  for (const match of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
    if (!match[1].startsWith(siteBase)) {
      problems.push(`URL outside the site base in ${relativePath}: ${match[1]}`)
    }
  }
  for (const match of html.matchAll(/<a[^>]+href="(\/[^"]*)"/g)) {
    const target = match[1].split(/[?#]/)[0]
    const file = path.join(rootDir, target.slice(siteBase.length), 'index.html')
    const landing = path.join(rootDir, target.slice(siteBase.length))
    if (!fs.existsSync(file) && !fs.existsSync(landing)) {
      problems.push(`internal link without a page in ${relativePath}: ${match[1]}`)
    }
  }
}

checkSitePage('index.html')
const routeDirectories = fs
  .readdirSync(rootDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => !['assets', 'devtool'].includes(name))
  .filter((name) => fs.existsSync(path.join(rootDir, name, 'index.html')))
for (const name of routeDirectories) {
  checkSitePage(path.join(name, 'index.html'))
  if (!fs.existsSync(path.join(rootDir, `${name}.md`))) {
    problems.push(`missing markdown mirror ${name}.md`)
  }
}

for (const file of ['index.md', 'llms.txt', 'llms-full.txt', 'sitemap.xml', 'robots.txt', '404.html', 'favicon.svg']) {
  if (!fs.existsSync(path.join(rootDir, file))) problems.push(`missing ${file}`)
}
if (fs.existsSync(path.join(rootDir, 'index.html'))) {
  const home = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8')
  if (!home.includes(`href="${siteBase}favicon.svg"`)) {
    problems.push(`index.html does not link ${siteBase}favicon.svg as a file`)
  }
}
if (fs.existsSync(path.join(rootDir, '404.html'))) {
  const notFound = fs.readFileSync(path.join(rootDir, '404.html'), 'utf8')
  if (!/name="robots" content="noindex"/.test(notFound)) {
    problems.push('404.html is not marked noindex')
  }
  if (/<script[^>]+src="[^"]*assets\//.test(notFound)) {
    problems.push('404.html still loads the app bundle')
  }
}
if (fs.existsSync(path.join(rootDir, 'robots.txt'))) {
  const robots = fs.readFileSync(path.join(rootDir, 'robots.txt'), 'utf8')
  if (!robots.includes('Sitemap:')) problems.push('robots.txt has no Sitemap entry')
}
if (fs.existsSync(path.join(rootDir, 'sitemap.xml'))) {
  const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8')
  for (const name of routeDirectories) {
    if (!sitemap.includes(`/${name}/<`)) problems.push(`sitemap.xml is missing /${name}/`)
  }
}

const devtoolDistDir = path.join(rootDir, 'devtool')
const hasDevtool = fs.existsSync(devtoolDistDir)
if (requireDevtool && !hasDevtool) {
  problems.push('missing dist/devtool (run pnpm build:devtool first)')
}
if (hasDevtool) {
  const html = checkRelativeHtml('devtool/index.html')
  if (html && !/name="robots" content="noindex"/.test(html)) {
    problems.push('devtool/index.html is not marked noindex')
  }
  const forbiddenDevtoolUrl =
    /["'`]\/(?:runtime\/apps(?:\.json|\/)|service\.html|render\.html)/
  const bundles = walkFiles(devtoolDistDir).filter(
    (file) =>
      file.endsWith('.js') &&
      !path.relative(devtoolDistDir, file).startsWith(`runtime${path.sep}`),
  )
  if (bundles.length === 0) problems.push('devtool has no JS bundles')
  for (const file of bundles) {
    const source = fs.readFileSync(file, 'utf8')
    if (forbiddenDevtoolUrl.test(source)) {
      problems.push(`root-absolute devtool URL in ${path.relative(rootDir, file)}`)
    }
  }
  if (!fs.existsSync(path.join(rootDir, 'devtool/nextHost.js'))) {
    problems.push('missing devtool/nextHost.js')
  }
  const registry = readJson('devtool/runtime/apps.json')
  if (registry) {
    if (!Array.isArray(registry.apps) || registry.apps.length === 0) {
      problems.push('devtool/runtime/apps.json has no apps')
    } else if (requestedFixtureIds.length > 0) {
      const actualIds = new Set(registry.apps.map((app) => app?.id).filter(Boolean))
      for (const id of requestedFixtureIds) {
        if (!actualIds.has(id)) problems.push(`devtool/runtime/apps.json is missing ${id}`)
      }
    }
    for (const app of registry.apps ?? []) {
      if (!app || typeof app.id !== 'string') continue
      const manifestPath = `devtool/runtime/apps/${app.id}/generated/manifest.json`
      const manifest = readJson(manifestPath)
      if (manifest && (!Array.isArray(manifest.pages) || manifest.pages.length === 0)) {
        problems.push(`devtool runtime manifest for ${app.id} has no pages`)
      }
      if (manifest) {
        const manifestText = fs.readFileSync(path.join(rootDir, manifestPath), 'utf8')
        if (/"(?:lowPriority)?sourceMapPath"/.test(manifestText)) {
          problems.push(`source map path left in ${manifestPath}`)
        }
      }
      for (const file of ['service.js', 'templates.js']) {
        if (!fs.existsSync(path.join(rootDir, `devtool/runtime/apps/${app.id}/generated`, file))) {
          problems.push(`missing devtool runtime artifact: ${app.id}/generated/${file}`)
        }
      }
    }
  }
  const generatedAppsDir = path.join(rootDir, 'devtool/runtime/apps')
  if (fs.existsSync(generatedAppsDir)) {
    for (const file of walkFiles(generatedAppsDir)) {
      const relativePath = path.relative(rootDir, file)
      if (file.endsWith('.map')) {
        problems.push(`source map left in published artifacts: ${relativePath}`)
      } else if (file.endsWith('.js') || file.endsWith('.css')) {
        if (fs.readFileSync(file, 'utf8').includes('sourceMappingURL')) {
          problems.push(`sourceMappingURL left in published artifacts: ${relativePath}`)
        }
      }
    }
  }
}

if (problems.length > 0) {
  console.error('Website build check failed:')
  for (const item of problems) console.error(`- ${item}`)
  process.exit(1)
}
console.log(
  `Website build OK (${routeDirectories.length + 1} prerendered pages at ${siteBase}` +
    `${hasDevtool ? ', embedded devtool verified' : ', static docs only'})`,
)
