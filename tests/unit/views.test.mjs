import assert from 'node:assert/strict'
import test from 'node:test'
import { slug, viewProps } from '../../dist/std/site.js'

test('nested routes start at the first child and retain all subsequent ancestors', () => {
  const modules = {
    intro: { id: 'intro', parent: null },
    plants: { id: 'plants', parent: 'intro' },
    herbs: { id: 'herbs', parent: 'plants' },
  }
  assert.equal(slug({ modules }, modules.intro), '')
  assert.equal(slug({ modules }, modules.plants), 'plants')
  assert.equal(slug({ modules }, modules.herbs), 'plants/herbs')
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
