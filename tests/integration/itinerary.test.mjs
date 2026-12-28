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
    place: order => writeFileSync(file, stringify({ order, title: '{clock}', alt: '{clock}' })),
    build: () => run(root, process.execPath, [cli, 'build']),
  }
}

const titles = { en: 'Clock Tower', fr: 'Tour de l’horloge', 'pt-BR': 'Torre do relógio' }
const stops = ['harbor', 'market', 'observatory', 'tram']

test('changing one rank moves the Clock Tower card and body without changing its URL', async t => {
  const site = itinerary(t)
  const server = await serve(join(site.root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ javaScriptEnabled: false })
  page.setDefaultTimeout(5000)
  for (const [order, index] of [[50, 4], [15, 1]]) {
    site.place(order)
    site.build()
    const expected = stops.toSpliced(index, 0, 'clock-tower').map(id => 'gallery.' + id)
    for (const [lang, title] of Object.entries(titles)) {
      const url = server.url + '/' + lang.toLowerCase() + '/welcome/#gallery.clock-tower'
      await page.goto(url)
      assert.equal(page.url(), url)
      assert.deepEqual(await page.locator('#stops > a').evaluateAll(links => links.map(a => a.hash.slice(1))), expected)
      assert.deepEqual(await page.locator('#gallery > article').evaluateAll(nodes => nodes.map(n => n.id)), expected)
      assert.equal(await page.innerText('[id="gallery.clock-tower"] h3'), title)
      assert.equal(await page.locator('#stops > a').nth(index).locator('strong').innerText(), title)
    }
  }
})
