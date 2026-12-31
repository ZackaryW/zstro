import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildPages, pagesBase } from '../../scripts/pages.mjs'
import { chrome, serve } from '../support.mjs'
import { copyExamples } from './preview.mjs'

test('the Pages base is a URL path only', () => {
  assert.equal(pagesBase(), '/')
  assert.equal(pagesBase('/another-project'), '/another-project/')
  assert.equal(pagesBase('/nested/project/'), '/nested/project/')
  for (const invalid of ['https://example.org', '//other', '/../', '/path?']) {
    assert.throws(() => pagesBase(invalid))
  }
})

for (const base of ['/', '/zstro/']) test('project homepage and five live demos at ' + base, async t => {
  const copies = copyExamples(t)
  const host = join(copies, 'host')
  const out = join(host, base)
  await buildPages(copies, out, base)
  const server = await serve(host)
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const home = server.url + base
  const errors = []
  const native = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } })
  const page = await browser.newPage({ locale: 'en-US' })
  for (const tab of [native, page]) {
    tab.setDefaultTimeout(6000)
    tab.on('pageerror', error => errors.push(error.message))
    tab.on('response', res => {
      if (!res.ok() || !res.url().startsWith(home)) errors.push([res.status(), res.url()])
    })
  }

  // Check every emitted document and local resource from a direct visit.
  const documents = readdirSync(out, { recursive: true })
    .filter(file => file.endsWith('index.html')).map(file => file.replaceAll('\\', '/').slice(0, -10))
  assert.equal(documents.length, 24)
  const ids = new Map()
  const targets = new Set()
  for (const path of documents) {
    const response = await native.goto(home + path)
    assert.ok(response.ok(), path)
    const { anchors, links } = await native.evaluate(async () => {
      await Promise.all([...document.images].map(img => img.decode()))
      return {
        anchors: Array.from(document.querySelectorAll('[id]'), el => el.id),
        // A preview links directly to its already decoded image.
        links: [...document.links].filter(link =>
          link.href !== link.querySelector(':scope > img')?.currentSrc).map(link => link.href),
      }
    })
    ids.set(native.url(), anchors)
    for (const url of links) if (url.startsWith(server.url)) targets.add(url)
  }
  for (const target of targets) {
    const [path, hash] = target.split('#')
    assert.ok(ids.has(path), target)
    if (hash) assert.ok(ids.get(path).includes(decodeURIComponent(hash)), target)
  }
  await native.goto(home)
  const destinations = ['gallery/', 'walks/', 'walks/pocket/', 'pages/', 'pages/short/']
    .map(suffix => home + 'examples/' + suffix)
  assert.deepEqual(await native.locator('.destinations a:not(.source)').evaluateAll(
    links => links.map(link => link.href)), destinations)
  assert.equal(await native.locator('code').count(), 0)
  await native.getByRole('link', { name: 'Read the docs' }).click()
  assert.equal(native.url(), home + 'docs/#introduction')
  await native.goto(home + 'docs/')
  assert.equal(await native.locator('pre code').count(), 9)
  const result = native.locator('[id="snippets.pages"] a.zs-media')
  const original = await result.locator('img').evaluate(img => img.currentSrc)
  assert.ok(original.startsWith(home))
  await result.click()
  assert.equal(native.url(), original)
  await native.goBack()
  await native.getByRole('link', { name: 'Explore the demos' }).click()
  assert.equal(native.url(), home + '#examples')
  await native.getByRole('radio', { name: 'short' }).check()
  await native.getByRole('link', { name: /Open the short edition/ }).click()
  assert.equal(native.url(), destinations[4])
  await native.locator('#welcome .zs-action').click()
  assert.equal(native.url(), destinations[4] + 'tour/#stops.harbor')

  await page.goto(home)
  await page.getByRole('link', { name: 'Plant guide' }).click()
  await page.locator('#introduction .zs-children a').click()
  await page.getByLabel('Planting date').fill('2027-02-01')
  assert.match(await page.locator('.packets .harvest').first().innerText(), /2027/)
  await page.goto(home)
  await page.getByRole('link', { name: 'Three languages' }).click()
  await page.waitForURL(destinations[1] + 'en/')
  await page.locator('#welcome .zs-children a').click()
  await page.locator('.zs-language summary').click()
  await page.locator('.zs-language [hreflang="pt-BR"]').click()
  await page.waitForURL(destinations[1] + 'pt-br/welcome/#gallery')
  await page.goto(home)
  await page.getByRole('link', { name: 'French only' }).click()
  assert.equal(page.url(), destinations[2])
  assert.equal(await page.locator('html').getAttribute('lang'), 'fr')
  await page.goto(home)
  await page.getByRole('link', { name: /Open the full edition/ }).click()
  assert.equal(page.url(), destinations[3])
  assert.equal(await page.locator('[id="stops.harbor"] h2').innerText(), 'Harbor')
  assert.deepEqual(errors, [])
})
