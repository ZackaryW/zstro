import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { chrome, install, run, serve, startDev } from '../support.mjs'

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
  put('zstro.yaml', site.replace('std/hero', '{template: std/hero, loading: {images: lazy}}') +
    '  note: local\nloading: {images: eager}\n')
  for (const command of ['check', 'inspect']) assert.ok(JSON.parse(zstro(command, '--json')).valid)
  zstro('build')
  assert.deepEqual(hints(), ['lazy', 'lazy', 'eager', 'eager', 'eager'])
  assert.ok(!readdirSync(dist).includes('_zstro'))
  assert.doesNotMatch(html('index.html'), /data-zstro-src|data-zstro-loader/)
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
  assert.equal(pages.filter(name => !name.includes('_zstro/')).length, 5)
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
