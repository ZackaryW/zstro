import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { chrome, install, project, run, serve } from '../support.mjs'

async function startDev(root, cli) {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  probe.close()
  await once(probe, 'close')
  const child = spawn(process.execPath, [cli, 'dev', '--port', String(port)], {
    cwd: root, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  })
  const url = 'http://127.0.0.1:' + port
  let log = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => log += data)
  for (let tries = 0; tries < 100 && child.exitCode === null; tries++) {
    const response = await fetch(url).catch(() => null)
    if (response?.ok) {
      await response.text()
      return { url, child }
    }
    if (response) log += (await response.text()).slice(0, 250)
    await delay(100)
  }
  child.kill()
  throw Error('Could not start development server\n' + log.slice(-1800))
}

test('the packed CLI serves and builds a standalone site', { timeout: 90_000 }, async t => {
  const root = install('garden')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples/gallery'), root, {
    recursive: true,
    filter: path => !['.astro', 'dist', 'node_modules'].includes(basename(path)),
  })
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  assert.ok(existsSync(join(root, 'node_modules/.bin/zstro')))
  assert.match(run(root, process.execPath, [cli, 'check']), /4 modules/)
  const browser = await chrome()
  const errors = []
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()) })
  try {
    const { url, child } = await startDev(root, cli)
    try {
      await page.goto(url)
      assert.match(await page.innerText('main'), /Grow a little green/)
      writeFileSync(join(root, 'src/introduction/data.yaml'), 'title: A new season\n')
      await page.getByRole('heading', { name: 'A new season' }).waitFor()
      await page.goto('about:blank')
    } finally {
      child.kill()
      if (child.exitCode === null && child.signalCode === null) await once(child, 'exit')
    }

    run(root, process.execPath, [cli, 'build'])
    const server = await serve(join(root, 'dist'))
    try {
      await page.goto(server.url)
      assert.equal(await page.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(38, 70, 43)')
      const trigger = page.locator('#notes summary')
      await trigger.focus()
      await trigger.press('Enter')
      await page.waitForSelector('dialog[open]')
      assert.match(await page.innerText('dialog'), /centimetre/)
      await page.keyboard.press('Escape')
      await page.waitForSelector('dialog[open]', { state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.matches('#notes summary'))
      assert.equal(page.url(), server.url + '/')
      await page.click('#introduction a[href="/plants/"]')
      await page.waitForURL('**/plants/')
      assert.equal(await page.locator('#plants [data-zstro-part=index]').count(), 1)
      assert.equal(await page.locator('#plants [data-zstro-part=card]').count(), 2)
      await page.click('a[href="#plants.lettuce"]')
      assert.equal(new URL(page.url()).hash, '#plants.lettuce')
      const tip = page.locator('[id="plants.lettuce"] .growing-tip')
      assert.match(await tip.innerText(), /outer leaves/)
      assert.equal(await tip.evaluate(el => getComputedStyle(el).borderInlineStartColor), 'rgb(180, 75, 40)')
      assert.equal(await page.locator('body > header').evaluate(el => getComputedStyle(el).getPropertyValue('--garden-accent')), '')
      await page.locator('#plants img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())))
      assert.deepEqual(errors, [])

      const plain = await browser.newPage({ javaScriptEnabled: false })
      await plain.goto(server.url)
      await plain.click('#notes summary')
      assert.match(await plain.innerText('#notes details[open] article'), /centimetre/)
      assert.equal(await plain.locator('dialog[open]').count(), 0)
      await plain.close()
    } finally {
      server.close()
    }

    // The same site should build with only content and no custom Astro or CSS.
    for (const folder of ['mod_plants', 'styling_global', 'styling_plants']) {
      rmSync(join(root, 'src', folder), { recursive: true })
    }
    run(root, process.execPath, [cli, 'build'])
    const html = readFileSync(join(root, 'dist/plants/index.html'), 'utf8')
    assert.doesNotMatch(html, /growing-tip/)
    assert.match(html, /href="#plants.lettuce"/)
    assert.match(html, /outer leaves/)
    assert.match(readFileSync(join(root, 'dist/index.html'), 'utf8'), /mailto:garden@example.org/)
  } finally {
    await browser.close()
  }
})
