import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { parse, stringify } from 'yaml'
import { chrome, install, project, run, serve, startDev } from '../support.mjs'

function installExample(t, name) {
  const root = install(name)
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(project, 'examples', name), root, {
    recursive: true,
    filter: path => !['.astro', 'dist', 'node_modules'].includes(basename(path)),
  })
  return { root, cli: join(root, 'node_modules/zstro/dist/cli.js') }
}

test('the packed CLI serves and builds the kitchen garden', { timeout: 90_000 }, async t => {
  const { root, cli } = installExample(t, 'gallery')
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
      // The close event moves the dialog body back and restores focus asynchronously.
      await page.waitForFunction(() => document.activeElement?.matches('#notes summary')
        && document.activeElement.parentElement.querySelector(':scope > article'))
      assert.equal(page.url(), server.url + '/')
      const catalog = server.url + '/introduction/#plants'
      const care = server.url + '/introduction/plants/#care'
      const primary = page.locator('#introduction .zs-children a')
      assert.equal(await primary.evaluate(a => a.href), catalog)
      assert.equal(await page.getByRole('link', { name: /A new season.*Plant guide/ }).count(), 1)
      await primary.press('Enter')
      await page.waitForURL(catalog)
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
      assert.equal(await page.locator('[id="plants.lettuce"] .profile a').evaluate(a => a.href), care)
      await page.click('#plants .zs-children a')
      await page.waitForURL(care)
      assert.match(await page.innerText('#care'), /drainage/)
      await page.locator('main > .zs-back').click()
      await page.waitForURL(catalog)
      assert.deepEqual(errors, [])

      const plain = await browser.newPage({ javaScriptEnabled: false })
      await plain.goto(server.url)
      await plain.locator('#notes summary').first().click()
      assert.match(await plain.innerText('#notes details[open] article'), /centimetre/)
      assert.equal(await plain.locator('dialog[open]').count(), 0)
      plain.setDefaultTimeout(6000)
      await plain.locator('#notes summary').nth(1).press('Enter')
      await plain.getByRole('link', { name: /Compare crops/ }).press('Enter')
      await plain.waitForURL(catalog)
      assert.equal(await plain.locator('#plants [data-zstro-part=card]:visible').count(), 6)
      await plain.click('a[href="#plants.radish"]')
      assert.equal(new URL(plain.url()).hash, '#plants.radish')
      await plain.locator('[id="plants.radish"]').getByRole('link', { name: /Potting guide/ }).press('Enter')
      await plain.waitForURL(care)
      assert.match(await plain.innerText('#care'), /drainage/)
      await plain.getByRole('link', { name: /More questions at the bench/ }).press('Enter')
      await plain.waitForURL(server.url + '/#notes')
      await plain.locator('#notes summary').nth(2).press('Enter')
      await plain.getByRole('link', { name: /Read the potting guide/ }).press('Enter')
      await plain.waitForURL(care)
      await plain.close()
    } finally {
      server.close()
    }

    // The same site should build with only content and no custom Astro or CSS.
    for (const folder of ['mod_plants', 'styling_global', 'styling_plants']) {
      rmSync(join(root, 'src', folder), { recursive: true })
    }
    run(root, process.execPath, [cli, 'build'])
    const html = readFileSync(join(root, 'dist/introduction/index.html'), 'utf8')
    assert.doesNotMatch(html, /growing-tip/)
    assert.match(html, /href="#plants.lettuce"/)
    assert.match(html, /outer leaves/)
    assert.match(readFileSync(join(root, 'dist/index.html'), 'utf8'), /mailto:garden@example.org/)
  } finally {
    await browser.close()
  }
})

test('garden actions follow Care to a different parent without editing the notes', async t => {
  const { root, cli } = installExample(t, 'gallery')
  const config = join(root, 'zstro.yaml')
  const site = parse(readFileSync(config, 'utf8'))
  site.modules.care.parent = 'introduction'
  delete site.modules.plants.entry
  writeFileSync(config, stringify(site))

  const inspect = JSON.parse(run(root, process.execPath, [cli, 'inspect', '--json']))
  const care = '/introduction/#care'
  assert.equal(inspect.modules.care.navigation.section, care)
  run(root, process.execPath, [cli, 'build'])
  assert.ok(!existsSync(join(root, 'dist/introduction/plants/index.html')))

  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.goto(server.url)
  await page.locator('#notes summary').nth(2).click()
  const note = page.getByRole('link', { name: /Read the potting guide/ })
  assert.equal(await note.evaluate(a => a.href), server.url + care)
  await note.click()
  assert.equal(page.url(), server.url + care)
  assert.match(await page.innerText('#care'), /drainage/)
  await page.getByRole('link', { name: /More questions at the bench/ }).click()
  assert.equal(page.url(), server.url + '/#notes')

  await page.locator('#notes summary').nth(1).click()
  await page.getByRole('link', { name: /Compare crops/ }).click()
  assert.equal(page.url(), server.url + '/introduction/#plants')
  await page.click('a[href="#plants.tomato"]')
  await page.click('[id="plants.tomato"] .profile a')
  assert.equal(page.url(), server.url + care)
})

test('City walks links the carousel, translations, street map and tips', { timeout: 90_000 }, async t => {
  const { root, cli } = installExample(t, 'walks')
  run(root, process.execPath, [cli, 'build'])
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 780 }, hasTouch: true })
  page.setDefaultTimeout(6000)
  await page.goto(server.url + '/en/')
  assert.equal(await page.locator('#tips summary').count(), 3)
  await page.locator('#welcome .zs-children a').tap()
  await page.waitForURL(server.url + '/en/welcome/#gallery')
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
  await page.waitForURL(server.url + '/fr/welcome/#gallery.harbor')
  assert.equal(await page.innerText('[id="gallery.harbor"] h3'), 'Le port')
  await page.locator('#gallery .zs-children a').tap()
  await page.waitForURL(server.url + '/fr/welcome/gallery/#map')
  await page.locator('#map .pin').nth(1).tap()
  await page.waitForURL(server.url + '/fr/welcome/#gallery.market')
  await page.locator('header h1 a').tap()
  await page.waitForURL('**/fr/')
  await page.locator('#tips summary').first().tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).tap()
  const plain = await browser.newPage({ javaScriptEnabled: false })
  plain.setDefaultTimeout(6000)
  for (const lang of ['en', 'fr', 'pt-BR']) {
    const home = server.url + '/' + lang.toLowerCase() + '/'
    const walk = home + 'welcome/'
    const sections = ['overview', 'gallery', 'directions']
    await plain.goto(home)
    const choices = plain.locator('#welcome .zs-links a')
    assert.deepEqual(await choices.evaluateAll(links => links.map(a => a.href)),
      sections.map(id => walk + '#' + id))
    await choices.last().press('Enter')
    await plain.waitForURL(walk + '#directions')
    await plain.locator('main > .zs-back').press('Enter')
    await plain.waitForURL(home + '#welcome')
    await plain.locator('#welcome .zs-children a').press('Enter')
    await plain.waitForURL(walk + '#gallery')
    assert.deepEqual(await plain.locator('main [data-zstro-module]').evaluateAll(nodes => nodes.map(n => n.id)), sections)
    await plain.locator('#gallery .route-tools a').press('Enter')
    await plain.waitForURL(walk + 'gallery/#map')
    assert.equal(await plain.getAttribute('html', 'lang'), lang)
    const items = ['harbor', 'market', 'observatory', 'tram'].map(id => walk + '#gallery.' + id)
    for (const selector of ['#map .pin', '#map ol a']) {
      assert.deepEqual(await plain.locator(selector).evaluateAll(links => links.map(a => a.href)), items)
    }
    await plain.locator('#map ol a').last().press('Enter')
    await plain.waitForURL(walk + '#gallery.tram')
    assert.equal(await plain.locator('[id="gallery.tram"]').count(), 1)
  }
})
