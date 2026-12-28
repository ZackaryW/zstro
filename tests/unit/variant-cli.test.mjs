import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import test from 'node:test'
import { parse, stringify } from 'yaml'

const cli = resolve('dist/cli.js')
const clean = { schemaVersion: 1, valid: true, warnings: [], errors: [] }

function invoke(root, args, status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root, encoding: 'utf8', timeout: 5000,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  })
  assert.ifError(result.error)
  assert.equal(result.status, status, result.stderr || result.stdout)
  return result
}

function report(root, command, variant, status = 0) {
  const args = variant === undefined ? [] : ['--variant', variant]
  const result = invoke(root, [command, '--json', ...args], status)
  assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

function rejected(root, variant) {
  const inspection = report(root, 'inspect', variant, 1)
  assert.deepEqual(inspection, report(root, 'check', variant, 1))
  assert.deepEqual(Object.keys(inspection).sort(), ['errors', 'schemaVersion', 'valid', 'warnings'])
  assert.equal(inspection.valid, false)
  assert.equal(inspection.errors.length, 1)
  return inspection.errors[0]
}

function waterfront(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro variant '))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync('examples/pages', root, {
    recursive: true,
    filter: path => !['.astro', 'dist', 'node_modules'].includes(basename(path)),
  })
  return root
}

test('help documents selection on the four supported commands', () => {
  const help = invoke(process.cwd(), ['--help']).stdout
  assert.deepEqual([...help.matchAll(/zstro ([\w-]+).*--variant <id>/g)].map(match => match[1]),
    ['check', 'inspect', 'dev', 'build'])
})

test('inspection preserves declaration order while check keeps its minimal response', t => {
  const root = waterfront(t)
  const file = join(root, 'zstro.yaml')
  const site = parse(readFileSync(file, 'utf8'))
  site.variants = { short: {}, default: {} }
  writeFileSync(file, stringify(site))
  const standard = report(root, 'inspect')
  assert.equal(standard.variant, 'default')
  assert.deepEqual(standard.variants, ['short', 'default'])
  assert.deepEqual(report(root, 'check', 'short'), clean)
  assert.match(invoke(root, ['check', '--variant=short']).stdout, /Waterfront walks · 3 modules/)
  const garden = resolve('examples/gallery')
  assert.equal(report(garden, 'inspect').schemaVersion, 1)
  assert.deepEqual(report(garden, 'check'), clean)
  assert.match(rejected(garden, 'default').message, /default/)
})

test('unknown, missing, empty and repeated selections cannot start Astro or replace dist', t => {
  const root = waterfront(t)
  mkdirSync(join(root, 'dist'))
  const existing = join(root, 'dist/index.html')
  writeFileSync(existing, 'earlier release')
  const before = readdirSync(root, { recursive: true }).sort()
  for (const args of [
    ['build', '--variant', 'Short'],
    ['dev', '--variant', 'missing'],
    ['build', '--variant'],
    ['build', '--variant='],
    ['dev', '--variant', 'short', '--variant=short'],
    ['check', '--variant', 'short', '--variant', 'default'],
    ['inspect', '--json', '--variant', ''],
    ['ingest', 'input.json', '--variant', 'short'],
    ['gitops-install', '--variant', 'short'],
  ]) {
    const result = invoke(root, args, 1)
    assert.match(result.stderr, /variant/i)
    assert.equal(result.stdout, '')
  }
  const issue = rejected(root, 'Short')
  for (const id of ['Short', 'default', 'short']) assert.ok(issue.message.includes(id))
  assert.deepEqual(readdirSync(root, { recursive: true }).sort(), before)
  assert.equal(readFileSync(existing, 'utf8'), 'earlier release')
})

test('default selection still reports invalid short selectors and short-only broken links', t => {
  const root = waterfront(t)
  const file = join(root, 'zstro.yaml')
  const site = parse(readFileSync(file, 'utf8'))
  site.pages.home[2] = 'stops[harbr]@short'
  writeFileSync(file, stringify(site))
  const missing = rejected(root, 'default')
  assert.equal(missing.file, 'zstro.yaml')
  assert.equal(missing.field, 'pages.home.2')
  assert.equal(missing.item, 'harbr')
  assert.equal(missing.variant, 'short')

  site.pages.home[2] = 'stops[market]@short'
  writeFileSync(file, stringify(site))
  const welcome = 'src/welcome/data.yaml'
  writeFileSync(join(root, welcome), 'href: { page: tour, module: stops, item: market }\n')
  const broken = rejected(root, 'default')
  assert.equal(broken.variant, 'short')
  assert.equal(broken.file, welcome)
  assert.equal(broken.field, 'href.item')
  assert.match(broken.message, /market/)
  assert.match(invoke(root, ['build', '--variant', 'default'], 1).stderr, /short/)
})

test('shared translation warnings appear once and survive a later fatal error', t => {
  const root = waterfront(t)
  const file = join(root, 'zstro.yaml')
  const site = parse(readFileSync(file, 'utf8'))
  site.localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
  writeFileSync(file, stringify(site))
  writeFileSync(join(root, 'locale.yaml'), stringify({
    en: { 'ui.languageMenu': 'Language', greeting: 'Hello' }, fr: { 'ui.languageMenu': 'Langue' },
  }))
  const welcome = join(root, 'src/welcome/data.yaml')
  writeFileSync(welcome, 'title: "{greeting}"\n')
  const { warnings } = report(root, 'check', 'short')
  assert.deepEqual(report(root, 'inspect', 'short').warnings, warnings)
  assert.deepEqual(warnings.map(w => [w.key, w.locale, w.file]), [['greeting', 'fr', 'src/welcome/data.yaml']])
  writeFileSync(join(root, 'locale.yaml'), stringify({
    en: { 'ui.languageMenu': 'Language', greeting: 'Hello', farewell: 'Goodbye' },
    fr: { 'ui.languageMenu': 'Langue', farewell: '{missing}' },
  }))
  writeFileSync(welcome, 'title: "{greeting} {farewell}"\n')
  const failed = report(root, 'inspect', 'short', 1)
  assert.deepEqual(failed, report(root, 'check', 'short', 1))
  assert.deepEqual(failed.warnings, warnings)
  assert.equal(failed.errors[0].code, 'unresolved_translation')
  assert.ok(!('pages' in failed || 'modules' in failed))
})
