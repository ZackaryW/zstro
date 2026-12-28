import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { reportSite } from '../../dist/core/authoring.js'
import { loadSite } from '../../dist/core/index.js'
import { linkResolver } from '../../dist/std/site.js'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-variant-pages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(file, data) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), stringify(data))
  }
  const modules = { welcome: 'std/hero', stops: 'std/gallery', notes: 'std/modal', contact: 'std/contact' }
  const config = { version: 1, sources: ['src'], variants: { default: {}, short: {} }, modules }
  const declare = pages => put('zstro.yaml', { ...config, pages })
  function fails(field, file = 'zstro.yaml') {
    const check = reportSite(root, false)
    assert.deepEqual(reportSite(root, true), check)
    assert.equal(check.valid, false)
    assert.equal(check.pages, undefined)
    const [error] = check.errors
    assert.equal(error.code, 'invalid_site')
    assert.equal(error.file, file)
    assert.equal(error.field, field)
    return error
  }
  put('src/[stops]/harbor.yaml', { order: 10 })
  put('src/[stops]/market.yaml', { order: 30 })
  return { config, declare, fails, put, load: variant => loadSite(root, { variant }) }
}

test('Waterfront walks filters before expansion and keeps original positions and shared addresses', () => {
  const load = variant => loadSite('examples/pages', { variant })
  const full = load('default')
  const short = load('short')
  const entries = page => page.sections.map(s => [s.index, s.selector, s.anchor])
  assert.deepEqual(entries(full.pages.home), [
    [0, 'welcome', 'welcome'], [1, 'stops[harbor]@default', 'stops.harbor'], [3, 'contact@default', 'contact'],
  ])
  assert.deepEqual(entries(short.pages.home), [[0, 'welcome', 'welcome'], [2, 'stops[market]@short', 'stops.market']])
  assert.deepEqual(entries(full.pages.tour), [
    [0, 'stops[]@default', 'stops.harbor'], [0, 'stops[]@default', 'stops.market'], [2, 'contact', 'contact'],
  ])
  assert.deepEqual(entries(short.pages.tour), [[1, 'stops[harbor]@short', 'stops.harbor'], [2, 'contact', 'contact']])
  assert.deepEqual(short.pages.guide, full.pages.guide)
  assert.deepEqual(short.modules.stops.items.map(item => item.id), ['harbor', 'market'])
  assert.equal(full.modules.contact.navigation.section, '')
  assert.equal(short.modules.contact.navigation.section, '/tour/#contact')
  assert.throws(() => linkResolver(short, '/')('stops', 'market'), /home.*guide/)
  assert.equal(linkResolver(full, '/')('stops', 'market', 'tour'), '/tour/#stops.market')
  assert.deepEqual(load(), full)
})

test('a page can be empty after filtering or expansion without losing its document', t => {
  const { declare, load } = fixture(t)
  declare({ home: ['welcome@default'], tour: ['notes[]@short'] })
  const plan = load('short')
  assert.deepEqual(plan.documents.map(doc => [doc.path, doc.sections]), [['/', []], ['/tour/', []]])
  assert.deepEqual(plan.pages.home.sections, [])
  assert.deepEqual(plan.pages.tour.sections, [])
  assert.equal(plan.modules.welcome.navigation.section, '')
})

test('every selector must be valid, including inactive records and suffixes', t => {
  const { config, declare, fails } = fixture(t)
  const invalid = selector => {
    declare({ home: ['contact@default', 'welcome@default', selector] })
    const error = fails('pages.home.2')
    assert.ok(error.message.includes(selector))
    return error
  }
  for (const selector of ['@', 'stops@', 'stops@Short', 'stops@unknown', 'stops@short[]',
    'stops[]@short@default', 'stops[harbor]@!short', 'contact@short,default', 'contact @short']) invalid(selector)
  const error = invalid('stops[harbr]@short')
  assert.equal(error.variant, 'short')
  assert.equal(error.item, 'harbr')
  assert.equal(invalid('missing@short').module, 'missing')
  delete config.variants
  declare({ home: ['stops[]@default'] })
  assert.match(fails('pages.home.0').message, /stops\[\]@default/)
})

test('only simultaneously published anchors collide, including indexed bodies', t => {
  const { declare, fails, load } = fixture(t)
  const home = ['stops[]@default', 'stops[harbor]@short']
  declare({ home })
  for (const variant of ['short', 'default']) {
    assert.equal(load(variant).pages.home.sections[0].location, '/#stops.harbor')
  }
  declare({ home: [...home, 'stops@short'] })
  const error = fails('pages.home.2')
  assert.equal(error.variant, 'short')
  assert.match(error.message, /#stops\.harbor.*pages\.home\.1.*pages\.home\.2/)
})

test('a missing page-qualified target cannot fall back to another page or build', t => {
  const { declare, fails, put, load } = fixture(t)
  const source = 'src/welcome/data.yaml'
  const tour = ['stops[]@default', 'stops[harbor]@short']
  put(source, { href: { page: 'tour', module: 'stops', item: 'market' } })
  declare({ home: ['welcome@default'], tour, guide: ['stops'] })
  assert.equal(linkResolver(load('short'), '/')('stops', 'market'), '/guide/#stops.market')
  declare({ home: ['welcome'], tour, guide: ['stops'] })
  const error = fails('href.item', source)
  assert.equal(error.variant, 'short')
  assert.match(error.message, /market.*tour.*guide/)
  assert.throws(() => load('default'), /market.*tour/)
})

test('selected records use their own actions and module navigation, whole modules include all records', t => {
  const { config, declare, fails, put, load } = fixture(t)
  const source = 'src/[stops]/market.yaml'
  put(source, { href: { module: 'contact' } })
  put('src/stops/data.yaml', { href: { module: 'welcome' } })
  const home = ['stops@default', 'welcome@default', 'contact@default', 'stops[harbor]@short']
  declare({ home })
  assert.equal(load('short').modules.stops.items.length, 2)
  declare({ home, guide: ['stops[]@short'] })
  assert.equal(fails('href.module', source).variant, 'short')
  declare({ home, guide: ['stops@short', 'welcome@short'] })
  assert.equal(fails('href.module', source).variant, 'short')
  config.modules.stops = { template: 'std/gallery', links: ['contact'] }
  declare({ home })
  assert.equal(fails('modules.stops.links.0').variant, 'short')
  declare({ home: home.slice(0, 3) })
  assert.equal(load('short').pages.home.sections.length, 0)
})

test('unpublished actions still require real modules, records and pages and well-formed fields', t => {
  const { config, declare, put, fails, load } = fixture(t)
  declare({ home: ['welcome'] })
  const source = 'src/[stops]/market.yaml'
  for (const [href, field] of [
    [{ module: 'missing' }, 'module'],
    [{ module: 'stops', item: 'unknown' }, 'item'],
    [{ module: 'contact', page: 'constructor' }, 'page'],
    [{ module: 'stops', item: 1 }, 'item'],
    [{ module: 'contact', variant: 'short' }, 'variant'],
  ]) {
    put(source, { href })
    fails('href.' + field, source)
  }
  put('src/notes_2/data.yaml', { title: 'Story' })
  put(source, { href: { module: 'notes', item: '2' } })
  assert.ok(load())
  delete config.variants
  declare({ home: ['welcome'] })
  fails('href.item', source)
})
