import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { chrome, run, serve } from '../support.mjs'
import { walks } from '../walks.mjs'

function pages(root) {
  return readdirSync(join(root, 'dist'), { recursive: true })
    .filter(file => file.endsWith('.html')).sort()
}

async function preview(t, root) {
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  return { url: server.url + '/guide/', browser }
}

test('localized pages share media and anchors and keep navigation under the Astro base', async t => {
  const { root, build } = walks(t)
  build()
  assert.deepEqual(pages(root), [
    'guide/index.html',
    ...['en', 'fr'].flatMap(tag => ['', 'gallery/', 'gallery/map/'].map(path => `guide/${tag}/${path}index.html`)),
  ].sort())
  const { url, browser } = await preview(t, root)
  const page = await browser.newPage({ locale: 'en-US' })
  page.setDefaultTimeout(5000)
  const media = new Set()
  for (const [lang, site, gallery, harbor, alt] of [
    ['en', 'City walks', 'Visit the waterfront', 'The harbor', 'Blue boats'],
    ['fr', 'Balades en ville', 'Visiter les quais', 'Le port', 'Bateaux bleus'],
  ]) {
    const home = url + lang + '/'
    await page.goto(home + 'gallery/#gallery.harbor')
    assert.equal(page.url(), home + 'gallery/#gallery.harbor')
    assert.equal(await page.getAttribute('html', 'lang'), lang)
    assert.equal(await page.title(), gallery + ' — ' + site)
    assert.equal(await page.innerText('[id="gallery.harbor"] h3'), harbor)
    assert.equal(await page.innerText('a[href="#gallery.harbor"] strong'), harbor)
    const image = page.locator('[id="gallery.harbor"] img')
    assert.equal(await image.getAttribute('alt'), alt)
    const src = await image.evaluate(async img => { await img.decode(); return img.src })
    assert.ok(src.startsWith(url))
    media.add(src)
    assert.equal(await page.locator('header h1 a').evaluate(a => a.href), home)
    assert.equal(await page.locator('main > .zs-back').evaluate(a => a.href), home + '#welcome')
    await page.click('#gallery .zs-children a')
    assert.equal(page.url(), home + 'gallery/map/')
    await page.click('main > .zs-back')
    assert.equal(page.url(), home + 'gallery/')
    await page.click('main > .zs-back')
    assert.equal(page.url(), home + '#welcome')
    assert.equal(await page.title(), site)
    assert.match(await page.innerText('#welcome .zs-children a'), new RegExp(gallery))
    assert.equal(await page.locator('#welcome .zs-children a').evaluate(a => a.href), home + 'gallery/')
  }
  assert.equal(media.size, 1)
  await page.click('#notes summary')
  const dialog = page.getByRole('dialog', { name: 'Conseils' })
  await dialog.getByRole('button', { name: 'Fermer' }).click()
  await dialog.waitFor({ state: 'hidden' })
})

test('entry links work without JavaScript and preferences apply only on entry', async t => {
  const { root, build } = walks(t, { languages: ['en', 'fr', 'pt-BR'] })
  build()
  const { url, browser } = await preview(t, root)
  const plain = await browser.newPage({ javaScriptEnabled: false })
  await plain.goto(url)
  assert.deepEqual(await plain.locator('a').evaluateAll(links => links.map(a => a.href)), [
    url + 'en/', url + 'fr/', url + 'pt-br/',
  ])
  await plain.getByRole('link', { name: 'Português' }).click()
  assert.equal(await plain.getAttribute('html', 'lang'), 'pt-BR')
  assert.equal(await plain.title(), 'Passeios pela cidade')
  await plain.close()

  for (const [locale, prefix] of [['pt-BR', 'pt-br'], ['fr-CA', 'fr'], ['de-DE', 'en']]) {
    const page = await browser.newPage({ locale })
    const suffix = '?tour=1#welcome'
    await page.goto(url + suffix, { waitUntil: 'commit' })
    await page.waitForURL(url + prefix + '/' + suffix, { timeout: 5000 })
    await page.close()
  }
})

test('explicit single-language sites retain unprefixed paths and omit the selector', t => {
  const { root, cli } = walks(t, { languages: ['fr'] })
  run(root, process.execPath, [cli, 'build'])
  assert.deepEqual(pages(root), ['gallery/index.html', 'gallery/map/index.html', 'index.html'])
  const html = readFileSync(join(root, 'dist/index.html'), 'utf8')
  assert.match(html, /<html lang="fr"/)
  assert.match(html, /Visiter le musée/)
  assert.match(html, /href="\/gallery\/"/)
  assert.doesNotMatch(html, /Choisir la langue|hreflang=/)
})

test('an Astro host can render a French card at a custom URL and keep the default plan', t => {
  const { root, build, write } = walks(t)
  const dictionary = parse(readFileSync(join(root, 'locale.yaml'), 'utf8'))
  for (const messages of Object.values(dictionary)) delete messages['ui.languageMenu']
  write('locale.yaml', dictionary)
  write('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ routes: false })] }`)
  write('src/pages/visite.astro', `---
import { plan, plans, templates } from 'virtual:zstro'
const site = plans.fr
const welcome = site.modules.welcome
const Card = templates.welcome.card
---
<html lang={site.lang}>
  <head><title>{site.title}</title></head>
  <body data-default={plan.title}>
    <Card module={welcome} data={welcome.data} images={welcome.images} />
  </body>
</html>`)
  build()
  assert.deepEqual(pages(root), ['visite/index.html'])
  const html = readFileSync(join(root, 'dist/visite/index.html'), 'utf8')
  assert.match(html, /data-default="City walks"/)
  assert.match(html, /<title>Balades en ville<\/title>/)
  assert.match(html, /Visiter le musée/)
  assert.doesNotMatch(html, /<header|<script|http-equiv="refresh"|Choisir la langue|hreflang=/i)
})
