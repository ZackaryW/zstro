import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { chrome, serve, startDev } from '../support.mjs'
import { walks } from '../walks.mjs'

function incompleteWalks(t) {
  const site = walks(t)
  const messages = parse(readFileSync(join(site.root, 'locale.yaml'), 'utf8'))
  messages.en.pier = 'the pier'
  messages.en.tour = 'Take a boat tour'
  messages.fr.harbor = 'Visiter {pier}'
  delete messages.fr.siteTitle
  delete messages.fr['ui.languageMenu']
  delete messages.fr.photo
  delete messages.fr.notes
  delete messages.fr['ui.close']
  site.write('locale.yaml', messages)
  site.write('src/[gallery]/harbor.yaml', {
    title: '{harbor}', alt: '{photo}', details: { text: '{tour}' },
  })
  site.write('src/mod_gallery/body.astro', '<p>{Astro.props.data.details?.text}</p>')
  return { ...site, messages }
}

function warning(scope, field) {
  return scope.getByRole('button', { name: new RegExp('warning.*' + field, 'i') })
}

async function assertRed(element) {
  const color = await element.evaluate(el => getComputedStyle(el).color)
  const [red, green, blue] = color.match(/\d+/g).map(Number)
  assert.ok(red > 120 && red > green * 2 && red > blue * 2, 'Expected red, got ' + color)
}

async function inspectGallery(page, url, root) {
  await page.goto(url + '/fr/gallery/')
  const cards = page.locator('#gallery .zs-index')
  const title = cards.getByText('Visiter the pier', { exact: true })
  const marker = warning(cards, 'title')
  const tooltip = page.getByRole('tooltip')
  await assertRed(title)
  await assertRed(marker)
  assert.match(await marker.innerText(), /⚠/)
  await marker.hover()
  const explanation = await tooltip.innerText()
  for (const part of [/\bfr\b/, /\ben\b/, /harbor.*pier/, /title/, /src\/\[gallery\]\/harbor.yaml/]) {
    assert.match(explanation, part)
  }
  assert.ok(!explanation.includes(root))
  await page.mouse.move(0, 0)
  await tooltip.waitFor({ state: 'hidden' })

  const alt = warning(cards, 'alt')
  assert.equal(await cards.locator('img').getAttribute('alt'), 'Blue boats')
  await assertRed(alt)
  await alt.focus()
  assert.match(await tooltip.innerText(), /photo/)
  await page.keyboard.press('Escape')
  await tooltip.waitFor({ state: 'hidden' })
  assert.ok(await alt.evaluate(el => document.activeElement === el))

  await marker.tap()
  assert.match(await tooltip.innerText(), /pier/)
  assert.equal(page.url(), url + '/fr/gallery/')
  assert.equal(await cards.locator('a button').count(), 0)
  await page.keyboard.press('Escape')
  await cards.locator('a[href="#gallery.harbor"]').click()
  await page.waitForURL('**/#gallery.harbor')
  const custom = page.locator('[id="gallery.harbor"]')
  assert.equal(await custom.locator('p').innerText(), 'Take a boat tour')
  await warning(custom, 'details.text').focus()
  assert.match(await tooltip.innerText(), /tour/)
}

async function inspectDialog(page, url) {
  await page.goto(url + '/fr/')
  const header = page.locator('body > header')
  await assertRed(header.locator('h1 a'))
  const language = header.getByLabel('Choose language', { exact: true })
  const labelMarker = warning(header, 'ui.languageMenu')
  await labelMarker.tap()
  assert.match(await page.getByRole('tooltip').innerText(), /ui\.languageMenu/)
  assert.ok(await language.isVisible())
  assert.ok(await header.locator('a[hreflang="en"]').isHidden())
  await page.keyboard.press('Escape')
  await language.tap()
  const list = await header.locator('a[hreflang="en"]').boundingBox()
  assert.ok(list && list.x >= 0 && list.x + list.width <= page.viewportSize().width)
  await page.keyboard.press('Escape')
  const modal = page.locator('#notes')
  const dialog = modal.getByRole('dialog')
  const tooltip = page.getByRole('tooltip')
  await warning(modal, 'title').tap()
  assert.match(await tooltip.innerText(), /notes/)
  assert.equal(await dialog.count(), 0)
  assert.equal(await modal.locator('summary button, button button').count(), 0)
  await page.keyboard.press('Escape')
  await modal.locator('summary').click()
  await dialog.waitFor()
  const close = dialog.getByRole('button', { name: 'Close', exact: true })
  const marker = warning(dialog, 'ui.close')
  await assertRed(marker)
  await marker.tap()
  assert.match(await tooltip.innerText(), /ui\.close/)
  await page.keyboard.press('Escape')
  await tooltip.waitFor({ state: 'hidden' })
  assert.ok(await marker.evaluate(el => document.activeElement === el))
  await assertRed(dialog.getByText('Tips', { exact: true }))
  await close.click()
  await dialog.waitFor({ state: 'hidden' })
}

test('development shows fallbacks automatically and reloads fixes from both dictionaries', { timeout: 90_000 }, async t => {
  const { root, write, messages, cli } = incompleteWalks(t)
  const { url, child } = await startDev(root, cli)
  try {
    const browser = await chrome()
    t.after(() => browser.close())
    const page = await browser.newPage({ hasTouch: true })
    page.setDefaultTimeout(6000)
    await inspectDialog(page, url)
    await inspectGallery(page, url, root)
    const cards = page.locator('#gallery .zs-index')
    messages.fr.photo = 'Bateaux bleus'
    write('locale.yaml', messages)
    await cards.getByAltText('Bateaux bleus').waitFor()
    assert.equal(await warning(cards, 'alt').count(), 0)
    await warning(cards, 'title').waitFor()

    write('src/[gallery]/locale.yaml', { fr: { pier: 'le ponton', tour: 'Visite en bateau' } })
    const repaired = cards.getByText('Visiter le ponton', { exact: true })
    await repaired.waitFor()
    await page.getByText('Visite en bateau').waitFor()
    assert.equal(await warning(page.locator('#gallery'), '').count(), 0)
    assert.equal(await page.locator('#gallery [role=tooltip]').count(), 0)
    assert.equal(await repaired.evaluate(el => getComputedStyle(el).color),
      await cards.getByText('港', { exact: true }).evaluate(el => getComputedStyle(el).color))
    await page.goto('about:blank')
  } finally {
    child.kill()
    if (child.exitCode === null && child.signalCode === null) await once(child, 'exit')
  }
})

test('CLI and Astro debug builds expose the same warnings and a normal rebuild strips diagnostics', { timeout: 90_000 }, async t => {
  const { root, cli, write, build } = incompleteWalks(t)
  const dist = join(root, 'dist')
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 320, height: 800 } })
  page.setDefaultTimeout(6000)

  function buildCLI(...args) {
    const result = spawnSync(process.execPath, [cli, 'build', ...args], {
      cwd: root, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, encoding: 'utf8',
    })
    const log = result.stdout + result.stderr
    assert.equal(result.status, 0, log)
    assert.match(log, /harbor.*pier/)
  }

  async function preview() {
    const server = await serve(dist)
    try {
      await inspectGallery(page, server.url, root)
      await inspectDialog(page, server.url)
    } finally {
      server.close()
    }
  }

  await t.test('zstro build --debug', async () => {
    buildCLI('--debug')
    await preview()
  })

  await t.test('zstro({ debug: true })', async () => {
    write('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ debug: true })] }`)
    build()
    await preview()
  })

  buildCLI()
  const html = readFileSync(join(dist, 'fr/gallery/index.html'), 'utf8')
  assert.match(html, /Visiter the pier/)
  assert.match(html, /alt="Blue boats"/)
  for (const file of readdirSync(dist, { recursive: true })) {
    if (!/\.(html|css|js|json|map)$/.test(file)) continue
    const source = readFileSync(join(dist, file), 'utf8')
    assert.ok(!source.includes(root), file)
    assert.doesNotMatch(source, /\.yaml|data-zstro-(?:warning|fallback)|zs-warning|tooltip|⚠|ui\.close|details\.text/i, file)
  }
})
