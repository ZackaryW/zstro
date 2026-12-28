import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { chrome, install, run, serve } from '../support.mjs'

function host(t) {
  const root = install('workshop')
  t.after(() => rmSync(root, { recursive: true, force: true }))

  function write(file, text) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }

  write('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ routes: false })] }`)

  function build() {
    run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
    const dist = join(root, 'dist')
    const pages = readdirSync(dist, { recursive: true }).filter(file => file.endsWith('.html'))
    assert.deepEqual(pages, [join('program', 'index.html')])
    return readFileSync(join(dist, pages[0]), 'utf8')
  }
  return { write, build, dist: join(root, 'dist') }
}

test('hosts can opt into resource hints and placeholders for dynamic images', async t => {
  const { write, build, dist } = host(t)
  write('zstro.yaml', 'version: 1\nsources: [blocks]\nmodules:\n  welcome: std/hero\n')
  write('blocks/welcome/data.yaml', 'title: Welcome')
  write('src/pages/program.astro', `---
import AssetLoader from 'zstro/AssetLoader.astro'
---
<html>
  <head>
    <AssetLoader preload={[
      { as: 'image', href: '/small.svg', imagesrcset: '/small.svg 400w, /large.svg 800w', imagesizes: '300px' },
      { as: 'font', href: '/title.woff2', type: 'font/woff2' },
    ]} />
  </head>
  <body><main></main></body>
</html>`)
  const html = build()
  assert.match(html, /<link [^>]*as="font"[^>]*crossorigin="anonymous"/)
  assert.match(html, /imagesrcset="\/small.svg 400w, \/large.svg 800w" imagesizes="300px"/)
  const server = await serve(dist)
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(server.url + '/program/')
  const gate = Promise.withResolvers()
  await page.route('**/dynamic.svg', async route => {
    await gate.promise
    await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>' })
  })
  try {
    await page.evaluate(() => {
      const image = new Image(40, 30)
      image.src = '/dynamic.svg'
      const other = image.cloneNode()
      other.dataset.zstroSkeleton = 'off'
      document.querySelector('main').append(image, other)
    })
    assert.equal(await page.locator('img:first-child[data-zstro-pending]').count(), 1)
    assert.equal(await page.locator('img:last-child[data-zstro-pending]').count(), 0)
  } finally {
    gate.resolve()
  }
  await page.locator('img').first().evaluate(img => img.decode())
  assert.equal(await page.locator('[data-zstro-pending]').count(), 0)
})

test('the host owns routes while Zstro supplies ordered views', t => {
  const { write, build: render } = host(t)
  write('src/pages/program.astro', `---
import { plan, templates } from 'virtual:zstro'
---
<main>
  {plan.roots.map(id => {
    const Card = templates[id].card
    return <Card {...plan.modules[id].data} />
  })}
</main>`)
  write('blocks/welcome/data.yaml', 'title: Welcome')
  write('blocks/schedule/data.yaml', 'title: Schedule')
  write('blocks/mod_welcome/card.astro', '<h1>{Astro.props.title}</h1>')
  write('blocks/mod_schedule/card.astro', '<h2>{Astro.props.title}</h2>')

  const declaration = id => id === 'schedule'
    ? '{ template: local, entry: details, links: [details] }' : 'local'

  function build(first, second) {
    write('zstro.yaml', `version: 1
sources: [blocks]
modules:
  ${first}: ${declaration(first)}
  ${second}: ${declaration(second)}
  details: { template: std/article, parent: schedule }
`)
    const html = render()
    assert.doesNotMatch(html, /<script|<nav|href=|data-zstro-module/)
    return html
  }

  assert.match(build('welcome', 'schedule'), /<h1>Welcome<\/h1>\s*<h2>Schedule<\/h2>/)
  assert.match(build('schedule', 'welcome'), /<h2>Schedule<\/h2>\s*<h1>Welcome<\/h1>/)
})

test('a host supplies hrefFor only when a standard card renders a named action', t => {
  const { write, build } = host(t)
  write('zstro.yaml', `version: 1
sources: [blocks]
modules:
  welcome: std/hero
  care: { template: std/article, parent: welcome }
`)
  const data = 'blocks/welcome/data.yaml'
  write(data, 'label: Potting guide\nhref: { module: care }')
  const page = `---
import { plan, templates } from 'virtual:zstro'
const welcome = plan.modules.welcome
const Card = templates.welcome.card
function hrefFor(moduleId: string) {
  if (moduleId === 'care') return '/handbook/pots/'
  throw new Error('Unknown destination ' + moduleId)
}
---
<Card module={welcome} data={welcome.data} images={welcome.images} hrefFor={hrefFor} />`
  write('src/pages/program.astro', page)
  assert.match(build(), /href="\/handbook\/pots\/"[^>]*>\s*Potting guide/)

  write('src/pages/program.astro', page.replace(' hrefFor={hrefFor}', ''))
  assert.throws(build, /hrefFor/)
  write(data, 'href: /literal/')
  assert.match(build(), /href="\/literal\/"/)
})
