import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { loadSite } from '../../dist/core/index.js'

function site(t, modules = 'gallery: std/gallery', files = {}, sources = '[src]') {
  const root = mkdtempSync(join(tmpdir(), 'zstro-core-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const path = name => join(root, name)
  function put(name, text = '') {
    mkdirSync(dirname(path(name)), { recursive: true })
    writeFileSync(path(name), text)
  }
  mkdirSync(path('src'))
  put('zstro.yaml', `version: 1
title: Demo
lang: fr
sources: ${sources}
modules:
  ${modules}
`)
  for (const [name, text] of Object.entries(files)) put(name, text)
  return { path, put, load: () => loadSite(root) }
}

test('parents may be declared later and each level preserves declaration order', t => {
  const { load, path } = site(t, `products: { template: std/gallery, parent: showcase }
  welcome: std/hero
  showcase: { template: std/article, parent: null }
  notes: { template: std/modal, parent: products }
  story: { template: local, parent: showcase }
  contact: std/contact`, {
    'src/welcome/data.yaml': 'title: Bienvenue',
    'src/welcome/header.webp': '',
    'views/mod_story/card.astro': '<article />',
    'views/styling_global/base.css': '',
    'views/styling_story/theme.css': '',
  }, '[src, views]')
  const plan = load()
  assert.equal(plan.title, 'Demo')
  assert.equal(plan.lang, 'fr')
  assert.deepEqual(plan.sources, [path('src'), path('views')])
  assert.deepEqual(plan.roots, ['welcome', 'showcase', 'contact'])
  assert.deepEqual(plan.modules.showcase.children, ['products', 'story'])
  assert.deepEqual(plan.modules.products.children, ['notes'])
  assert.equal(plan.modules.welcome.parent, null)
  assert.equal(plan.modules.welcome.data.title, 'Bienvenue')
  assert.deepEqual(plan.modules.welcome.images, [path('src/welcome/header.webp')])
  assert.deepEqual(plan.modules.story.overrides, { card: path('views/mod_story/card.astro') })
  assert.deepEqual(plan.styles, [path('views/styling_global/base.css')])
  assert.deepEqual(plan.modules.story.styles, [path('views/styling_story/theme.css')])
})

test('collection entries own their same-stem media and keep IDs as the catalog grows', t => {
  const { load, path, put } = site(t, 'gallery: std/gallery', {
    'src/[gallery]/data.yaml': 'title: Plants',
    'src/[gallery]/lettuce.yaml': 'title: Lettuce',
    'src/[gallery]/lettuce.jpg': '',
    'src/[gallery]/lettuce/b.png': '',
    'src/[gallery]/lettuce/a.png': '',
    'src/[gallery]/mint.webp': '',
    'src/[gallery]/pear.yaml': 'title: Pear',
    'src/mod_gallery/body.astro': '',
    'src/gallery_mobile/data.yaml': 'this: [invalid',
  })
  const { gallery } = load().modules
  assert.equal(gallery.data.title, 'Plants')
  assert.deepEqual(gallery.items, [
    { id: 'lettuce', data: { title: 'Lettuce' }, images: [
      path('src/[gallery]/lettuce.jpg'),
      path('src/[gallery]/lettuce/a.png'),
      path('src/[gallery]/lettuce/b.png'),
    ] },
    { id: 'mint', data: {}, images: [path('src/[gallery]/mint.webp')] },
    { id: 'pear', data: { title: 'Pear' }, images: [] },
  ])
  assert.deepEqual(gallery.overrides, { body: path('src/mod_gallery/body.astro') })
  assert.equal(gallery.mobile, true)
  assert.deepEqual(load().roots, ['gallery'])
  put('src/[gallery]/apple.jpg')
  assert.deepEqual(load().modules.gallery.items.slice(1), gallery.items)
})

test('numbered extensions are items in numeric order, independent of the template', t => {
  const { load, path } = site(t, 'plants: std/article', {
    'src/plants_10/data.yaml': 'title: Ten',
    'src/plants_2/cover.jpeg': '',
    'src/plants/data.yaml': 'title: Catalog',
  })
  const plan = load()
  assert.deepEqual(plan.roots, ['plants'])
  assert.equal(plan.modules.plants.data.title, 'Catalog')
  assert.deepEqual(plan.modules.plants.items, [
    { id: '2', data: {}, images: [path('src/plants_2/cover.jpeg')] },
    { id: '10', data: { title: 'Ten' }, images: [] },
  ])
})

test('invalid declarations fail with context', t => {
  for (const [modules, message] of [
    ['a: { template: std/modal, parent: missing }', /missing/],
    ['a: { template: std/modal, parent: b }\n  b: { template: std/hero, parent: a }', /cycle.*a.*b/i],
    ['a: std/hero\n  a: std/article', /zstro.yaml.*unique/is],
    ['a: ../outside.astro', /template.*outside/i],
    ['a: local', /mod_a.*card.astro/],
    ['a_mobile: std/article', /a_mobile/],
    ['a_3: std/article', /a_3/],
    ['a: { template: std/carousel, parnt: a }', /parnt/],
  ]) assert.throws(site(t, modules).load, message)
})

test('conflicting data, item identities and overrides cannot silently win', t => {
  for (const [files, message] of [
    [{ 'src/gallery/data.yaml': 'bad: [yaml' }, /gallery.*data.yaml/],
    [{ 'src/gallery/data.yaml': '- list' }, /gallery.*data.yaml/],
    [{ 'src/gallery/data.yaml': 'a: 1', 'src/[gallery]/data.yaml': 'b: 2' }, /gallery.*data/],
    [{ 'src/gallery_1/data.yaml': '', 'src/gallery_01/data.yaml': '' }, /gallery.*1/],
    [{ 'src/gallery_1/a.jpg': '', 'src/[gallery]/1.jpg': '' }, /gallery.*1/],
    [{ 'src/mod_gallery/card.astro': '', 'other/mod_gallery/card.astro': '' }, /gallery.*card/],
    [{ 'src/[missing]/photo.jpg': '' }, /missing/],
  ]) {
    assert.throws(site(t, 'gallery: std/gallery', { 'other/.keep': '', ...files }, '[src, other]').load, message)
  }
})

test('sources and discovered content cannot escape the site or alias another input', t => {
  for (const sources of ['[../]', '[/]', '[src, ./src]']) {
    assert.throws(site(t, 'gallery: std/gallery', {}, sources).load, /source/i)
  }
  const { load, path } = site(t, 'gallery: std/gallery', { 'src/[gallery]/cover.jpg': '' })
  symlinkSync(path('zstro.yaml'), path('src/[gallery]/secret.yaml'))
  assert.throws(load, /secret.yaml/)
})

test('source traversal and links through intermediate components fail before discovery', t => {
  const indirect = site(t, 'gallery: std/gallery', { 'real/src/gallery/data.yaml': 'a: 1' }, '[link/src]')
  symlinkSync(indirect.path('real'), indirect.path('link'), 'dir')
  assert.throws(indirect.load, /source.*link/)
  assert.throws(site(t, 'gallery: std/gallery', {}, '[src/../src]').load, /source/)
})

test('unrelated Astro folders stay separate from reserved template and mobile conventions', t => {
  const { load, put } = site(t, 'gallery: std/gallery', { 'src/pages/index.astro': '' })
  assert.deepEqual(load().modules.gallery.overrides, {})
  put('src/mod_gallery_mobile/data.yaml', 'title: Unexpected')
  assert.throws(load, /mod_gallery_mobile/)
})

test('each parent opens a document and every section has one address', t => {
  const { load } = site(t, `welcome: std/hero
  guide: { template: std/article, entry: stops, links: [overview, stops, tips] }
  overview: { template: std/article, parent: guide }
  stops: { template: std/gallery, parent: guide, links: [contact] }
  tips: { template: std/modal, parent: guide }
  map: { template: std/article, parent: stops }
  contact: { template: std/contact, links: [stops] }`)
  const { modules, documents } = load()
  assert.deepEqual(documents, [
    { path: '/', parent: null, sections: ['welcome', 'guide', 'contact'] },
    { path: '/guide/', parent: 'guide', sections: ['overview', 'stops', 'tips'] },
    { path: '/guide/stops/', parent: 'stops', sections: ['map'] },
  ])
  assert.deepEqual(modules.guide.navigation, {
    section: '/#guide', open: '/guide/#stops', entry: 'stops', links: ['overview', 'stops', 'tips'],
  })
  assert.deepEqual(modules.stops.navigation, {
    section: '/guide/#stops', open: '/guide/stops/', entry: null, links: ['contact'],
  })
  assert.deepEqual(modules.map.navigation, {
    section: '/guide/stops/#map', open: null, entry: null, links: [],
  })
  assert.deepEqual(modules.contact.navigation.links, ['stops'])
})

test('adding siblings keeps the first child address even with forward parents', t => {
  const source = `map: { template: std/article, parent: stops }
  stops: { template: std/gallery, parent: guide }
  guide: std/hero`
  for (const suffix of ['', '\n  extra: { template: std/article, parent: stops }']) {
    const { modules } = site(t, source + suffix).load()
    assert.equal(modules.map.navigation.section, '/guide/stops/#map')
  }
})

test('navigation errors identify the declaring module and field', t => {
  for (const [value, field] of [
    ['entry: map', 'entry'], ['entry: missing', 'entry'], ['entry: null', 'entry'],
    ['entry: 1', 'entry'], ['entry: other', 'entry'], ['links: stops', 'links'],
    ['links: [stops, null]', 'links.1'], ['links: [stops, stops]', 'links.1'],
    ['links: [stops, missing]', 'links.1'], ['links: [constructor]', 'links.0'],
  ]) {
    const { load } = site(t, `guide: { template: std/article, ${value} }
  other: std/hero
  stops: { template: std/article, parent: guide }
  map: { template: std/article, parent: stops }`)
    assert.throws(load, error => {
      assert.equal(error.diagnostic.module, 'guide')
      assert.equal(error.diagnostic.field, 'modules.guide.' + field)
      return true
    }, value)
  }
  assert.throws(site(t, 'guide: { template: std/article, entry: guide }').load, /direct child/i)
})

test('reject documents that would overwrite one another on case-insensitive disks', t => {
  assert.throws(site(t, `Guide: std/article
  guide: std/article
  first: { template: std/article, parent: Guide }
  second: { template: std/article, parent: guide }`).load, /conflicting document/i)
})

test('actions can name a parent section, a modal section and a body from a later source', t => {
  const { load } = site(t, `notes: std/modal
  plants: { template: std/gallery, entry: care }
  care: { template: std/article, parent: plants }`, {
    'src/notes_1/data.yaml': 'href: { module: plants }',
    'src/notes_2/data.yaml': 'href: { module: plants, item: tomato }',
    'src/care/data.yaml': 'href: { module: notes }\nmetadata: { href: { custom: value } }',
    'season/[plants]/tomato.yaml': 'title: Tomato',
  }, '[src, season]')
  const { modules } = load()
  assert.deepEqual(modules.notes.items.map(item => item.data.href), [
    { module: 'plants' }, { module: 'plants', item: 'tomato' },
  ])
  assert.equal(modules.plants.navigation.open, '/plants/#care')
  assert.deepEqual(modules.care.data, { href: { module: 'notes' }, metadata: { href: { custom: 'value' } } })
})

test('invalid action mappings identify the exact field in the source record', t => {
  const { load, put, path } = site(t, `gallery: std/gallery
  notes: std/modal`, { 'src/notes_2/data.yaml': 'title: Tip' })
  const file = 'src/[gallery]/pier.yaml'
  for (const [mapping, field] of [
    ['{}', 'module'], ['{ item: pier }', 'module'], ['{ module: 1 }', 'module'],
    ['{ module: constructor }', 'module'], ['{ module: gallery, target: pier }', 'target'],
    ['{ module: gallery, item: null }', 'item'], ['{ module: gallery, item: 2 }', 'item'],
    ['{ module: gallery, item: missing }', 'item'], ['{ module: notes, item: "2" }', 'item'],
  ]) {
    put(file, 'href: ' + mapping)
    assert.throws(load, error => {
      const { diagnostic: d } = error
      assert.equal(d.code, 'invalid_site')
      assert.equal(d.module, 'gallery')
      assert.equal(d.item, 'pier')
      assert.equal(d.file, path(file))
      assert.equal(d.field, 'href.' + field)
      return true
    }, mapping)
  }
})

test('merge ranks across sources before numeric and named IDs, keeping covers and albums', t => {
  const { load, put, path } = site(t, 'gallery: std/gallery', {
    'src/[gallery]/data.yaml': 'order: custom',
    'src/[gallery]/apple.yaml': 'order: 10',
    'src/[gallery]/apple.jpg': '',
    'src/[gallery]/apple/02.jpg': '',
    'src/[gallery]/apple/01.png': '',
    'src/gallery_10/data.yaml': 'order: 10',
    'extra/gallery_02/data.yaml': 'order: 10',
    'extra/[gallery]/z.yaml': 'order: -1',
    'src/[gallery]/zero.yaml': 'order: 0',
    'src/[gallery]/unranked.yaml': 'meta: { order: custom }',
    'src/[gallery]/1.webp': '',
    'extra/[gallery]/last.yaml': 'order: 9007199254740991',
  }, '[src, extra]')
  const { items } = load().modules.gallery
  assert.deepEqual(items.map(item => item.id), ['z', 'zero', '2', '10', 'apple', 'last', '1', 'unranked'])
  assert.deepEqual(items[4].images, ['apple.jpg', 'apple/01.png', 'apple/02.jpg'].map(name => path('src/[gallery]/' + name)))
  put('extra/[gallery]/apple.yaml', 'order: 1')
  assert.throws(load, /duplicate item apple/)
})

test('reject invalid ranks even for a single item', t => {
  const { load, put } = site(t)
  for (const value of ['null', 'true', '"2"', '1.2', '9007199254740992', '-9007199254740992', '"{rank}"', '[]', '{}']) {
    put('src/[gallery]/solo.yaml', 'order: ' + value)
    assert.throws(load, /order.*safe integer/, value)
  }
})
