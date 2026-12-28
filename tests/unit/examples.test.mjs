import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSite, loadSitePlans } from '../../dist/core/index.js'

test('the plant guide combines seasonal crops, nested care and three replaceable views', () => {
  const { modules, sources } = loadSite('examples/gallery')
  assert.equal(sources.length, 2)
  assert.equal(modules.care.parent, 'plants')
  assert.deepEqual(modules.notes.items.slice(1).map(note => note.data.href), [
    { module: 'plants' }, { module: 'care' },
  ])
  assert.deepEqual(modules.care.data.href, { module: 'notes' })
  assert.deepEqual(Object.keys(modules.plants.overrides).sort(), ['body', 'card', 'index'])
  assert.deepEqual(modules.plants.items.map(item => item.id),
    ['basil', 'chives', 'lettuce', 'peas', 'radish', 'tomato'])
  const tomato = modules.plants.items.find(item => item.id === 'tomato')
  assert.equal(tomato.images.length, 3)
  assert.ok(tomato.images.every(file => file.startsWith(sources[1])))
  assert.deepEqual(modules.notes.items.map(item => item.id), ['1', '2', '3'])
})

test('every language of City walks has a full itinerary, directions and translated tips', () => {
  const warnings = []
  const { plans } = loadSitePlans('examples/walks', { onWarning: text => warnings.push(text) })
  assert.deepEqual(Object.keys(plans), ['en', 'fr', 'pt-BR'])
  assert.deepEqual(warnings, [])
  for (const { modules } of Object.values(plans)) {
    assert.deepEqual(modules.welcome.children, ['overview', 'gallery', 'directions'])
    assert.equal(modules.gallery.template, 'std/carousel')
    assert.deepEqual(modules.gallery.items.map(item => item.id), ['harbor', 'market', 'observatory', 'tram'])
    assert.deepEqual(modules.gallery.items.map(item => item.data.order), [10, 20, 30, 40])
    for (const item of modules.gallery.items) {
      assert.ok(item.images.length && item.data.alt && item.data.body)
    }
    assert.equal(modules.map.parent, 'gallery')
    assert.equal(modules.map.template, 'local')
    assert.equal(modules.tips.items.length, 3)
  }
  for (const id of ['overview', 'directions']) {
    const titles = Object.values(plans).map(plan => plan.modules[id].data.title)
    assert.ok(titles.every(title => typeof title === 'string' && title.trim()))
  }
  assert.equal(plans.fr.modules.gallery.items[0].data.title, 'Le port')
})
