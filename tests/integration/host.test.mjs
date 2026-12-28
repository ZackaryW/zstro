import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { install, run } from '../support.mjs'

test('the host owns routes while Zstro supplies ordered views', t => {
  const root = install('workshop')
  t.after(() => rmSync(root, { recursive: true, force: true }))

  function write(file, text) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }

  write('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ routes: false })] }`)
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
    run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'])
    const dist = join(root, 'dist')
    const pages = readdirSync(dist, { recursive: true }).filter(file => file.endsWith('.html'))
    assert.deepEqual(pages, [join('program', 'index.html')])
    const html = readFileSync(join(dist, pages[0]), 'utf8')
    assert.doesNotMatch(html, /<script|<nav|href=|data-zstro-module/)
    return html
  }

  assert.match(build('welcome', 'schedule'), /<h1>Welcome<\/h1>\s*<h2>Schedule<\/h2>/)
  assert.match(build('schedule', 'welcome'), /<h2>Schedule<\/h2>\s*<h1>Welcome<\/h1>/)
})
