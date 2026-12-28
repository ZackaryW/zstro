import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { chrome, project, run, serve } from '../support.mjs'

// Use the checkout's CLI and dependencies, with each site's writes confined to its own copy.
async function preview(t, name, edit, variant) {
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
  const args = variant ? ['--variant', variant] : []
  const report = JSON.parse(cli('inspect', '--json', ...args))
  cli('build', ...args)
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 780 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  return { page, url: server.url, report, root, browser, cli }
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

test('Waterfront reserves space and preloads just the leading image on a cold visit', async t => {
  const { page, url, browser } = await preview(t, 'pages')
  const gate = Promise.withResolvers()
  const requests = []
  await page.route('**/*.svg', async route => {
    requests.push(route.request().url())
    await gate.promise
    await route.continue()
  })
  const hero = page.locator('#welcome img')
  const stop = page.locator('[id="stops.harbor"] img')
  const preload = page.locator('head link[rel="preload"]')
  const box = image => image.evaluate(node => [node.offsetWidth, node.offsetHeight])
  const background = image => image.evaluate(node => getComputedStyle(node).backgroundImage)
  let sizes
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    assert.equal(await preload.count(), 1)
    assert.equal(await preload.getAttribute('as'), 'image')
    assert.equal(await preload.getAttribute('fetchpriority'), 'high')
    assert.equal(await preload.getAttribute('href'), await hero.getAttribute('src'))
    assert.equal(await stop.getAttribute('loading'), 'lazy')
    assert.equal(await stop.getAttribute('width'), '900')
    assert.equal(await stop.getAttribute('height'), '600')
    sizes = [await box(hero), await box(stop)]
    assert.ok(sizes.every(([w, h]) => w > 0 && h > 0))
    assert.equal(await hero.evaluate(img => getComputedStyle(img).backgroundColor), 'rgb(212, 231, 229)')
    assert.equal(await hero.evaluate(img => getComputedStyle(img).animationName), 'none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    assert.match(await background(hero), /linear-gradient/)
    assert.match(await background(stop), /linear-gradient/)
    assert.notEqual(await hero.evaluate(img => getComputedStyle(img).animationName), 'none')
    assert.ok(await page.locator('#welcome .zs-action').isVisible())
  } finally {
    gate.resolve()
  }
  await images(page.locator('main'), 2)
  assert.deepEqual([await box(hero), await box(stop)], sizes)
  assert.equal(requests.filter(src => src.includes('waterfront')).length, 1)
  assert.equal(await background(hero), 'none')
  assert.equal(await background(stop), 'none')
  await page.goto(url + '/tour/')
  assert.equal(await preload.count(), 0)

  const native = await browser.newPage({ javaScriptEnabled: false })
  await native.goto(url)
  const original = native.locator('#welcome img')
  assert.equal(await background(original), 'none')
  assert.ok(await original.evaluate(img => img.complete && img.naturalWidth > 0))
})

for (const variant of ['default', 'short']) for (const edited of [false, true]) {
  test('Waterfront walks ' + variant + (edited ? ' after adding Bridge' : ' as shipped'), async t => {
    const { page, url, report } = await preview(t, 'pages', edited ? addBridge : undefined, variant)
    const short = variant === 'short'
    const stops = edited ? ['harbor', 'bridge', 'market'] : ['harbor', 'market']
    const anchors = stops.map(id => 'stops.' + id)
    const sections = page.locator('main > [data-zstro-module]')
    async function checkSections(id, expected) {
      assert.deepEqual(report.pages[id].sections.map(section => section.anchor), expected)
      const html = await (await page.request.get(url + report.pages[id].path)).text()
      const built = await page.evaluate(text => {
        const doc = new DOMParser().parseFromString(text, 'text/html')
        return [...doc.querySelectorAll('main > [data-zstro-module]')].map(node => node.id)
      }, html)
      assert.deepEqual(built, expected)
      assert.deepEqual(await sections.evaluateAll(nodes => nodes.map(node => node.id)), expected)
      assert.deepEqual(await page.locator('header nav a').evaluateAll(nodes => nodes.map(node => node.hash)),
        expected.map(anchor => '#' + anchor))
    }
    await page.goto(url)
    await checkSections('home', short ? ['welcome', 'stops.market'] : ['welcome', 'stops.harbor', 'contact'])
    await images(page.locator('#welcome'), 1)
    assert.match(await page.locator('#welcome img').getAttribute('alt'), /blue railing/)
    const featured = sections.nth(1)
    assert.equal(await featured.locator('h2').innerText(), short ? 'Market' : 'Harbor')
    await images(featured, 1)
    await page.locator('#welcome .zs-action').click()
    await page.waitForURL(url + '/tour/#stops.harbor')
    await checkSections('tour', short ? ['stops.harbor', 'contact'] : [...anchors, 'contact'])
    const records = sections.and(page.locator('[data-zstro-module="stops"]'))
    assert.deepEqual(await records.locator('h2').allInnerTexts(), short ? ['Harbor'] : edited ? ['Harbor', 'Bridge', 'Market'] : ['Harbor', 'Market'])
    assert.equal(await records.locator('.zs-index, .zs-back').count(), 0)
    await images(records, short ? 1 : stops.length)
    const next = short ? '#contact' : '#stops.market'
    await page.locator('header nav a[href="' + next + '"]').click()
    await page.waitForURL(url + '/tour/' + next)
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

test('Waterfront walks rejects a stale lazy section and keeps native Harbor links', async t => {
  const { root, page, url, browser, cli } = await preview(t, 'pages', dir => {
    const file = join(dir, 'zstro.yaml')
    writeFileSync(file, readFileSync(file, 'utf8').replace('stops: std/gallery',
      'stops: { template: std/gallery, loading: { modules: lazy } }'))
  })
  const tour = url + '/tour/#stops.harbor'
  const native = await browser.newPage({ javaScriptEnabled: false })
  const harbor = native.locator('[id="stops.harbor"] h2 a')
  await native.goto(tour)
  const oldPath = await harbor.getAttribute('href')
  const oldResponse = await page.request.get(url + oldPath)
  assert.ok(oldResponse.ok())
  const oldHTML = await oldResponse.text()

  cli('build', '--variant', 'short')
  assert.equal((await page.request.get(url + oldPath)).status(), 404)
  const resources = readdirSync(join(root, 'dist/_zstro/modules'), { recursive: true })
    .map(path => path.replaceAll('\\', '/')).filter(path => path.includes('/tour/') && path.endsWith('.html'))
  assert.equal(resources.length, 1)
  await native.reload()
  assert.equal(await native.locator('[id="stops.market"], a[href="#stops.market"]').count(), 0)
  const path = await harbor.getAttribute('href')
  assert.notEqual(path, oldPath)
  await harbor.click()
  await native.waitForURL(url + path)
  await native.locator('main > .zs-back').click()
  await native.waitForURL(tour)

  // The old response has the same language, module, anchor and position.
  await page.route(url + path, route => route.fulfill({ contentType: 'text/html', body: oldHTML }), { times: 1 })
  await page.goto(tour)
  const section = page.locator('[id="stops.harbor"]')
  await section.getByRole('button', { name: 'Retry' }).click()
  await section.locator('[data-zstro-part]').first().waitFor()
  assert.equal(await section.getAttribute('data-zstro-src'), null)
  assert.equal(await section.locator('h2').innerText(), 'Harbor')
})

test('Kitchen garden filters the plant guide and opens the tomato album and care guide', async t => {
  const { page, url } = await preview(t, 'gallery')
  await page.goto(url)
  // The local plant cards use plain native images, including when a request fails.
  const gate = Promise.withResolvers()
  await page.route('**/*.svg', async route => {
    await gate.promise
    await route.abort()
  })
  const first = page.locator('.packet img').first()
  try {
    await page.locator('#introduction .zs-children a').click({ noWaitAfter: true })
    await first.waitFor()
    assert.equal(await first.evaluate(img => getComputedStyle(img).backgroundColor), 'rgb(223, 230, 206)')
  } finally {
    gate.resolve()
  }
  await page.waitForFunction(() => {
    const img = document.querySelector('.packet img')
    return img.complete && !img.naturalWidth && !img.hasAttribute('data-zstro-pending')
  })
  assert.ok(await first.getAttribute('alt'))
  await page.unroute('**/*.svg')
  await page.reload()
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

for (const variant of ['default', 'pocket']) test('City walks reaches the harbor by carousel and map in ' + variant, async t => {
  const { page, url, cli, root } = await preview(t, 'walks', undefined, variant)
  const pocket = variant === 'pocket'
  function routes() {
    return readdirSync(join(root, 'dist'), { recursive: true })
      .filter(path => path.endsWith('.html')).map(path => path.replaceAll('\\', '/')).sort()
  }
  const single = ['index.html', 'welcome/index.html', 'welcome/gallery/index.html']
  const full = ['index.html', ...['en', 'fr', 'pt-br'].flatMap(tag => single.map(path => tag + '/' + path))]
  assert.deepEqual(routes(), (pocket ? single : full).sort())
  const names = { en: 'The harbor', fr: 'Le port', 'pt-BR': 'O porto' }
  const languages = pocket ? ['fr'] : Object.keys(names)
  for (const [index, lang] of languages.entries()) {
    const home = pocket ? url + '/' : url + '/' + lang.toLowerCase() + '/'
    const walk = home + 'welcome/'
    await page.goto(home)
    assert.equal(page.url(), home)
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    if (pocket) assert.equal(await page.locator('.zs-language, [hreflang]').count(), 0)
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
    if (pocket) {
      assert.equal(await harbor.innerText(), names.fr)
      assert.equal(await page.locator('.zs-language, [hreflang]').count(), 0)
      continue
    }
    const next = languages[(index + 1) % languages.length]
    await page.locator('.zs-language summary').click()
    await page.locator(`a[hreflang="${next}"]`).click()
    await page.waitForURL(url + '/' + next.toLowerCase() + '/welcome/#gallery.harbor')
    assert.equal(await harbor.innerText(), names[next])
  }
  cli('build', '--variant', pocket ? 'default' : 'pocket')
  assert.deepEqual(routes(), (pocket ? full : single).sort())
})
