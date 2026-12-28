import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { reportSite } from '../../dist/core/authoring.js'
import { loadSite } from '../../dist/core/index.js'
import { linkResolver } from '../../dist/std/site.js'

function site(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-pages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(file, data) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), typeof data === 'string' ? data : stringify(data))
  }
  const modules = { contact: 'std/contact', stops: 'std/gallery', notes: 'std/modal', welcome: 'std/hero' }
  function declare(pages, overrides = {}) {
    put('zstro.yaml', { version: 1, sources: ['src', 'more'], modules: { ...modules, ...overrides }, pages })
  }
  function fails(field) {
    const check = reportSite(root, false)
    assert.deepEqual(reportSite(root, true), check)
    assert.equal(check.valid, false)
    assert.equal(check.modules, undefined)
    const [error] = check.errors
    assert.equal(error.code, 'invalid_site')
    assert.equal(error.field, field)
    return error
  }
  put('src/[stops]/harbor.yaml', { order: 10 })
  put('more/[stops]/market.yaml', { order: 30 })
  return { declare, put, fails, load: () => loadSite(root), inspect: () => reportSite(root, true) }
}

test('page membership replaces implicit roots only when pages is present', t => {
  const { declare, load, fails } = site(t)
  declare(undefined, { stops: { template: 'std/gallery', parent: 'welcome' } })
  const tree = load()
  assert.equal(tree.pages, undefined)
  assert.deepEqual(tree.roots, ['contact', 'notes', 'welcome'])
  assert.equal(tree.modules.stops.navigation.section, '/welcome/#stops')

  for (const [pages, field] of [
    [null, 'pages'], [[], 'pages'], [{ tour: [] }, 'pages.home'], [{ home: 'welcome' }, 'pages.home'],
    [{ home: [], '../escape': [] }, 'pages'], [{ home: [], Tour: [], tour: [] }, 'pages.tour'],
  ]) {
    declare(pages)
    fails(field)
  }
  for (const key of ['parent', 'entry']) {
    declare({ home: ['welcome'] }, { stops: { template: 'std/gallery', [key]: null } })
    fails('modules.stops.' + key)
  }
})

test('reject nested layouts and malformed or unknown references at the exact list position', t => {
  const { declare, fails } = site(t)
  for (const entry of [['contact'], { columns: [] }, 1, null, 'constructor', 'missing[]', '',
    'stops[', 'stops[harbor][market]', 'stops[ ]', 'stops[Harbor]', 'stops[harbr]']) {
    declare({ home: [], tour: ['welcome', 'contact', entry] })
    const error = fails('pages.tour.2')
    assert.equal(error.file, 'zstro.yaml')
    if (entry === 'stops[harbr]') {
      assert.equal(error.module, 'stops')
      assert.equal(error.item, 'harbr')
    }
  }
})

test('selections use exact IDs, merged ordering and stable addresses before and after edits', t => {
  const { put, declare, inspect, load } = site(t)
  put('more/stops_001/data.yaml', { title: 'One' })
  put('src/[stops]/港 2.svg', '<svg/>')
  put('src/[stops]/port.3.yaml', { title: 'Third' })
  put('src/mod_stops/card.astro', '---\nthrow Error("inspection must never render")\n---')
  declare({
    home: ['stops[港 2]', 'welcome', 'stops[1]', 'stops[port.3]'],
    tour: ['contact', 'stops[]'], guide: ['stops'], empty: ['notes[]'],
  }, { stops: 'local' })
  const before = load()
  assert.deepEqual(before.roots, [])
  assert.deepEqual(before.documents.map(doc => doc.path), ['/', '/tour/', '/guide/', '/empty/'])
  assert.deepEqual(before.documents[0].sections, ['stops.港~2', 'welcome', 'stops.1', 'stops.port.3'])
  assert.deepEqual(before.pages.empty.sections, [])
  assert.equal(before.pages.home.sections[0].location, '/#stops.%E6%B8%AF~2')
  assert.equal(before.modules.stops.items.at(-1).images.length, 1)
  const list = () => inspect().pages.tour.sections.map(s => s.item)
  assert.deepEqual(list(), [null, 'harbor', 'market', '1', 'port.3', '港 2'])
  put('src/[stops]/bridge.yaml', { order: 20 })
  put('more/[stops]/market.yaml', { order: 5 })
  assert.deepEqual(list(), [null, 'market', 'harbor', 'bridge', '1', 'port.3', '港 2'])
  assert.deepEqual(load().pages.home, before.pages.home)
  assert.equal(inspect().modules.notes.navigation.section, null)
  assert.equal(inspect().modules.stops.navigation.section, '/guide/#stops')
})

test('anchor collisions include indexed bodies and both originating selectors', t => {
  const { declare, fails } = site(t)
  for (const [first, second, anchor] of [
    ['contact', 'contact', 'contact'], ['stops[harbor]', 'stops[]', 'stops.harbor'],
    ['stops', 'stops[market]', 'stops.market'], ['stops[]', 'stops', 'stops.harbor'],
  ]) {
    declare({ home: [first, second] })
    const { message } = fails('pages.home.1')
    assert.ok(message.includes('#' + anchor))
    assert.match(message, /pages\.home\.0.*pages\.home\.1/)
  }
})

test('an empty or unlisted collection adds no automatic retry or close controls', t => {
  const { put, load, inspect } = site(t)
  const modules = { notes: { template: 'std/modal', loading: { modules: 'lazy' } }, welcome: 'std/hero', stops: 'std/gallery' }
  const config = {
    version: 1, sources: ['src'], modules, pages: { home: ['welcome', 'notes[]'] },
    localization: { default: 'en', locales: { en: { label: 'English' } } },
  }
  put('locale.yaml', { en: {} })
  put('zstro.yaml', config)
  assert.deepEqual(load().ui, {})
  put('src/[notes]/one.yaml', { title: 'Morning' })
  assert.equal(inspect().valid, false)
  put('locale.yaml', { en: { 'ui.retry': 'Retry', 'ui.close': 'Close' } })
  assert.deepEqual(load().ui, { retry: 'Retry', close: 'Close' })
  put('zstro.yaml', { ...config, pages: { home: ['welcome'] } })
  put('locale.yaml', { en: {} })
  assert.deepEqual(load().ui, {})
})

test('link by page to a unique published body, record section or modal trigger', t => {
  const { put, declare, load, fails } = site(t)
  const pages = { home: ['stops[harbor]', 'contact', 'welcome', 'notes'], tour: ['stops[]', 'contact', 'notes[2]'], guide: ['stops'] }
  put('src/notes_2/data.yaml', { title: 'Wind' })
  declare(pages, { welcome: { template: 'std/hero', links: ['contact'] } })
  assert.match(fails('modules.welcome.links.0').message, /home.*tour/)
  declare(pages, { welcome: { template: 'std/hero', links: ['stops'] } })
  const href = linkResolver(load(), '/base/fr/')
  assert.equal(href('stops'), '/base/fr/guide/#stops')
  assert.equal(href('stops', 'harbor', 'tour'), '/base/fr/tour/#stops.harbor')
  assert.equal(href('stops', 'harbor', 'guide'), '/base/fr/guide/#stops.harbor')
  assert.equal(href('contact', undefined, 'home'), '/base/fr/#contact')
  assert.equal(href('notes', '2'), '/base/fr/tour/#notes.2')
  assert.throws(() => href('notes', '2', 'home'), /Missing/)
  assert.throws(() => href('stops', 'harbor'), /home.*tour.*guide/)
  assert.throws(() => href('stops', 'market', 'home'), /Missing/)
  assert.throws(() => href('stops', 'market', 'constructor'), /Unknown page/)
  const source = 'src/welcome/data.yaml'
  for (const [target, field] of [
    [{ module: 'contact' }, 'module'], [{ module: 'stops', item: 'market', page: 'home' }, 'item'],
    [{ module: 'contact', page: 2 }, 'page'], [{ module: 'contact', page: 'absent' }, 'page'],
  ]) {
    put(source, { href: target })
    assert.equal(fails('href.' + field).file, source)
  }
  put(source, { href: { module: 'notes', item: '2', page: 'tour' } })
  assert.ok(load().pages.tour)
  declare(undefined)
  fails('href.page')
})
