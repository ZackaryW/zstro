import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { loadSite, loadSitePlans } from '../../dist/core/index.js'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-variants-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src'))
  const site = { version: 1, sources: ['src'], modules: { banner: 'std/hero' }, pages: { home: ['banner'] } }
  function declare(variants) {
    writeFileSync(join(root, 'zstro.yaml'), stringify({ ...site, variants }))
  }
  return { root, declare, site }
}

test('selection is exact and independent of declaration order', t => {
  const { root, declare } = fixture(t)
  declare({ short: {}, default: {}, 'Walk_2-long': {} })
  const first = loadSite(root)
  assert.equal(first.variant, 'default')
  assert.deepEqual(first.variants, ['short', 'default', 'Walk_2-long'])
  assert.deepEqual(loadSite(root, { variant: 'default' }), first)
  assert.equal(loadSitePlans(root, { variant: 'Walk_2-long' }).plans.en.variant, 'Walk_2-long')
  for (const variant of ['Short', 'constructor', '', 'toString']) {
    assert.throws(() => loadSite(root, { variant }), /short.*default.*Walk_2-long/)
  }
  declare(undefined)
  const original = loadSite(root)
  assert.equal('variant' in original || 'variants' in original, false)
  assert.deepEqual(original.pages, first.pages)
  assert.throws(() => loadSite(root, { variant: 'default' }), /default/)
})

test('a published subset keeps its own language order, entry default and filtered pages', t => {
  const { root, declare, site } = fixture(t)
  site.localization = {
    default: 'en', locales: { en: { label: 'English' }, 'pt-BR': { label: 'Português' }, fr: { label: 'Français' } },
  }
  site.pages.home = ['banner@short']
  writeFileSync(join(root, 'locale.yaml'), stringify({
    en: { 'ui.languageMenu': 'Language' }, fr: { 'ui.languageMenu': 'Langue' }, 'pt-BR': { 'ui.languageMenu': 'Idioma' },
  }))
  declare({ default: { locales: ['fr', 'en'] }, short: { locales: ['FR', 'pt-br'] }, all: {} })
  const full = loadSitePlans(root)
  assert.deepEqual(Object.keys(full.plans), ['fr', 'en'])
  assert.equal(full.plan, full.plans.en)
  assert.deepEqual(full.plans.fr.pages.home.sections, [])
  const short = loadSitePlans(root, { variant: 'short' })
  assert.deepEqual(Object.keys(short.plans), ['fr', 'pt-BR'])
  assert.equal(short.plan, short.plans.fr)
  for (const plan of Object.values(short.plans)) {
    assert.equal(plan.localization.default, 'fr')
    assert.equal(plan.localization.locales['pt-BR'].label, 'Português')
    assert.deepEqual(Object.keys(plan.localization.locales), ['fr', 'pt-BR'])
    assert.equal(plan.pages.home.sections[0].selector, 'banner@short')
  }
  assert.deepEqual(Object.keys(loadSitePlans(root, { variant: 'all' }).plans), ['en', 'pt-BR', 'fr'])
})

test('only published UI is required while the full source catalog still validates and supplies fallback', t => {
  const { root, declare, site } = fixture(t)
  site.localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
  site.title = '{walk}'
  site.modules.notes = { template: 'std/modal', loading: { modules: 'lazy' } }
  site.pages.home.push('notes@other')
  const dictionary = {
    en: { walk: 'Walk', 'ui.retry': 'Retry', 'ui.close': 'Close' }, fr: {},
  }
  const write = () => writeFileSync(join(root, 'locale.yaml'), stringify(dictionary))
  write()
  declare({ default: { locales: ['fr'] }, other: { locales: ['en'] } })
  const warnings = []
  const { plan, plans } = loadSitePlans(root, { onWarning: value => warnings.push(value) })
  assert.deepEqual(Object.keys(plans), ['fr'])
  assert.deepEqual(plan.ui, {})
  assert.equal(plan.title, 'Walk')
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /Missing fr.*walk.*Showing en/)
  site.pages.home.pop()
  declare({ default: { locales: ['fr'] } })
  dictionary.fr.walk = 'Promenade'
  dictionary.en.walk = '{missing}'
  write()
  assert.throws(() => loadSite(root), /missing translation/)
})

test('invalid locale subsets fail even for an unselected variant', t => {
  const { root, declare, site } = fixture(t)
  site.lang = 'fr'
  declare({ default: { locales: ['FR'] } })
  assert.equal(loadSite(root).lang, 'fr')
  for (const [locales, suffix] of [[[], ''], [null, ''], ['fr', ''], [['fr', 'FR'], '.1'],
    [['fr', 'es'], '.1'], [['?'], '.0'], [[1], '.0']]) {
    declare({ default: {}, other: { locales } })
    assert.throws(() => loadSite(root), error => {
      assert.equal(error.diagnostic.field, 'variants.other.locales' + suffix)
      assert.equal(error.diagnostic.variant, 'other')
      return true
    })
  }
})

test('reject malformed or conflicting variant declarations at their original fields', t => {
  const { root, declare } = fixture(t)
  for (const [variants, field] of [
    [null, 'variants'], [[], 'variants'], [{}, 'variants.default'], [{ extra: {} }, 'variants.default'],
    [{ default: {}, DEFAULT: {} }, 'variants.DEFAULT'], [{ default: null }, 'variants.default'],
    [{ default: {}, extra: [] }, 'variants.extra'], [{ default: { tags: [] } }, 'variants.default.tags'],
    [{ default: {}, short: { replace: {} } }, 'variants.short.replace'],
    ...['1', 'a/b', 'two words', 'a@b', '_dev', 'a.b', 'été'].map(id => [{ default: {}, [id]: {} }, 'variants.' + id]),
  ]) {
    declare(variants)
    assert.throws(() => loadSite(root), error => {
      assert.equal(error.diagnostic.file, 'zstro.yaml')
      assert.equal(error.diagnostic.field, field)
      return true
    })
  }
})
