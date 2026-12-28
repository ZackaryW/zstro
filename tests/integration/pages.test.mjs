import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { parse, stringify } from 'yaml'
import { chrome, install, project, run, serve, startDev } from '../support.mjs'

const unicode = '#stops.%E6%B8%AF~2'
const stops = ['stops.harbor', 'stops.market', 'stops.港~2']
const labels = ['Port', 'Marché', 'Quai deux']
const section = (page, id) => page.locator('main > section[id="' + id + '"]')

function example(root) {
  cpSync(join(project, 'examples/pages'), root, {
    recursive: true,
    filter: file => !['node_modules', 'dist', '.astro'].includes(basename(file)),
  })
  const read = file => parse(readFileSync(join(root, file), 'utf8'))
  const write = (file, value) => {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, typeof value === 'string' ? value : stringify(value))
  }
  const site = read('zstro.yaml')
  site.localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
  write('locale.yaml', {
    en: { 'ui.languageMenu': 'Language', 'ui.close': 'Close', 'ui.retry': 'Retry', port: 'Harbor',
      market: 'Market', quay: 'Second pier', walk: 'Follow the green path.' },
    fr: { 'ui.languageMenu': 'Langue', 'ui.close': 'Fermer', 'ui.retry': 'Réessayer',
      port: labels[0], market: labels[1], quay: labels[2] },
  })
  const harbor = 'src/[stops]/harbor.yaml'
  const market = 'src/[stops]/market.yaml'
  write(harbor, { ...read(harbor), title: '{port}', href: './map.pdf', label: 'Map' })
  // A missing translation on only one record exercises fallback ownership in dev.
  write(market, { ...read(market), title: '{market}', body: '{walk}' })
  write('src/[stops]/港 2.yaml', { order: 40, title: '{quay}', body: 'Pier number two.' })
  write('src/styling_stops/scroll.css', ':scope { min-height: 140vh; --stop-color: teal }')

  site.pages.views = ['panels[]', 'signs[east]', 'signs[west]', 'notes[]']
  Object.assign(site.modules, { panels: 'std/hero', signs: 'local', notes: 'std/modal' })
  for (const [i, name] of ['east', 'west'].entries()) {
    const title = i ? '{market}' : '{port}'
    const image = join(root, 'src/[stops]', i ? 'market.svg' : 'harbor.svg')
    write('src/[panels]/' + name + '.yaml', { title })
    const panel = join(root, 'src/[panels]', name)
    mkdirSync(panel)
    cpSync(image, panel + '.svg')
    cpSync(image, join(panel, 'second.svg'))
    write('src/[signs]/' + name + '.yaml', { title, order: 2 - i })
    cpSync(image, join(root, 'src/[signs]', name + '.svg'))
    write('src/[notes]/' + name + '.yaml', { title, body: 'Story ' + name })
  }
  write('src/mod_signs/card.astro', `---
const { module: mod, placement, data, images, id, item, itemsFor, hrefFor } = Astro.props
if (mod.items.length || item || mod.id !== 'signs' || id !== placement.anchor) throw Error('Expected one sign')
---
<button id={'read-' + id} data-page={placement.page} data-record={placement.item}>{data.title}</button>
<img src={images[0]} alt="" />
<p>{itemsFor('signs').map(record => record.data.title).join(' / ')}</p>
<a href={hrefFor('stops', 'harbor', 'tour')}>Port</a>
<a href={hrefFor('stops', '港 2', 'tour')}>Quai</a>`)
  write('src/mod_notes/body.astro', '<p data-story={Astro.props.placement.anchor}>{Astro.props.data.body}</p>')
  write('zstro.yaml', site)
  write('astro.config.mjs', `import zstro from 'zstro'
export default { base: '/demo/', outDir: './dist/demo/', integrations: [zstro()] }`)
  return { site, write }
}

async function presentations(browser, base) {
  const page = await browser.newPage()
  await page.goto(base + 'fr/views/')
  const panels = page.locator('[data-zstro-module="panels"] .zs-hero')
  assert.deepEqual(await panels.locator('h2').allTextContents(), labels.slice(0, 2))
  assert.deepEqual(await panels.locator('img').evaluateAll(nodes => nodes.map(n => n.loading)),
    ['eager', 'lazy', 'eager', 'lazy'])
  const signs = page.locator('[data-zstro-module="signs"]')
  assert.deepEqual(await signs.locator('button').evaluateAll(nodes => nodes.map(n =>
    [n.id, n.dataset.page, n.dataset.record, n.textContent])), [
    ['read-signs.east', 'views', 'east', 'Port'], ['read-signs.west', 'views', 'west', 'Marché'],
  ])
  assert.deepEqual(await signs.locator('p').allTextContents(), ['Marché / Port', 'Marché / Port'])
  assert.deepEqual(await signs.first().locator('a').evaluateAll(links => links.map(a => a.href)),
    [base + 'fr/tour/#stops.harbor', base + 'fr/tour/' + unicode])
  const images = await signs.locator('img').evaluateAll(async nodes =>
    Promise.all(nodes.map(async img => { await img.decode(); return img.src })))
  assert.equal(new Set(images).size, 2)
  assert.ok(images.every(src => src.startsWith(base)))

  const native = await browser.newPage({ javaScriptEnabled: false })
  await native.goto(base + 'fr/views/')
  for (const name of ['east', 'west']) {
    const id = 'notes.' + name
    const story = section(page, id)
    const trigger = story.locator('summary')
    await trigger.click()
    const dialog = story.locator('dialog[open]')
    await dialog.waitFor()
    assert.equal(await dialog.locator('[data-story="' + id + '"]').innerText(), 'Story ' + name)
    await page.keyboard.press('Escape')
    await page.waitForFunction(id => document.activeElement === document.getElementById(id).querySelector('summary'), id)
    const disclosure = section(native, id).locator('details')
    await disclosure.locator('summary').click()
    assert.equal(await disclosure.locator('article:visible').innerText(), 'Story ' + name)
  }
  await native.close()
  await page.close()
}

async function active(page, hash, label) {
  await page.waitForFunction(hash => location.hash === hash &&
    document.querySelector('.zs-header > nav a[aria-current="location"]')?.hash === hash, hash)
  assert.equal(await page.locator('.zs-header > nav a[aria-current="location"]').innerText(), label)
}

async function navigation(browser, base) {
  const page = await browser.newPage()
  await page.goto(base + 'fr/')
  assert.equal(await page.locator('#welcome .zs-action').evaluate(a => a.href), base + 'fr/tour/#stops.harbor')
  await page.goto(base + 'fr/guide/')
  assert.deepEqual(await page.locator('#stops [data-zstro-part="body"]').evaluateAll(nodes => nodes.map(n => n.id)), stops)
  assert.equal(await page.locator('#stops .zs-index a').count(), 3)

  const tour = 'tour/?view=all'
  await page.goto(base + 'en/' + tour + unicode)
  await active(page, unicode, 'Second pier')
  await page.locator('.zs-language summary').click()
  await page.locator('header a[hreflang="fr"]').click()
  const french = base + 'fr/' + tour
  await page.waitForURL(french + unicode)
  await active(page, unicode, labels[2])
  const records = page.locator('main > section[data-zstro-module="stops"]')
  assert.deepEqual(await records.evaluateAll(nodes => nodes.map(n => n.id)), stops)
  assert.deepEqual(await records.locator('h2').allTextContents(), labels)
  assert.equal(await records.locator('.zs-index, .zs-back, [data-zstro-part="body"]').count(), 0)
  assert.equal(await page.locator('[id="stops.港~2"]').count(), 1)
  assert.equal(await page.locator('[data-zstro-fallback], .zs-warning').count(), 0)

  const length = await records.last().evaluate(node => {
    history.replaceState({ test: 'walk' }, '')
    node.tabIndex = -1
    node.focus({ preventScroll: true })
    return history.length
  })
  await page.mouse.move(250, 350)
  await page.mouse.wheel(0, -320)
  await active(page, '#stops.market', labels[1])
  assert.equal(page.url(), french + '#stops.market')
  assert.deepEqual(await page.evaluate(() => [history.length, history.state.test, document.activeElement.id]),
    [length, 'walk', stops[2]])
  await page.goBack()
  await active(page, unicode, 'Second pier')
  await page.goForward()
  await active(page, '#stops.market', labels[1])
  await page.close()
}

async function deferred(browser, base, debug) {
  const native = await browser.newPage({ javaScriptEnabled: false })
  const tour = base + 'fr/tour/'
  await native.goto(tour + '#stops.harbor')
  const placeholders = native.locator('main > section[data-zstro-src]')
  const sources = await placeholders.evaluateAll(nodes => nodes.map(n => n.dataset.zstroSrc))
  assert.equal(sources.length, 3)
  assert.equal(new Set(sources).size, 3)
  assert.deepEqual(await placeholders.locator('a').allTextContents(), labels)
  assert.equal(await placeholders.locator('article, img, [data-zstro-item]').count(), 0)
  const urls = sources.map(src => new URL(src, tour).href)
  assert.ok(urls.every(url => url.startsWith(base + '_zstro/modules/')))
  await section(native, stops[0]).locator('a').click()
  assert.equal(native.url(), urls[0])
  assert.equal(await native.locator('main section h2').innerText(), labels[0])
  assert.equal(await native.locator('main section img').count(), 1)
  assert.equal(await native.locator('main section .zs-action').evaluate(a => a.href), tour + 'map.pdf')
  await native.locator('main > .zs-back').click()
  assert.equal(native.url(), tour + '#stops.harbor')
  await native.close()

  const page = await browser.newPage()
  let attempts = 0
  const requests = []
  page.on('request', req => { if (urls.includes(req.url())) requests.push(req.url()) })
  // Keep the expected resource envelope but return Harbor's section for Market.
  // Checking the resource URL alone cannot protect two records of the same module.
  const harbor = await (await fetch(urls[0])).text()
  const envelope = src => 'data-zstro-resource="' + src + '"'
  assert.ok(harbor.includes(envelope(sources[0])))
  await page.route(urls[1], route => ++attempts === 1
    ? route.fulfill({ contentType: 'text/html; charset=utf-8',
      body: harbor.replace(envelope(sources[0]), envelope(sources[1])) })
    : route.continue())
  await page.goto(tour + '#stops.market')
  const market = section(page, stops[1])
  const retry = market.getByRole('button', { name: 'Réessayer' })
  await retry.waitFor()
  assert.equal(requests[0], urls[1])
  assert.equal(await market.locator('article').count(), 0)
  assert.equal(await market.locator('a').innerText(), labels[1])
  await retry.focus()
  await page.keyboard.press('Enter')
  await market.locator('article').waitFor()
  assert.equal(attempts, 2)
  assert.equal(await market.locator('h2').innerText(), labels[1])
  assert.match(await market.innerText(), /Follow the green path/)
  assert.equal(await market.evaluate(n => getComputedStyle(n).getPropertyValue('--stop-color').trim()), 'teal')
  assert.equal(await page.evaluate(() => document.activeElement.id), stops[1])
  await active(page, '#stops.market', labels[1])
  if (debug) {
    const warning = market.getByRole('button', { name: /warning for body/i })
    await warning.focus()
    assert.match(await page.getByRole('tooltip').innerText(), /walk.*market.*body/)
    await page.keyboard.press('Escape')
  } else {
    assert.equal(await market.locator('[data-zstro-fallback], .zs-warning').count(), 0)
  }
  await page.locator('.zs-header > nav a[href="' + unicode + '"]').click()
  await section(page, stops[2]).locator('article').waitFor()
  await active(page, unicode, labels[2])
  assert.match(await section(page, stops[2]).innerText(), /Pier number two/)
  assert.equal(await market.locator('h2').innerText(), labels[1])
  await page.close()
}

function host(root, write, build) {
  write('astro.config.mjs', `import zstro from 'zstro'
export default { outDir: './host/', integrations: [zstro({ routes: false })] }`)
  write('src/pages/itinerary.astro', `---
import { plans, templates } from 'virtual:zstro'
const site = plans.fr
const { modules, pages } = site
const Welcome = templates.welcome.card
function hrefFor(moduleId, itemId, pageId) {
  if (pageId !== 'tour') throw Error('Missing tour destination')
  return '/itinerary/#' + moduleId + '.' + itemId
}
---
<main>
  <Welcome module={modules.welcome} data={modules.welcome.data} images={[]} {hrefFor} />
  {pages.tour.sections.map(placement => {
    const source = modules[placement.module]
    const record = placement.item === null ? source : source.items.find(entry => entry.id === placement.item)
    const Card = templates[source.id].card
    const mod = { ...source, ...record, id: source.id, items: [] }
    return <section id={placement.anchor}><Card module={mod} data={mod.data} images={mod.images} {placement} {hrefFor} /></section>
  })}
  <p>{modules.stops.items.map(record => record.data.title).join(' / ')}</p>
</main>`)
  build()
  const dist = join(root, 'host')
  const documents = readdirSync(dist, { recursive: true }).filter(file => file.endsWith('.html'))
  assert.deepEqual(documents, [join('itinerary', 'index.html')])
  const html = readFileSync(join(dist, documents[0]), 'utf8')
  assert.doesNotMatch(html, /<script|<nav|<header|data-zstro-(sections|loader|src)|_zstro\/modules/)
  assert.match(html, /href="\/itinerary\/#stops\.harbor"/)
  assert.deepEqual([...html.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]), [...stops, 'contact'])
  assert.ok(html.includes('Port / Marché / Quai deux'))
  assert.equal((html.match(/<img /g) ?? []).length, 2)
}

test('a packed consumer composes localized records from the pages example', async t => {
  const root = install('explicit-pages')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { site, write } = example(root)
  const build = () => run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
  build()
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const base = server.url + '/demo/'
  const browser = await chrome()
  try {
    await t.test('single-section views preserve overrides, collections, image hints and modals',
      () => presentations(browser, base))
    await t.test('navigation and language switching follow the encoded record under a base path',
      () => navigation(browser, base))

    site.modules.stops = { template: 'std/gallery', loading: { modules: 'lazy' } }
    write('zstro.yaml', site)
    build()
    await t.test('static record resources load independently with native fallback and retry',
      () => deferred(browser, base, false))

    const dev = await startDev(root, join(root, 'node_modules/zstro/dist/cli.js'))
    try {
      await t.test('development preserves isolated resources and the selected record’s warning',
        () => deferred(browser, dev.url + '/', true))
    } finally {
      if (dev.child.exitCode === null && dev.child.signalCode === null) {
        const closed = once(dev.child, 'close')
        dev.child.kill()
        await closed
      }
    }
  } finally {
    await browser.close()
  }
  await t.test('a host controls the French itinerary, links and loading', () => host(root, write, build))
})
