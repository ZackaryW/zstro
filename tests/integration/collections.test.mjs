import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { walks } from '../walks.mjs'

test('custom index, card and body share the localized gallery across sources under a base', t => {
  const { root, write, build } = walks(t)
  const config = parse(readFileSync(join(root, 'zstro.yaml'), 'utf8'))
  config.sources.push('extra')
  write('zstro.yaml', config)
  write('extra/[gallery]/z.yaml', { title: '{venue}', order: -1 })
  write('src/map_1/data.yaml', { title: 'Map item' })
  write('src/map/locale.yaml', { en: { venue: 'Map' }, fr: { venue: 'Plan' } })
  for (const part of ['index', 'card', 'body']) {
    write('src/mod_map/' + part + '.astro', `---
const { itemsFor, hrefFor } = Astro.props
const stops = itemsFor('gallery')
const harbor = stops.find(item => item.id === 'harbor')
---
<span data-lookup="${part}" data-order={stops.map(item => item.id).join(',')}
  data-empty={itemsFor('welcome').length} data-image={harbor.images[0]}
  data-link={hrefFor('gallery', harbor.id)}>{stops[0].data.title}</span>
${part === 'index' ? '<slot />' : ''}`)
  }
  build()
  const read = file => readFileSync(join(root, 'dist/guide/fr/welcome', file), 'utf8')
  const map = read('gallery/index.html')
  const gallery = read('index.html')
  const image = gallery.match(/<img[^>]*src="([^"]+)"/)[1]
  assert.match(image, /^\/guide\//)
  for (const part of ['index', 'card', 'body']) {
    const row = map.match(new RegExp('<span data-lookup="' + part + '"[^>]*>[^<]*'))[0]
    assert.match(row, /data-order="z,harbor,港"/)
    assert.match(row, /data-empty="0"/)
    assert.ok(row.includes('data-image="' + image + '"'))
    assert.match(row, /data-link="\/guide\/fr\/welcome\/#gallery.harbor"/)
    assert.match(row, />les quais$/)
  }
  assert.doesNotMatch(map, /data-zstro-module="gallery"/)
  write('src/mod_map/card.astro', '<p>{Astro.props.itemsFor("constructor")}</p>')
  assert.throws(build, /Unknown module: constructor/)
})
