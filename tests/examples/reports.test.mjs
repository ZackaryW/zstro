import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

function report(name) {
  const outputs = ['inspect', 'check'].map(command =>
    spawnSync(process.execPath, ['dist/cli.js', command, 'examples/' + name, '--json'], { encoding: 'utf8' }))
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

test('Kitchen garden opens the nested guide and pairs all three tomato images', () => {
  const site = report('gallery')
  assert.equal(site.pages, undefined)
  assert.equal(site.modules.introduction.navigation.open, '/introduction/#plants')
  assert.equal(site.modules.plants.navigation.open, '/introduction/plants/#care')
  assert.equal(site.modules.plants.items.find(item => item.id === 'tomato').images.length, 3)
})

test('City walks shares a ranked route and a map across three languages', () => {
  const site = report('walks')
  assert.equal(site.pages, undefined)
  assert.deepEqual(site.languages, ['en', 'fr', 'pt-BR'])
  assert.equal(site.modules.welcome.navigation.open, '/welcome/#gallery')
  assert.equal(site.modules.gallery.navigation.open, '/welcome/gallery/#map')
  assert.deepEqual(site.modules.gallery.items.map(item => item.id), ['harbor', 'market', 'observatory', 'tram'])
})

test('Waterfront walks traces the featured stop, ordered tour and gallery to the same records', () => {
  const { pages, modules } = report('pages')
  assert.deepEqual(modules.stops.items.map(item => [item.id, item.order, item.images.length]),
    [['harbor', 10, 1], ['market', 30, 1]])
  assert.equal(modules.stops.navigation.section, '/guide/#stops')
  assert.equal(modules.contact.navigation.section, null)
  assert.deepEqual(Object.keys(pages).sort(), ['guide', 'home', 'tour'])
  assert.deepEqual(pages.home.sections.map(section => section.location),
    ['/#welcome', '/#stops.harbor', '/#contact'])
  assert.equal(pages.home.sections[1].selector, 'stops[harbor]')
  assert.equal(pages.tour.path, '/tour/')
  assert.deepEqual(pages.tour.sections.map(s => [s.index, s.selector, s.module, s.item, s.location]), [
    [0, 'stops[]', 'stops', 'harbor', '/tour/#stops.harbor'],
    [0, 'stops[]', 'stops', 'market', '/tour/#stops.market'],
    [1, 'contact', 'contact', null, '/tour/#contact'],
  ])
  assert.deepEqual(pages.guide.sections.map(section => section.location), ['/guide/#stops'])
})
