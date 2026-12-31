import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { stringify } from 'yaml'
import { chrome, project, run, serve } from '../support.mjs'

test('standard code stays literal on phones and copies each example independently', async t => {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(join(work, 'code-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const markup = '<script>window.executed = true</script>\n  <p>A & B ' + 'word '.repeat(25) + '</p>'
  const command = 'node --version\n  npm ci\n'
  writeFileSync(join(root, 'zstro.yaml'), stringify({
    version: 1, sources: ['src'], pages: { home: ['markup', 'commands[]'] },
    modules: { markup: 'std/code', commands: { template: 'std/code', loading: { modules: 'lazy' } } },
  }))
  mkdirSync(join(root, 'src/markup'), { recursive: true })
  mkdirSync(join(root, 'src/[commands]'))
  writeFileSync(join(root, 'src/markup/data.yaml'), stringify({
    title: 'Markup', description: 'Read the source.', language: 'html', code: markup, alt: 'A green square',
  }))
  writeFileSync(join(root, 'src/markup/result.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="120"><rect x="40" y="10" width="100" height="100" fill="green"/></svg>')
  writeFileSync(join(root, 'src/[commands]/install.yaml'), stringify({ title: 'Install', code: command }))
  run(root, process.execPath, [join(project, 'dist/cli.js'), 'build'])
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())

  const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } })
  await plain.goto(server.url)
  const block = plain.locator('#markup')
  for (const text of ['Markup', 'Read the source.', 'html']) {
    assert.ok(await block.getByText(text, { exact: true }).isVisible())
  }
  assert.equal(await block.getByRole('button').count(), 0)
  assert.ok(await plain.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.ok(await block.locator('pre').evaluate(el => el.scrollWidth > el.clientWidth))
  await block.locator('pre > code').selectText()
  assert.equal(await plain.evaluate(() => getSelection().toString()), markup)
  const image = block.getByRole('link', { name: 'A green square' })
  const src = await image.locator('img').evaluate(img => img.src)
  await image.click()
  assert.equal(plain.url(), src)
  await plain.goBack()
  await plain.locator('[data-zstro-src] h2 a').click()
  assert.equal(await plain.locator('pre > code').textContent(), command)

  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { async writeText(text) {
      if (window.denied) throw new DOMException('Denied', 'NotAllowedError')
      window.copied = text
    } } })
  })
  await page.goto(server.url + '/#commands.install')
  assert.equal(await page.evaluate(() => window.executed), undefined)
  const first = page.locator('#markup')
  const second = page.locator('[id="commands.install"]')
  await second.getByRole('button', { name: 'Copy code' }).press('Enter')
  await second.getByRole('status').filter({ hasText: /copied/i }).waitFor()
  assert.equal(await page.evaluate(() => window.copied), command)
  assert.equal(await first.getByRole('status').textContent(), '')
  await page.evaluate(() => { window.denied = true })
  await first.getByRole('button', { name: 'Copy code' }).click()
  await first.getByRole('status').filter({ hasText: /select|manually/i }).waitFor()
  assert.equal(await first.locator('pre > code').textContent(), markup)
})
