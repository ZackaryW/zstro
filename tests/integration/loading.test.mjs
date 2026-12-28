import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import sharp from 'sharp'
import { parse, stringify } from 'yaml'
import { chrome, install, project as repo, run, serve, startDev } from '../support.mjs'

function project(t) {
  const root = install('loading')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const put = (name, text) => {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  const zstro = (...args) => run(root, process.execPath, [cli, ...args])
  const dist = join(root, 'dist')
  const html = file => readFileSync(join(dist, file), 'utf8')
  return { root, cli, put, zstro, dist, html }
}

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'

test('standard and local views share image policy without requesting module resources', t => {
  const { put, zstro, dist, html } = project(t)
  for (const file of ['welcome/a', 'welcome/b', '[plants]/sprout', 'note/a']) put('src/' + file + '.svg', svg)
  put('src/mod_note/card.astro', '<img src={Astro.props.images[0]} loading={Astro.props.module.loading.images}/>')
  const site = 'version: 1\nsources: [src]\nmodules:\n  welcome: std/hero\n  plants: std/gallery\n'
  const hints = () => [...html('index.html').matchAll(/<img [^>]*loading="([^"]+)"/g)].map(match => match[1])
  put('zstro.yaml', site + '  note: {template: local, loading: {images: lazy}}\n')
  zstro('build')
  assert.deepEqual(hints(), ['eager', 'lazy', 'lazy', 'lazy', 'lazy'])
  assert.equal(html('index.html').match(/rel="preload"/g)?.length, 1)
  put('zstro.yaml', site.replace('std/hero', '{template: std/hero, loading: {images: lazy}}') +
    '  note: local\nloading: {images: eager}\n')
  for (const command of ['check', 'inspect']) assert.ok(JSON.parse(zstro(command, '--json')).valid)
  zstro('build')
  assert.deepEqual(hints(), ['lazy', 'lazy', 'eager', 'eager', 'eager'])
  assert.doesNotMatch(html('index.html'), /rel="preload"/)
  assert.ok(!readdirSync(dist).includes('_zstro'))
  assert.doesNotMatch(html('index.html'), /data-zstro-src|data-zstro-loader/)
})

test('standard images reserve their oriented dimensions and tolerate unreadable files', async t => {
  const { put, zstro, dist } = project(t)
  put('zstro.yaml', 'version: 1\nsources: [src]\nmodules:\n  plants: std/gallery\n')
  put('src/[plants]/drawing.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"/>')
  const jpeg = await sharp({ create: { width: 50, height: 30, channels: 3, background: '#024' } })
    .withMetadata({ orientation: 6 }).jpeg().toBuffer()
  put('src/[plants]/portrait.jpg', jpeg)
  put('src/[plants]/unreadable.png', 'invalid')
  zstro('build')
  const { page, url } = await preview(t, dist)
  await page.goto(url)
  for (const [ext, width, height] of [['svg', '90', '60'], ['jpg', '30', '50'], ['png', null, null]]) {
    const images = page.locator('img[src$=".' + ext + '"]')
    assert.equal(await images.count(), 2)
    for (const image of await images.all()) {
      assert.equal(await image.getAttribute('width'), width)
      assert.equal(await image.getAttribute('height'), height)
      // Lazy images outside the viewport can legitimately remain pending.
      await image.scrollIntoViewIfNeeded()
      await image.evaluate(img => img.decode().catch(() => {}))
      assert.equal(await image.evaluate(img => img.complete && img.naturalWidth > 0), ext !== 'png')
    }
  }
  await page.waitForFunction(() => !document.querySelector('img[data-zstro-pending]'))
})

function guide(t) {
  const site = project(t)
  const { root, put } = site
  put('astro.config.mjs', `import zstro from 'zstro'
export default { base: '/tour/', outDir: './dist/tour/', integrations: [zstro()] }`)
  put('zstro.yaml', `version: 1
sources: [src]
localization:
  default: en
  locales: { en: { label: English }, fr: { label: Français } }
modules:
  guide: { template: std/hero, entry: stops }
  overview: { template: std/article, parent: guide }
  stops: { template: std/gallery, parent: guide, loading: { modules: lazy, images: eager } }
  details: { template: std/article, parent: guide, loading: { modules: lazy } }
  tips: { template: std/contact, parent: guide }
`)
  put('locale.yaml', `en: {ui.languageMenu: Language, ui.retry: Retry, harbor: Harbor, text: A long walk}
fr: {ui.languageMenu: Langue, ui.retry: Réessayer, harbor: Port, text: Promenade}`)
  put('src/overview/data.yaml', 'title: Welcome')
  put('src/[stops]/a.yaml', 'title: First')
  put('src/[stops]/港 2.yaml', 'title: "{harbor}"\nbody: "{text}"\nhref: {module: tips}\nlabel: Go')
  put('src/[stops]/港 2.svg', svg)
  put('src/details/data.yaml', 'title: Details\nbody: "{text}"\nhref: ./map.pdf\nlabel: Map')
  put('src/tips/data.yaml', 'title: Tips')
  const build = () => run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
  return { ...site, build }
}

async function preview(t, dist, options) {
  const server = await serve(dist)
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage(options)
  page.setDefaultTimeout(5000)
  return { browser, page, url: server.url }
}

const target = '#stops.%E6%B8%AF~2'

test('localized static resources preserve native item links without scripting', async t => {
  const { build, dist, html } = guide(t)
  build()
  const initial = html('tour/fr/guide/index.html')
  assert.doesNotMatch(initial, /Promenade|data-zstro-part="body"/)
  assert.match(initial, /Welcome[\s\S]*id="stops"[\s\S]*id="details"[\s\S]*Tips/)
  const resources = [...initial.matchAll(/data-zstro-src="([^"]+)"/g)].map(m => m[1])
  assert.equal(new Set(resources).size, 2)
  for (const src of resources) {
    assert.ok(src.startsWith('/tour/_zstro/modules/'))
    const item = html(src + 'index.html')
    assert.match(item, /Promenade/)
    assert.doesNotMatch(item, /data-zstro-fallback|\.yaml/)
  }
  const pages = readdirSync(dist, { recursive: true }).filter(name => name.endsWith('.html'))
  assert.equal(pages.filter(name => !name.includes(join('_zstro', 'modules'))).length, 5)
  assert.equal(pages.length, 9)
  const { page, url } = await preview(t, dist, { javaScriptEnabled: false })
  const parent = url + '/tour/fr/guide/'
  await page.goto(parent + target)
  const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id))
  assert.equal(new Set(ids).size, ids.length)
  const link = page.locator('a[id="stops.港~2"]')
  assert.equal(await link.getAttribute('href'), resources[0] + target)
  await link.click()
  const body = page.locator('article[id="stops.港~2"]')
  assert.equal(await body.locator('h3').innerText(), 'Port')
  const image = body.locator('img')
  assert.equal(await image.getAttribute('loading'), 'eager')
  assert.ok((await image.evaluate(async img => { await img.decode(); return img.src })).startsWith(url + '/tour/'))
  await body.locator('.zs-action').click()
  assert.equal(page.url(), parent + '#tips')
  await page.locator('#details a').first().click()
  assert.equal(await page.locator('.zs-action').evaluate(a => a.href), parent + 'map.pdf')
  await page.locator('main > .zs-back').click()
  assert.equal(page.url(), parent + '#details')
  await page.locator('header a[href="#tips"]').first().focus()
  await page.keyboard.press('Enter')
  assert.equal(page.url(), parent + '#tips')
})

test('development serves updated fragments and host-controlled builds omit them', async t => {
  const { root, cli, put, dist, build } = guide(t)
  put('src/details/data.yaml', 'title: Original\nbody: "{blurb}"')
  put('src/details/locale.yaml', 'en: {blurb: Missing in French}')
  const dev = await startDev(root, cli)
  try {
    const page = await (await fetch(dev.url + '/fr/guide/')).text()
    const src = [...page.matchAll(/data-zstro-src="([^"]+)"/g)][1]?.[1]
    assert.ok(src, 'Details is deferred')
    const read = async () => (await fetch(dev.url + src)).text()
    assert.match(await read(), /Original[\s\S]+data-zstro-fallback/)
    put('src/details/data.yaml', 'title: Replacement')
    for (let i = 0; i < 40 && !(await read()).includes('Replacement'); i++) await delay(100)
    assert.match(await read(), /Replacement/)
  } finally {
    dev.child.kill()
  }
  put('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ routes: false })] }`)
  put('src/pages/index.astro', `---
import { plans } from 'virtual:zstro'
---
<p>{plans.fr.modules.stops.items.length}</p>`)
  build()
  assert.ok(!readdirSync(dist).includes('_zstro'))
  assert.match(readFileSync(join(dist, 'index.html'), 'utf8'), /<p>2<\/p>/)
})

async function visible(page, id) {
  await page.waitForFunction(id => {
    const element = document.getElementById(id)
    if (!element || element.tagName === 'A' || element.hasAttribute('data-zstro-src')) return false
    const { top, bottom } = element.getBoundingClientRect()
    const header = document.querySelector('.zs-header').getBoundingClientRect().bottom
    return top < innerHeight && bottom > header && top >= header - 1
  }, id)
}

test('lazy navigation prioritizes the requested item, keeps history and permits recovery', async t => {
  const { put, build, dist } = guide(t)
  put('src/styling_global/scroll.css', `
    #overview { min-height: 210vh }
    #stops article { min-height: 110vh }
    #details .zs-content { min-height: 130vh }
    #tips { padding-block: 1rem }
  `)
  build()
  const { page, browser, url } = await preview(t, dist)
  const fr = url + '/tour/fr/guide/?mode=day'
  const en = url + '/tour/en/guide/?mode=day'
  const pattern = '**/_zstro/modules/**'
  const requests = []
  page.on('request', req => { if (req.url().includes('/_zstro/')) requests.push(req.url()) })

  await t.test('a direct item link wins, then language and history keep that target', async () => {
    await page.goto(fr + target)
    await visible(page, 'stops.港~2')
    assert.equal(page.url(), fr + target)
    assert.match(requests[0], /\/fr\/guide\/1-stops\//)
    assert.equal(requests.filter(r => r.includes('-stops/')).length, 1)
    await page.click('.zs-language summary')
    await page.click('.zs-language a[lang="en"]')
    await visible(page, 'stops.港~2')
    assert.equal(page.url(), en + target)
    await page.goBack()
    await visible(page, 'stops.港~2')
    assert.equal(page.url(), fr + target)
    await page.goForward()
    await visible(page, 'stops.港~2')
    assert.equal(page.url(), en + target)
  })

  await t.test('keyboard and visibility share a request, malformed or mismatched HTML can be retried', async () => {
    const p = await browser.newPage()
    p.setDefaultTimeout(5000)
    let count = 0
    await p.route(pattern, async route => {
      if (!route.request().url().includes('-stops/')) return route.continue()
      count++
      if (count === 1) return route.fulfill({ contentType: 'text/html', body: '<main>oops</main>' })
      if (count === 2) return route.fulfill({ response: await route.fetch({ url: route.request().url().replace('/fr/', '/en/') }) })
      await route.continue()
    })
    await p.goto(fr)
    assert.equal(count, 0)
    await p.locator('header a[href="#stops"]').first().focus()
    await p.keyboard.press('Enter')
    const retry = p.getByRole('button', { name: 'Réessayer' })
    await retry.waitFor()
    assert.equal(count, 1)
    assert.equal(await p.locator('#stops a[id]').count(), 2)
    await retry.focus()
    await p.keyboard.press('Enter')
    await retry.waitFor()
    await p.waitForFunction(() => !document.querySelector('#stops[aria-busy=true]') &&
      document.querySelector('#stops button:not(:disabled)'))
    assert.equal(count, 2)
    assert.equal(await p.locator('#stops article').count(), 0)
    await retry.click()
    await visible(p, 'stops')
    assert.equal(count, 3)
    assert.equal(await p.locator('#stops article').count(), 2)
    assert.equal(await p.evaluate(() => document.activeElement.id), 'stops')
    await p.close()
  })

  await t.test('on a narrow screen a slow preceding section cannot pull the reader back', async () => {
    const p = await browser.newPage({ viewport: { width: 390, height: 660 } })
    p.setDefaultTimeout(5000)
    const gate = Promise.withResolvers()
    let stops = 0
    await p.route(pattern, async route => {
      if (route.request().url().includes('-stops/')) {
        stops++
        await gate.promise
      }
      await route.continue()
    })
    // Let the observer request the preceding section before scrolling out of range.
    const pendingStops = p.waitForRequest(req => req.url().includes('-stops/'))
    await p.goto(fr + '#details')
    await visible(p, 'details')
    await pendingStops
    const skeleton = () => p.locator('#stops').evaluate(el => getComputedStyle(el, '::after').content)
    assert.equal(await skeleton(), '""')
    const length = await p.evaluate(() => history.length)
    await p.keyboard.press('End')
    await p.waitForFunction(() => location.hash === '#tips')
    const y = await p.locator('#tips').evaluate(node => node.getBoundingClientRect().top)
    gate.resolve()
    await p.locator('#stops article').first().waitFor({ state: 'attached' })
    assert.equal(await skeleton(), 'none')
    await p.waitForFunction(expected => Math.abs(document.getElementById('tips').getBoundingClientRect().top - expected) < 2, y)
    assert.equal(p.url(), fr + '#tips')
    await p.keyboard.press('Home')
    await p.waitForFunction(() => location.hash === '#overview')
    await p.keyboard.press('End')
    await p.waitForFunction(() => location.hash === '#tips')
    assert.equal(stops, 1)
    assert.equal(await p.evaluate(() => history.length), length)
    await p.close()
  })
})

test('deferred dialogs and debug warnings initialize after insertion', async t => {
  const { root, put, zstro, dist } = guide(t)
  const yaml = file => parse(readFileSync(join(root, file), 'utf8'))
  const site = yaml('zstro.yaml')
  site.modules.notes = { template: 'std/modal', parent: 'guide', loading: { modules: 'lazy' } }
  put('zstro.yaml', stringify(site))
  const messages = yaml('locale.yaml')
  messages.en['ui.close'] = 'Close'
  messages.fr['ui.close'] = 'Fermer'
  messages.en.explanation = 'A note for readers'
  put('locale.yaml', stringify(messages))
  put('src/notes/data.yaml', 'title: Notes\nbody: "{explanation}"')
  zstro('build', '--debug')
  const { page, url } = await preview(t, dist)
  await page.goto(url + '/fr/guide/#notes')
  const trigger = page.locator('#notes summary')
  await trigger.waitFor()
  await t.test('click once and Escape returns focus', async () => {
    await trigger.click()
    const dialog = page.locator('#notes dialog')
    await dialog.waitFor()
    assert.equal(await dialog.getByRole('button', { name: 'Fermer' }).count(), 1)
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.ok(await trigger.evaluate(node => document.activeElement === node))
  })
  await t.test('the late warning works exactly once per field and stays out of production', async () => {
    const warning = page.locator('#notes .zs-warning')
    assert.equal(await warning.count(), 1)
    if (!(await page.locator('#notes dialog').isVisible())) await trigger.click()
    await warning.focus()
    assert.match(await page.innerText('[role=tooltip]'), /explanation/)
    await page.keyboard.press('Escape')
    assert.ok(await warning.evaluate(node => document.activeElement === node))
    await page.keyboard.press('Escape')
    zstro('build')
    // Navigating to the same fragment would reuse the live debug DOM.
    await page.reload()
    await page.locator('#notes summary').waitFor()
    assert.equal(await page.locator('.zs-warning, [data-zstro-fallback]').count(), 0)
  })
})

for (const [example, id, path] of [
  ['gallery', 'plants', '/introduction/'],
  ['walks', 'gallery', '/en/welcome/'],
]) {
  test('deferred controls retain scoped presentation in ' + example, async t => {
    const { root, put, zstro, dist } = project(t)
    cpSync(join(repo, 'examples', example), root, {
      recursive: true,
      filter: file => !['.astro', 'dist', 'node_modules'].includes(basename(file)),
    })
    const content = file => readFileSync(join(root, file), 'utf8')
    const config = parse(content('zstro.yaml'))
    config.modules[id].loading = { modules: 'lazy' }
    // Move the demo's startup script into a custom element registered by an
    // eager sibling, and leave its controls and card markup in the lazy index.
    const index = 'src/mod_' + id + '/index.astro'
    const [markup, script] = content(index).split('<script>')
    put(index, markup + '<demo-controls></demo-controls>')
    config.modules.controls = { template: 'local', parent: config.modules[id].parent }
    put('src/mod_controls/card.astro', `<script>
      customElements.define('demo-controls', class extends HTMLElement {
        connectedCallback() {
          ${script.split('</script>')[0]}
        }
      })
    </script>`)
    put('zstro.yaml', stringify(config))
    if (example === 'walks') {
      const messages = parse(content('locale.yaml'))
      for (const language of Object.values(messages)) language['ui.retry'] = 'Retry'
      put('locale.yaml', stringify(messages))
    }
    zstro('build')
    const { page, url } = await preview(t, dist, { viewport: { width: 680, height: 650 } })
    await page.goto(url + path + '#' + id)
    const section = page.locator('#' + id)
    await section.locator('article').first().waitFor({ state: 'attached' })
    if (example === 'gallery') {
      assert.equal(await section.evaluate(el => getComputedStyle(el).getPropertyValue('--garden-accent').trim()), '#b44b28')
      await page.getByRole('button', { name: 'Full sun' }).click()
      assert.equal(await section.locator('[data-zstro-part=card]:visible').count(), 3)
    } else {
      const next = section.locator('.stop-controls button').last()
      await next.click()
      await page.waitForFunction(() => document.getElementById('stops').scrollLeft > 0)
    }
  })
}
