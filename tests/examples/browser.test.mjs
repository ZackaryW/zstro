import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { chrome, project, run, serve } from '../support.mjs'

// Use the checkout's CLI and dependencies, with each site's writes confined to its own copy.
async function preview(t, name, edit) {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(join(work, name + '-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples', name), root, {
    recursive: true,
    filter: path => !['dist', 'node_modules', '.astro'].includes(basename(path)),
  })
  edit?.(root)
  const cli = (...args) => run(root, process.execPath, [join(project, 'dist/cli.js'), ...args])
  const report = JSON.parse(cli('inspect', '--json'))
  cli('build')
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 780 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  return { page, url: server.url, report }
}

async function images(locator, count) {
  const pictures = locator.locator('img')
  assert.equal(await pictures.count(), count)
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded()
    await picture.evaluate(node => node.decode())
  }
}

function addBridge(root) {
  const stops = join(root, 'src/[stops]')
  writeFileSync(join(stops, 'bridge.yaml'), 'order: 20\ntitle: Bridge\nalt: A stone arch crosses the canal.\n')
  writeFileSync(join(stops, 'bridge.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60">
    <path fill="#58afa5" d="M0 0h90v60H0z"/>
    <path fill="#ffdfad" d="M0 7h90v36H74a29 29 0 0 0-58 0H0Z"/>
  </svg>`)
}

for (const edited of [false, true]) {
  test('Waterfront walks ' + (edited ? 'after adding Bridge' : 'as shipped'), async t => {
    const { page, url, report } = await preview(t, 'pages', edited ? addBridge : undefined)
    const stops = edited ? ['harbor', 'bridge', 'market'] : ['harbor', 'market']
    const anchors = stops.map(id => 'stops.' + id)
    const sections = page.locator('main > [data-zstro-module]')
    async function checkSections(id, expected) {
      assert.deepEqual(report.pages[id].sections.map(section => section.anchor), expected)
      assert.deepEqual(await sections.evaluateAll(nodes => nodes.map(node => node.id)), expected)
    }
    await page.goto(url)
    await checkSections('home', ['welcome', 'stops.harbor', 'contact'])
    await images(page.locator('#welcome'), 1)
    assert.match(await page.locator('#welcome img').getAttribute('alt'), /blue railing/)
    const harbor = page.locator('[id="stops.harbor"]')
    assert.equal(await harbor.locator('h2').innerText(), 'Harbor')
    await images(harbor, 1)
    await page.locator('#welcome .zs-action').click()
    await page.waitForURL(url + '/tour/#stops.harbor')
    await checkSections('tour', [...anchors, 'contact'])
    const records = sections.and(page.locator('[data-zstro-module="stops"]'))
    assert.deepEqual(await records.locator('h2').allInnerTexts(), edited ? ['Harbor', 'Bridge', 'Market'] : ['Harbor', 'Market'])
    assert.equal(await records.locator('.zs-index, .zs-back').count(), 0)
    await images(records, stops.length)
    await page.locator('header nav a[href="#stops.market"]').click()
    await page.waitForURL(url + '/tour/#stops.market')
    await page.keyboard.press('Home')
    await page.waitForURL(url + '/tour/#stops.harbor')
    await page.keyboard.press('End')
    await page.waitForURL(url + '/tour/#contact')
    await page.locator('header h1 a').click()
    await page.locator('#welcome .zs-links a').click()
    await page.waitForURL(url + '/guide/#stops')
    await checkSections('guide', ['stops'])
    const cards = page.locator('#stops .zs-index a')
    assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(node => node.hash)), anchors.map(id => '#' + id))
    const bodies = page.locator('#stops [data-zstro-part="body"]')
    assert.deepEqual(await bodies.evaluateAll(nodes => nodes.map(node => node.id)), anchors)
    await images(bodies, stops.length)
    await cards.nth(1).click()
    await page.waitForURL(url + '/guide/#' + anchors[1])
    await bodies.nth(1).locator('.zs-back').click()
    await page.waitForURL(url + '/guide/#stops')
  })
}

test('Kitchen garden filters the plant guide and opens the tomato album and care guide', async t => {
  const { page, url } = await preview(t, 'gallery')
  await page.goto(url)
  await page.locator('#introduction .zs-children a').click()
  await page.waitForURL(url + '/introduction/#plants')
  await page.getByRole('button', { name: 'Full sun' }).click()
  assert.equal(await page.locator('.packets > a:visible').count(), 3)
  await page.locator('a[href="#plants.tomato"]').click()
  await page.waitForURL(url + '/introduction/#plants.tomato')
  const album = page.locator('[id="plants.tomato"]')
  await images(album, 3)
  await album.locator('.profile a').click()
  await page.waitForURL(url + '/introduction/plants/#care')
  assert.match(await page.innerText('#care'), /drainage/)
})

test('City walks reaches the same harbor by carousel and map in each language', async t => {
  const { page, url } = await preview(t, 'walks')
  const names = { en: 'The harbor', fr: 'Le port', 'pt-BR': 'O porto' }
  const languages = Object.keys(names)
  for (const [index, lang] of languages.entries()) {
    const home = url + '/' + lang.toLowerCase() + '/'
    const walk = home + 'welcome/'
    await page.goto(home)
    await page.locator('#welcome .zs-children a').click()
    await page.waitForURL(walk + '#gallery')
    const controls = page.locator('button[aria-controls="stops"]')
    await controls.last().click()
    await page.waitForFunction(() => document.getElementById('stops').scrollLeft > 0)
    await controls.first().click()
    await page.waitForFunction(() => document.getElementById('stops').scrollLeft === 0)
    await page.locator('#stops a[href="#gallery.harbor"]').click()
    await page.waitForURL(walk + '#gallery.harbor')
    const harbor = page.locator('[id="gallery.harbor"] h3')
    assert.equal(await harbor.innerText(), names[lang])
    await page.locator('#gallery .zs-children a').click()
    await page.waitForURL(walk + 'gallery/#map')
    await page.locator('#map .pin').first().click()
    await page.waitForURL(walk + '#gallery.harbor')
    const next = languages[(index + 1) % languages.length]
    await page.locator('.zs-language summary').click()
    await page.locator(`a[hreflang="${next}"]`).click()
    await page.waitForURL(url + '/' + next.toLowerCase() + '/welcome/#gallery.harbor')
    assert.equal(await harbor.innerText(), names[next])
  }
})
