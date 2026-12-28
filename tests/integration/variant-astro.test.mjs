import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { parse, stringify } from 'yaml'
import { chrome, install, project, run, serve, startDev } from '../support.mjs'

function tour(html) {
  const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? ''
  return {
    anchors: [...html.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]),
    links: [...nav.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(m => [m[1], m[2].trim()]),
  }
}

async function preview(root, cli, variant, check) {
  const { url, child } = await startDev(root, cli, ['--variant', variant])
  try {
    // Editing zstro.yaml restarts Astro. A record edit refreshes the virtual module in place.
    async function read(path = '/tour/', until = () => true) {
      const deadline = Date.now() + 15_000
      do {
        const html = await fetch(url + path, { signal: AbortSignal.timeout(3000) })
          .then(response => response.ok && response.text()).catch(() => null)
        if (html && until(html)) return html
        await delay(100)
      } while (Date.now() < deadline)
      assert.fail('No refreshed ' + variant + ' preview for ' + path)
    }
    return await check(read)
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close')
      child.kill()
      await closed
    }
  }
}

test('packed Astro integrations select one Waterfront variant per invocation', async t => {
  const root = install('waterfront-variants')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples/pages'), root, {
    recursive: true,
    filter: file => !['node_modules', 'dist', '.astro'].includes(basename(file)),
  })
  const read = file => readFileSync(join(root, file), 'utf8')
  const write = (file, text) => writeFileSync(join(root, file), text)
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  const site = parse(read('zstro.yaml'))
  site.modules.stops = { template: 'std/gallery', loading: { modules: 'lazy' } }

  await t.test('short keeps its own resources, links and edited records across both reloads', async () => {
    const copy = structuredClone(site)
    write('zstro.yaml', stringify(copy))
    const source = html => html.match(/data-zstro-src="([^"]+)"/)?.[1]
    const full = await preview(root, cli, 'default', async get => {
      const html = await get()
      assert.deepEqual(tour(html).anchors, ['stops.harbor', 'stops.market', 'contact'])
      return source(html)
    })
    assert.ok(full)
    const edited = await preview(root, cli, 'short', async get => {
      const html = await get()
      assert.deepEqual(tour(html).anchors, ['stops.harbor', 'contact'])
      assert.ok(source(html))
      assert.notEqual(source(html), full, 'same page, module and ordinal in two variants')
      const selectors = copy.pages.tour
      selectors.unshift(selectors.pop())
      write('zstro.yaml', stringify(copy))
      const moved = await get('/tour/', page => tour(page).anchors[0] === 'contact')
      assert.deepEqual(tour(moved).anchors, ['contact', 'stops.harbor'])
      const harbor = 'src/[stops]/harbor.yaml'
      const record = { ...parse(read(harbor)), title: 'Evening harbor', body: 'Meet by the stairs.' }
      write(harbor, stringify(record))
      const refreshed = await get('/tour/', page => page.includes('Evening harbor'))
      assert.deepEqual(tour(refreshed), {
        anchors: ['contact', 'stops.harbor'],
        links: [['#contact', 'Walk with us'], ['#stops.harbor', record.title]],
      })
      const src = source(refreshed)
      assert.ok(src)
      assert.equal(src, source(moved), 'record edits retain the preview resource URL')
      const resource = await get(src)
      assert.ok(resource.includes('data-zstro-resource="' + src + '"'))
      assert.ok(resource.includes(record.body))
      return { page: tour(refreshed), harbor, record }
    })
    run(root, process.execPath, [cli, 'build', '--variant', 'short'])
    const built = read('dist/tour/index.html')
    assert.deepEqual(tour(built), edited.page)
    assert.ok(read('dist' + source(built) + 'index.html').includes(edited.record.body))
    assert.equal(read('zstro.yaml'), stringify(copy))
    assert.equal(read(edited.harbor), stringify(edited.record))
  })

  await t.test('short publishes the ordered language subset under a base and keeps the selected stop', async t => {
    const copy = structuredClone(site)
    copy.localization = {
      default: 'en',
      locales: { en: { label: 'English' }, 'pt-BR': { label: 'Português' }, fr: { label: 'Français' } },
    }
    copy.variants.short.locales = ['fr', 'pt-BR']
    write('zstro.yaml', stringify(copy))
    write('locale.yaml', stringify({
      en: { 'ui.languageMenu': 'Language', 'ui.retry': 'Retry' },
      fr: { 'ui.languageMenu': 'Langue', 'ui.retry': 'Réessayer' },
      'pt-BR': { 'ui.languageMenu': 'Idioma', 'ui.retry': 'Tentar novamente' },
    }))
    write('astro.config.mjs', `import zstro from 'zstro'
export default { base: '/demo/', outDir: './preview/demo/', integrations: [zstro({ variant: 'short' })] }`)
    run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
    const out = 'preview/demo'
    for (const file of readdirSync(join(root, out), { recursive: true }).filter(file => file.endsWith('.html'))) {
      assert.doesNotMatch(file, /(^|[\\/])en[\\/]/)
      assert.doesNotMatch(read(join(out, file)), /lang="en"|(?:href|data-zstro-src)="[^"]*\/en\//)
    }
    const server = await serve(join(root, 'preview'))
    t.after(server.close)
    const browser = await chrome()
    t.after(() => browser.close())
    const base = server.url + '/demo/'
    const native = await browser.newPage({ javaScriptEnabled: false })
    await native.goto(base)
    assert.deepEqual(await native.locator('main a').evaluateAll(links => links.map(a => [a.hreflang, a.href])),
      [['fr', base + 'fr/'], ['pt-BR', base + 'pt-br/']])
    await native.close()

    const page = await browser.newPage({ locale: 'en-US' })
    page.setDefaultTimeout(5000)
    await page.goto(base, { waitUntil: 'commit' })
    await page.waitForURL(base + 'fr/')
    const suffix = '/tour/?day=1#stops.harbor'
    await page.goto(base + 'fr' + suffix)
    for (const lang of ['fr', 'pt-BR']) {
      if (lang === 'pt-BR') {
        await page.locator('.zs-language summary').click()
        await page.locator('header a[hreflang="pt-BR"]').click()
        await page.waitForURL(base + 'pt-br' + suffix)
      }
      assert.equal(await page.getAttribute('html', 'lang'), lang)
      assert.deepEqual(await page.locator('link[rel="alternate"]').evaluateAll(links => links.map(a => a.hreflang)),
        ['fr', 'pt-BR'])
      assert.deepEqual(await page.locator('header a[hreflang]').evaluateAll(links => links.map(a => a.hreflang)),
        ['fr', 'pt-BR'])
      await page.locator('[id="stops.harbor"] article').waitFor()
      assert.deepEqual(await page.locator('main > section').evaluateAll(nodes => nodes.map(n => n.id)),
        ['stops.harbor', 'contact'])
    }
  })

  await t.test('a host publishes only its custom short itinerary and retains the full inventory', async () => {
    site.localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
    site.variants.short.locales = ['fr']
    write('zstro.yaml', stringify(site))
    write('locale.yaml', stringify({
      en: { 'ui.languageMenu': 'Language', 'ui.retry': 'Retry' },
      fr: { 'ui.languageMenu': 'Langue', 'ui.retry': 'Réessayer' },
    }))
    const { loadSitePlans } = await import(pathToFileURL(join(root, 'node_modules/zstro/dist/core/index.js')))
    const first = loadSitePlans(root)
    const before = structuredClone(first)
    const short = loadSitePlans(root, { variant: 'short' })
    assert.deepEqual(loadSitePlans(root, { variant: 'default' }), before)
    assert.deepEqual(first, before)
    assert.deepEqual(Object.keys(first.plans), ['en', 'fr'])
    assert.deepEqual(first.plan.pages.tour.sections.map(s => s.anchor), ['stops.harbor', 'stops.market', 'contact'])
    assert.deepEqual(Object.keys(short.plans), ['fr'])
    assert.deepEqual(short.plan.pages.tour.sections.map(s => s.anchor), ['stops.harbor', 'contact'])
    const report = JSON.parse(run(root, process.execPath, [cli, 'inspect', '--json', '--variant', 'short']))
    assert.deepEqual(short.plan.pages.tour, report.pages.tour)
    write('astro.config.mjs', `import zstro from 'zstro'
export default { outDir: './host/', integrations: [zstro({ variant: 'short', routes: false })] }`)
    mkdirSync(join(root, 'src/pages'), { recursive: true })
    write('src/pages/itinerary.astro', `---
import { plan, plans } from 'virtual:zstro'
if (plan !== plans.fr) throw Error('Expected the published French plan')
---
<main data-build={plan.variant} lang={plan.lang} data-locales={Object.keys(plans).join(',')}>
  {plan.pages.tour.sections.map(section => {
    const source = plan.modules[section.module]
    const record = section.item ? source.items.find(item => item.id === section.item) : source
    return <section id={section.anchor}><h2>{record.data.title}</h2></section>
  })}
  <p>{plan.modules.stops.items.map(item => item.id).join(' / ')}</p>
</main>`)
    run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
    const pages = readdirSync(join(root, 'host'), { recursive: true }).filter(file => file.endsWith('.html'))
    assert.deepEqual(pages, [join('itinerary', 'index.html')])
    const html = read('host/itinerary/index.html')
    assert.match(html, /data-build="short" lang="fr" data-locales="fr"/)
    assert.deepEqual(tour(html).anchors, report.pages.tour.sections.map(section => section.anchor))
    assert.match(html, /<p>harbor \/ market<\/p>/)
    assert.doesNotMatch(html, /<script|<header|<nav|data-zstro-(sections|src|loader)|_zstro\/modules/)
  })
})
