import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

function report(name, variant) {
  const args = variant ? ['--variant', variant] : []
  const outputs = ['inspect', 'check'].map(command =>
    spawnSync(process.execPath, ['dist/cli.js', command, 'examples/' + name, '--json', ...args], { encoding: 'utf8' }))
  const [inspection, check] = outputs.map(output => {
    assert.equal(output.status, 0, output.stderr || output.stdout)
    const result = JSON.parse(output.stdout)
    assert.equal(result.valid, true)
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.warnings, [])
    return result
  })
  assert.equal(check.modules, undefined)
  return inspection
}

test('the project homepage is built from one ordered declaration', () => {
  const home = report('homepage')
  assert.deepEqual(home.pages.home.sections.map(section => section.anchor),
    ['overview', 'examples', 'variants', 'get-started'])
  assert.deepEqual(home.pages.docs.sections.map(section => section.anchor), [
    'introduction', 'installation', 'snippets.pages', 'snippets.templates', 'snippets.code',
    'snippets.collections',
    'snippets.links', 'snippets.locales', 'snippets.variants', 'snippets.pocket',
  ])
  assert.equal(home.modules.installation.template, 'std/code')
  assert.equal(home.modules.snippets.template, 'std/code')
  assert.equal(home.modules.overview.template, 'std/hero')
  assert.deepEqual(home.modules.overview.sources, ['src/overview'])
})

test('Kitchen garden opens the nested guide and pairs all three tomato images', () => {
  const site = report('gallery')
  assert.equal('variant' in site || 'variants' in site, false)
  assert.equal(site.pages, undefined)
  assert.equal(site.modules.introduction.navigation.open, '/introduction/#plants')
  assert.equal(site.modules.plants.navigation.open, '/introduction/plants/#care')
  assert.equal(site.modules.plants.items.find(item => item.id === 'tomato').images.length, 3)
})

test('City walks shares a ranked route and a map across three languages', () => {
  const site = report('walks')
  assert.equal(site.pages, undefined)
  assert.deepEqual(site.languages, ['en', 'fr', 'pt-BR'])
  assert.equal(site.defaultLanguage, 'en')
  assert.equal(site.variant, 'default')
  assert.deepEqual(site.variants, ['default', 'pocket'])
  const pocket = report('walks', 'pocket')
  assert.deepEqual(pocket.languages, ['fr'])
  assert.equal(pocket.defaultLanguage, 'fr')
  assert.deepEqual(pocket.modules, site.modules)
  assert.equal(site.modules.welcome.navigation.open, '/welcome/#gallery')
  assert.equal(site.modules.gallery.navigation.open, '/welcome/gallery/#map')
  assert.deepEqual(site.modules.gallery.items.map(item => item.id), ['harbor', 'market', 'observatory', 'tram'])
})

test('Waterfront walks traces the featured stop, ordered tour and gallery to the same records', () => {
  const site = report('pages')
  assert.deepEqual(site, report('pages', 'default'))
  assert.equal(site.variant, 'default')
  assert.deepEqual(site.variants, ['default', 'short'])
  const { pages, modules } = site
  assert.deepEqual(modules.stops.items.map(item => [item.id, item.order, item.images.length]),
    [['harbor', 10, 1], ['market', 30, 1]])
  assert.equal(modules.stops.navigation.section, '/guide/#stops')
  assert.equal(modules.contact.navigation.section, null)
  assert.deepEqual(Object.keys(pages).sort(), ['guide', 'home', 'tour'])
  assert.deepEqual(pages.home.sections.map(section => section.location),
    ['/#welcome', '/#stops.harbor', '/#contact'])
  assert.equal(pages.home.sections[1].selector, 'stops[harbor]@default')
  assert.equal(pages.tour.path, '/tour/')
  assert.deepEqual(pages.tour.sections.map(s => [s.index, s.selector, s.module, s.item, s.location]), [
    [0, 'stops[]@default', 'stops', 'harbor', '/tour/#stops.harbor'],
    [0, 'stops[]@default', 'stops', 'market', '/tour/#stops.market'],
    [2, 'contact', 'contact', null, '/tour/#contact'],
  ])
  assert.deepEqual(pages.guide.sections.map(section => section.location), ['/guide/#stops'])

  const short = report('pages', 'short')
  assert.equal(short.variant, 'short')
  assert.deepEqual(short.modules.stops.items, modules.stops.items)
  assert.equal(short.modules.contact.navigation.section, '/tour/#contact')
  assert.deepEqual(short.pages.home.sections.map(s => [s.index, s.location]), [[0, '/#welcome'], [2, '/#stops.market']])
  assert.deepEqual(short.pages.tour.sections.map(s => [s.index, s.selector, s.location]), [
    [1, 'stops[harbor]@short', '/tour/#stops.harbor'], [2, 'contact', '/tour/#contact'],
  ])
  assert.deepEqual(short.pages.guide, pages.guide)
})
