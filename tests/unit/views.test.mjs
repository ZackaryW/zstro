import assert from 'node:assert/strict'
import test from 'node:test'
import { linkResolver, viewProps } from '../../dist/std/site.js'

test('custom views link to sections and indexed bodies with the same active base', () => {
  const gallery = { id: 'gallery', template: 'std/gallery', navigation: { section: '/welcome/#gallery' },
    items: [{ id: '港 2' }] }
  const hrefFor = linkResolver({ modules: { gallery } }, '/tour/fr/')
  assert.equal(hrefFor('gallery'), '/tour/fr/welcome/#gallery')
  assert.equal(hrefFor('gallery', '港 2'), '/tour/fr/welcome/#gallery.' + encodeURIComponent('港~2'))
  assert.throws(() => hrefFor('constructor'), /constructor/)
  assert.throws(() => hrefFor('gallery', 'unknown'), /gallery.*unknown/)
  gallery.template = 'std/modal'
  assert.throws(() => hrefFor('gallery', '港 2'), /gallery.*港 2/)
})

test('item props share a stable anchor with the body in a mixed-language gallery', () => {
  const mod = { id: 'spring-guide', template: 'std/gallery' }
  const item = { id: '青菜 2.1', data: { title: 'Greens' }, images: ['/greens.svg'] }
  const entry = viewProps(mod, item)
  assert.equal(entry.id, 'spring-guide.青菜~2.1')
  assert.equal(decodeURIComponent(entry.href), '#' + entry.id)
  assert.deepEqual(entry.data, item.data)
  assert.deepEqual(entry.images, item.images)
  assert.equal(viewProps({ ...mod, template: 'std/modal' }, item).href, undefined)
})

test('automatic views share the selected plan without reordering or copying records', async () => {
  const { collectionResolver } = await import('../../dist/std/site.js')
  const items = [{ id: 'z', data: { title: 'Dernier' }, images: ['/demo/z.jpg'], warnings: {} }, { id: 'a' }]
  const modules = { gallery: { items }, empty: { items: [] } }
  const itemsFor = collectionResolver({ modules })
  const view = viewProps({ id: 'map' }, undefined, undefined, itemsFor)
  assert.equal(view.itemsFor('gallery'), items)
  assert.equal(view.itemsFor('empty'), modules.empty.items)
  for (const id of ['missing', 'constructor', '__proto__']) {
    assert.throws(() => view.itemsFor(id), new RegExp(id))
  }
})
