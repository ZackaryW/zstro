import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { chrome, install, project, run, serve, startDev } from '../support.mjs'

test('the packed CLI serves and builds a standalone site', { timeout: 90_000 }, async t => {
  const root = install('garden')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples/gallery'), root, {
    recursive: true,
    filter: path => !['.astro', 'dist', 'node_modules'].includes(basename(path)),
  })
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  assert.ok(existsSync(join(root, 'node_modules/.bin/zstro')))
  assert.match(run(root, process.execPath, [cli, 'check']), /5 modules/)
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
      const notes = page.locator('#notes summary')
      assert.equal(await notes.count(), 3)
      const trigger = notes.first()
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
      const crops = page.locator('#plants [data-zstro-part=card]:visible')
      assert.equal(await crops.count(), 6)
      await page.getByRole('button', { name: 'Full sun' }).click()
      assert.equal(await crops.count(), 3)
      assert.equal(await page.locator('a[href="#plants.lettuce"]').isVisible(), false)
      await page.click('a[href="#plants.tomato"]')
      assert.equal(new URL(page.url()).hash, '#plants.tomato')
      const tomato = page.locator('[id="plants.tomato"]')
      assert.equal(await tomato.locator('img').count(), 3)
      await tomato.locator('.zs-back').click()
      await page.getByRole('button', { name: 'All crops' }).click()
      await page.click('a[href="#plants.lettuce"]')
      assert.equal(new URL(page.url()).hash, '#plants.lettuce')
      const tip = page.locator('[id="plants.lettuce"] .growing-tip')
      assert.match(await tip.innerText(), /outer leaves/)
      assert.equal(await tip.evaluate(el => getComputedStyle(el).borderInlineStartColor), 'rgb(180, 75, 40)')
      assert.equal(await page.locator('body > header').evaluate(el => getComputedStyle(el).getPropertyValue('--garden-accent')), '')
      await page.locator('#plants img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())))
      await page.click('#plants .zs-children a')
      await page.waitForURL('**/plants/care/')
      assert.match(await page.innerText('#care'), /drainage/)
      await page.locator('main > .zs-back').click()
      await page.waitForURL('**/plants/')
      assert.deepEqual(errors, [])

      const plain = await browser.newPage({ javaScriptEnabled: false })
      await plain.goto(server.url)
      await plain.locator('#notes summary').first().click()
      assert.match(await plain.innerText('#notes details[open] article'), /centimetre/)
      assert.equal(await plain.locator('dialog[open]').count(), 0)
      await plain.goto(server.url + '/plants/')
      assert.equal(await plain.locator('#plants [data-zstro-part=card]:visible').count(), 6)
      await plain.click('a[href="#plants.radish"]')
      assert.equal(new URL(plain.url()).hash, '#plants.radish')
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

test('City walks links the carousel, translations, street map and tips', { timeout: 90_000 }, async t => {
  const root = install('city')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples/walks'), root, {
    recursive: true,
    filter: path => !['.astro', 'dist', 'node_modules'].includes(basename(path)),
  })
  run(root, process.execPath, [join(root, 'node_modules/zstro/dist/cli.js'), 'build'])
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 780 }, hasTouch: true })
  page.setDefaultTimeout(6000)
  await page.goto(server.url + '/en/')
  assert.equal(await page.locator('#tips summary').count(), 3)
  await page.locator('#welcome .zs-children a').tap()
  const cards = page.locator('#gallery .zs-carousel a')
  assert.equal(await cards.count(), 4)
  const controls = page.locator('#gallery button[aria-controls="stops"]')
  await controls.last().tap()
  await page.waitForFunction(() => document.getElementById('stops').scrollLeft > 0)
  await controls.first().tap()
  await page.waitForFunction(() => document.getElementById('stops').scrollLeft === 0)
  await page.locator('a[href="#gallery.harbor"]').tap()
  await page.getByLabel('Choose language', { exact: true }).tap()
  await page.locator('a[hreflang=fr]').tap()
  await page.waitForURL('**/fr/gallery/#gallery.harbor')
  assert.equal(await page.innerText('[id="gallery.harbor"] h3'), 'Le port')
  await page.locator('#gallery .zs-children a').tap()
  await page.waitForURL('**/fr/gallery/map/')
  await page.locator('#map a[href="../#gallery.market"]').first().tap()
  await page.waitForURL('**/fr/gallery/#gallery.market')
  await page.locator('header h1 a').tap()
  await page.locator('#tips summary').first().tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).tap()
  const plain = await browser.newPage({ javaScriptEnabled: false })
  await plain.goto(server.url + '/pt-br/gallery/map/')
  assert.equal(await plain.getAttribute('html', 'lang'), 'pt-BR')
  await plain.locator('#map a[href="../#gallery.tram"]').first().click()
  await plain.waitForURL('**/pt-br/gallery/#gallery.tram')
})
