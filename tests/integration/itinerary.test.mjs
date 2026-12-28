import assert from 'node:assert/strict'
import { copyFileSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse, stringify } from 'yaml'
import { chrome, install, project, run, serve } from '../support.mjs'

function itinerary(t) {
  const root = install('itinerary')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const path of ['zstro.yaml', 'locale.yaml', 'src']) {
    cpSync(join(project, 'examples/walks', path), join(root, path), { recursive: true })
  }
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  const gallery = join(root, 'src/[gallery]')
  const file = join(gallery, 'clock-tower.yaml')
  const dictionary = join(gallery, 'locale.yaml')
  const translations = parse(readFileSync(dictionary, 'utf8'))
  for (const [lang, title] of Object.entries(titles)) translations[lang].clock = title
  writeFileSync(dictionary, stringify(translations))
  copyFileSync(join(gallery, 'tram.svg'), join(gallery, 'clock-tower.svg'))
  return {
    root,
    place: (order, map = { x: 58, y: 64 }) =>
      writeFileSync(file, stringify({ order, title: '{clock}', alt: '{clock}', eyebrow: '12:00', map })),
    remove() {
      rmSync(file)
      rmSync(join(gallery, 'clock-tower.svg'))
    },
    inspect: () => JSON.parse(run(root, process.execPath, [cli, 'inspect', '--json'])),
    build: () => run(root, process.execPath, [cli, 'build']),
  }
}

const titles = { en: 'Clock Tower', fr: 'Tour de l’horloge', 'pt-BR': 'Torre do relógio' }
const stops = ['harbor', 'market', 'observatory', 'tram']

const points = { harbor: '80,292', market: '185,188', observatory: '345,88', tram: '430,224', 'clock-tower': '290,256' }

async function checkMap(page, base, ids, messages) {
  const links = ids.map(id => base + '#gallery.' + id)
  const map = base + 'gallery/#map'
  await page.goto(map)
  for (const selector of ['.pin', 'ol a']) {
    assert.deepEqual(await page.locator('#map ' + selector).evaluateAll(nodes => nodes.map(a => a.href)), links)
  }
  const numbers = ids.map((_, index) => String(index + 1))
  assert.deepEqual(await page.locator('#map .pin').allTextContents(), numbers)
  assert.deepEqual(await page.locator('#map .number').allTextContents(), numbers)
  const keys = ids.map(id => id === 'harbor' ? 'pier' : id)
  assert.deepEqual(await page.locator('#map ol strong').allTextContents(),
    keys.map(id => id === 'clock-tower' ? messages.clock : messages[id]))
  assert.deepEqual(await page.locator('#map ol small').allTextContents(),
    keys.map(id => id === 'clock-tower' ? '12:00' : messages[id + '.time']))
  assert.equal(await page.locator('#map polyline').first().getAttribute('points'), ids.map(id => points[id]).join(' '))
  return map
}

test('the map tracks Clock Tower as its card and body move and disappear', async t => {
  const site = itinerary(t)
  const server = await serve(join(site.root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ javaScriptEnabled: false })
  page.setDefaultTimeout(5000)
  const words = parse(readFileSync(join(site.root, 'locale.yaml'), 'utf8'))
  for (const [order, index] of [[50, 4], [15, 1], [null, -1]]) {
    if (order === null) site.remove()
    else site.place(order)
    site.build()
    const ids = order === null ? stops : stops.toSpliced(index, 0, 'clock-tower')
    const expected = ids.map(id => 'gallery.' + id)
    for (const [lang, title] of Object.entries(titles)) {
      const base = server.url + '/' + lang.toLowerCase() + '/welcome/'
      const map = await checkMap(page, base, ids, { ...words[lang], clock: title })
      if (order === null) continue
      for (const selector of ['.pin', 'ol a']) {
        await page.goto(map)
        await page.locator('#map ' + selector).nth(index).press('Enter')
        await page.waitForURL(base + '#gallery.clock-tower')
      }
      assert.deepEqual(await page.locator('#stops > a').evaluateAll(links => links.map(a => a.hash.slice(1))), expected)
      assert.deepEqual(await page.locator('#gallery > article').evaluateAll(nodes => nodes.map(n => n.id)), expected)
      assert.equal(await page.innerText('[id="gallery.clock-tower"] h3'), title)
      assert.equal(await page.locator('#stops > a').nth(index).locator('strong').innerText(), title)
    }
  }
})

test('inspection stays read-only and the map reports missing or invalid coordinates at build time', t => {
  const site = itinerary(t)
  for (const [map, key] of [[{ y: 10 }, 'x'], [{ x: 10, y: 101 }, 'y']]) {
    site.place(15, map)
    assert.equal(site.inspect().valid, true)
    assert.throws(site.build, new RegExp('clock-tower.*map[.]' + key))
  }
})
