import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { loadSite, loadSitePlans } from '../../dist/core/index.js'

function site(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-locales-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(name, data) {
    const path = join(root, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, typeof data === 'string' ? data : stringify(data))
  }
  const config = {
    version: 1, sources: ['src', 'extra'], modules: { walks: 'std/gallery', intro: 'std/hero' },
    localization: {
      default: 'PT-br',
      locales: { en: { label: 'English' }, 'pt-br': { label: 'Português', shortLabel: 'PT' } },
    },
  }
  put('locale.yaml', { en: { 'ui.languageMenu': 'Choose' }, 'pt-BR': { 'ui.languageMenu': 'Escolher' } })
  put('src/[walks]/harbor.yaml', { title: 'Harbor' })
  put('extra/walks_2/data.yaml', { title: 'Hill' })
  function load() {
    put('zstro.yaml', config)
    return loadSite(root)
  }
  return { root, config, put, load }
}

test('normalize tags, keep declaration order and reserve only the dictionary in collections', t => {
  const { load, put, config } = site(t)
  config.lang = 'pt-BR'
  put('src/intro/locale.yaml', { en: { heading: 'Hello' } })
  put('extra/[walks]/locale.yaml', { 'pt-br': { heading: 'Olá' } })
  const plan = load()
  assert.equal(plan.lang, 'pt-BR')
  assert.deepEqual(plan.localization, {
    default: 'pt-BR',
    locales: { en: { label: 'English', shortLabel: 'English' }, 'pt-BR': { label: 'Português', shortLabel: 'PT' } },
  })
  assert.deepEqual(plan.modules.walks.items.map(item => item.id), ['2', 'harbor'])
})

test('reject invalid declarations before reading dictionaries', t => {
  const { config, load } = site(t)
  for (const [update, reason] of [
    [c => c.default = 'fr', /default.*fr/i],
    [c => c.locales = {}, /locales/i],
    [c => c.locales['pt-BR'] = { label: 'Duplicate' }, /duplicate/i],
    [c => c.locales.pt_br = { label: 'Invalid' }, /pt_br/],
    [c => c.locales.en.label = ' ', /label/i],
    [c => c.locales.en.shortLabel = 3, /shortLabel/],
    [c => c.locales.en.extra = true, /extra/],
  ]) {
    const original = config.localization
    config.localization = structuredClone(original)
    update(config.localization)
    assert.throws(load, reason)
    config.localization = original
  }
  config.lang = 'en'
  assert.throws(load, /lang.*en.*default.*pt-BR/i)
})

test('require a regular shared file and flat dictionaries for declared languages', t => {
  const { root, put, load } = site(t)
  for (const bad of [{ fr: {} }, { en: { word: 5 } }, { en: [] }, { en: { 'a b': 'x' } },
    { en: { a: { b: 'x' } } }, { 'pt-br': {}, 'pt-BR': {} }]) {
    put('locale.yaml', bad)
    assert.throws(load, /locale\.yaml/)
  }
  const file = join(root, 'locale.yaml')
  rmSync(file)
  assert.throws(load, /locale\.yaml/)
  symlinkSync(join(root, 'zstro.yaml'), file)
  assert.throws(load, /regular file/)
})

test('ordinary and bracketed directories share one dictionary, including across sources', t => {
  const { load, put } = site(t)
  put('src/walks/locale.yaml', { en: {} })
  assert.equal(load().modules.walks.items.length, 2)
  put('extra/[walks]/locale.yaml', { en: {} })
  assert.throws(load, /walks.*duplicate.*locale/i)
})

test('reject per-number, malformed and linked module dictionaries', t => {
  const { load, put, root } = site(t)
  put('extra/walks_2/locale.yaml', { en: {} })
  assert.throws(load, /walks_2.*locale/)
  rmSync(join(root, 'extra/walks_2/locale.yaml'))
  put('src/[walks]/locale.yaml', { en: { key: false } })
  assert.throws(load, /locale\.yaml.*key/)
  const file = join(root, 'src/[walks]/locale.yaml')
  rmSync(file)
  symlinkSync(join(root, 'locale.yaml'), file)
  assert.throws(load, /symlink/)
})

test('without opt-in, preserve lang, braces and a collection item named locale', t => {
  const { config, put, load } = site(t)
  delete config.localization
  config.lang = 'fr'
  put('locale.yaml', 'ignored')
  put('src/[walks]/locale.yaml', { title: '{literal}' })
  const plan = load()
  assert.equal(plan.lang, 'fr')
  assert.equal('localization' in plan, false)
  assert.deepEqual(plan.modules.walks.items.at(-1), { id: 'locale', data: { title: '{literal}' }, images: [] })
})

test('action IDs stay literal while labels and string URLs use the active language', t => {
  const { root, put, config } = site(t)
  put('zstro.yaml', config)
  put('src/intro/locale.yaml', {
    en: { action: 'View', stop: 'harbor' },
    'pt-BR': { action: 'Ver', stop: '2' },
  })
  const href = { module: 'walks', item: '2' }
  put('src/intro/data.yaml', { label: '{action}', href })
  const { plans } = loadSitePlans(root)
  assert.deepEqual(plans.en.modules.intro.data, { label: 'View', href })
  assert.deepEqual(plans['pt-BR'].modules.intro.data, { label: 'Ver', href })

  put('src/intro/data.yaml', { href: './{stop}/' })
  assert.equal(loadSitePlans(root).plans.en.modules.intro.data.href, './harbor/')
  put('src/intro/data.yaml', { href: { module: 'walks', item: '{stop}' } })
  assert.throws(() => loadSitePlans(root), error =>
    error.diagnostic.code === 'invalid_site' && error.diagnostic.field === 'href.item')
})

test('sorting uses the same rank in every locale before resolving titles', t => {
  const { load, put, root } = site(t)
  put('src/[walks]/harbor.yaml', { order: -10, title: '{pier}' })
  put('src/[walks]/locale.yaml', { en: { pier: 'Harbor' }, 'pt-BR': { pier: 'Porto' } })
  load()
  const { plans } = loadSitePlans(root)
  for (const [language, title] of [['en', 'Harbor'], ['pt-BR', 'Porto']]) {
    const items = plans[language].modules.walks.items
    assert.deepEqual(items.map(item => item.id), ['harbor', '2'])
    assert.equal(items[0].data.title, title)
  }
  put('src/[walks]/harbor.yaml', { order: '{pier}' })
  assert.throws(load, /order.*safe integer/)
})
