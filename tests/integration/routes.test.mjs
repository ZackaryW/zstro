import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { chrome, run, serve } from '../support.mjs'
import { walks } from '../walks.mjs'

function pages(root) {
  return readdirSync(join(root, 'dist'), { recursive: true })
    .filter(file => file.endsWith('.html')).map(file => file.replaceAll('\\', '/')).sort()
}

const localizedPages = [
  'guide/index.html',
  ...['en', 'fr'].flatMap(tag => ['', 'welcome/', 'welcome/gallery/'].map(path => `guide/${tag}/${path}index.html`)),
].sort()

async function preview(t, root, base = '/guide/') {
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  return { url: server.url + base, browser }
}

test('localized pages share media and anchors and keep navigation under the Astro base', async t => {
  const { root, build } = walks(t)
  build()
  assert.deepEqual(pages(root), localizedPages)
  const { url, browser } = await preview(t, root)
  const page = await browser.newPage({ locale: 'en-US' })
  page.setDefaultTimeout(5000)
  const media = new Set()
  for (const [lang, site, welcome, gallery, harbor, alt] of [
    ['en', 'City walks', 'Visit the museum', 'Visit the waterfront', 'The harbor', 'Blue boats'],
    ['fr', 'Balades en ville', 'Visiter le musée', 'Visiter les quais', 'Le port', 'Bateaux bleus'],
  ]) {
    const home = url + lang + '/'
    await page.goto(home + 'welcome/#gallery.harbor')
    assert.equal(page.url(), home + 'welcome/#gallery.harbor')
    assert.equal(await page.getAttribute('html', 'lang'), lang)
    assert.equal(await page.title(), welcome + ' — ' + site)
    assert.equal(await page.innerText('[id="gallery.harbor"] h3'), harbor)
    assert.equal(await page.innerText('a[href="#gallery.harbor"] strong'), harbor)
    const image = page.locator('[id="gallery.harbor"] img')
    assert.equal(await image.getAttribute('alt'), alt)
    const src = await image.evaluate(async img => { await img.decode(); return img.src })
    assert.ok(src.startsWith(url))
    media.add(src)
    assert.equal(await page.locator('header h1 a').evaluate(a => a.href), home)
    assert.equal(await page.locator('main > .zs-back').evaluate(a => a.href), home + '#welcome')
    assert.match(await page.innerText('#gallery .zs-children a'), new RegExp(gallery))
    await page.click('#gallery .zs-children a')
    assert.equal(page.url(), home + 'welcome/gallery/')
    await page.click('main > .zs-back')
    assert.equal(page.url(), home + 'welcome/#gallery')
    await page.click('main > .zs-back')
    assert.equal(page.url(), home + '#welcome')
    assert.equal(await page.title(), site)
    assert.match(await page.innerText('#welcome .zs-children a'), new RegExp(welcome))
    assert.equal(await page.locator('#welcome .zs-children a').evaluate(a => a.href), home + 'welcome/')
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
  assert.deepEqual(pages(root), ['index.html', 'welcome/gallery/index.html', 'welcome/index.html'])
  const html = readFileSync(join(root, 'dist/index.html'), 'utf8')
  assert.match(html, /<html lang="fr"/)
  assert.match(html, /Visiter le musée/)
  assert.match(html, /href="\/welcome\/"/)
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

test('native links reach sections, branches and indexed bodies without JavaScript', async t => {
  const { root, write, build } = walks(t)
  const config = parse(readFileSync(join(root, 'zstro.yaml'), 'utf8'))
  config.modules = {
    welcome: { template: 'std/hero', entry: 'gallery', links: ['tips', 'gallery', 'overview'] },
    overview: { template: 'std/article', parent: 'welcome' },
    gallery: config.modules.gallery,
    tips: { template: 'std/modal', parent: 'welcome', links: ['welcome'] },
    map: { template: 'local', parent: 'gallery' },
    contact: { template: 'std/contact', links: ['gallery'] },
  }
  write('zstro.yaml', config)
  write('src/overview/data.yaml', { title: 'Introduction' })
  write('src/tips/data.yaml', { title: '{notes}', body: 'Bring a camera.' })
  write('src/contact/data.yaml', { title: 'Contact', label: 'Email', href: 'mailto:info@example.com' })
  write('src/mod_map/card.astro', `---
const { hrefFor } = Astro.props
---
<a id="cross" href={hrefFor('overview')}>Overview</a>
<a id="pin" href={hrefFor('gallery', '港')}>Pin</a>`)
  build()
  assert.deepEqual(pages(root), localizedPages)

  const { url, browser } = await preview(t, root)
  const page = await browser.newPage({ javaScriptEnabled: false })
  page.setDefaultTimeout(5000)
  const home = url + 'fr/'
  const branch = home + 'welcome/'
  const href = selector => page.locator(selector).evaluate(a => a.href)
  const sections = () => page.locator('main [data-zstro-module]').evaluateAll(nodes => nodes.map(n => n.id))
  await page.goto(home)
  assert.deepEqual(await sections(), ['welcome', 'contact'])
  assert.equal(await href('#contact .zs-action'), 'mailto:info@example.com')
  assert.equal(await href('#contact .zs-links a'), branch + '#gallery')
  const links = page.locator('#welcome .zs-links a')
  assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)),
    ['tips', 'gallery', 'overview'].map(id => branch + '#' + id))
  assert.match(await links.nth(0).innerText(), /Conseils/)
  assert.match(await links.nth(1).innerText(), /Visiter les quais/)
  await page.click('#welcome .zs-children a')
  assert.equal(page.url(), branch + '#gallery')
  assert.deepEqual(await sections(), ['overview', 'gallery', 'tips'])
  assert.deepEqual(await page.locator('header > nav a').evaluateAll(nodes => nodes.map(a => a.href)),
    ['overview', 'gallery', 'tips'].map(id => branch + '#' + id))
  assert.equal(await href('main > .zs-back'), home + '#welcome')
  assert.equal(await href('#gallery .zs-children a'), branch + 'gallery/')
  const card = await href('#gallery a[data-zstro-part="card"]:has-text("港")')
  assert.equal(card, branch + '#gallery.' + encodeURIComponent('港'))
  await page.click('#gallery .zs-children a')
  assert.equal(page.url(), branch + 'gallery/')
  assert.deepEqual(await sections(), ['map'])
  assert.equal(await href('main > .zs-back'), branch + '#gallery')
  assert.equal(await href('#cross'), branch + '#overview')
  assert.equal(await href('#pin'), card)
  await page.click('#pin')
  assert.equal(page.url(), card)
  assert.equal(await page.innerText('[id="gallery.港"] h3'), '港')

  await page.click('main > .zs-back')
  await links.first().click()
  assert.equal(page.url(), branch + '#tips')
  await page.click('#tips summary')
  assert.ok(await page.getByText('Bring a camera.').isVisible())
  await page.click('#tips .zs-links a')
  assert.equal(page.url(), home + '#welcome')
})

test('custom views receive build errors identifying nonexistent link targets', t => {
  const { write, build } = walks(t)
  write('src/mod_map/card.astro', '<a href={Astro.props.hrefFor(...Astro.props.data.target)}>Pin</a>')
  write('src/map/data.yaml', { target: ['gallery', 'absent'] })
  assert.throws(build, /gallery.*absent|absent.*gallery/i)
  write('src/map/data.yaml', { target: ['missing-module'] })
  assert.throws(build, /missing-module/)
})

test('YAML actions reach localized sections and item bodies without scripting', async t => {
  const { root, write, build } = walks(t)
  write('astro.config.mjs', `import zstro from 'zstro'
export default { base: '/tour/', outDir: './dist/tour/', integrations: [zstro()] }`)
  write('src/welcome/data.yaml', { title: '{heading}', href: { module: 'gallery' }, label: '{harbor}' })
  write('src/notes/data.yaml', { title: '{notes}', href: { module: 'map' } })
  write('src/[gallery]/harbor.yaml', { title: '{harbor}', href: { module: 'gallery', item: '港 2' } })
  write('src/[gallery]/港 2.yaml', { title: 'Second stop' })
  for (const [id, href] of Object.entries({
    external: 'https://example.org/', relative: '../', fragment: '#gallery', unsafe: 'javascript:void(0)',
  })) write('src/[gallery]/' + id + '.yaml', { title: id, href })
  build()

  const { browser, url } = await preview(t, root, '/tour/')
  const page = await browser.newPage({ javaScriptEnabled: false })
  const home = url + 'fr/'
  await page.goto(home)
  const action = page.locator('#welcome .zs-action')
  assert.equal(await action.count(), 1)
  assert.match(await action.innerText(), /Le port/)
  await action.click()
  assert.equal(page.url(), home + 'welcome/#gallery')

  const card = page.locator('a[href="#gallery.harbor"]')
  assert.equal(await card.locator('a').count(), 0)
  await card.click()
  assert.equal(page.url(), home + 'welcome/#gallery.harbor')
  const next = page.locator('[id="gallery.harbor"] .zs-action')
  const item = '/tour/fr/welcome/#gallery.%E6%B8%AF~2'
  assert.equal(await next.getAttribute('href'), item)
  assert.ok((await next.innerText()).startsWith(item))
  await next.click()
  assert.equal(page.url(), new URL(item, home).href)
  assert.equal(await page.innerText('[id="gallery.港~2"] h3'), 'Second stop')

  const literals = await page.locator('#gallery .zs-action').evaluateAll(links =>
    links.map(link => link.getAttribute('href')))
  assert.deepEqual(literals.sort(), ['https://example.org/', '../', '#gallery', item].sort())
  await page.goto(home)
  await page.click('#notes summary')
  await page.click('#notes .zs-action')
  assert.equal(page.url(), home + 'welcome/gallery/#map')
})
