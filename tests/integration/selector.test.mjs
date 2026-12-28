import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'
import { chrome, serve } from '../support.mjs'
import { walks } from '../walks.mjs'

const english = 'Choose language'
const french = 'Choisir la langue'
const longLabel = 'Français (édition internationale pour les visiteurs de la ville et de ses environs)'
const control = (page, name) => page.getByLabel(name, { exact: true })
const option = (page, lang) => page.locator(`a[hreflang="${lang}"]`)

async function checkTarget(page, id) {
  const bar = await page.locator('body > header').boundingBox()
  const target = await page.locator(`[id="${id}"]`).boundingBox()
  assert.ok(await page.evaluate(() => scrollY > 0))
  assert.equal(bar.y, 0)
  assert.ok(target.y >= bar.height - 1 && target.y < page.viewportSize().height,
    `#${id} at ${target.y} should be visible below the ${bar.height}px header`)
}

test('switch languages from the fixed header on a packed site', async t => {
  const { root, write, build } = walks(t, { frenchLabel: longLabel })
  // Allow the browser to scroll each target to the top of the viewport.
  write('src/styling_global/scroll.css', '[data-zstro-part="body"] { min-height: 110vh }')
  build()
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const base = server.url + '/guide/'
  const deep = 'en/welcome/?view=grid#gallery.harbor'

  await t.test('the bar reserves space for content and deep links', async () => {
    const page = await browser.newPage()
    await page.goto(base + 'en/')
    const header = page.locator('body > header')
    assert.equal(await header.count(), 1)
    assert.equal(await header.evaluate(el => getComputedStyle(el).position), 'fixed')
    assert.ok((await page.locator('main').boundingBox()).y >= (await header.boundingBox()).height - 1)
    await page.goto(base + deep)
    await checkTarget(page, 'gallery.harbor')
  })

  await t.test('keyboard, active language, Escape and outside dismissal', async () => {
    const page = await browser.newPage()
    await page.goto(base + deep)
    const trigger = control(page, english)
    assert.equal(await trigger.count(), 1)
    assert.equal((await trigger.textContent()).trim(), 'EN')
    await trigger.press('Enter')
    const links = page.locator('header a[hreflang]')
    assert.deepEqual(await links.evaluateAll(nodes => nodes.map(link => [
      link.textContent.trim(), link.lang, link.hreflang, link.getAttribute('aria-current'),
    ])), [['English', 'en', 'en', 'page'], [longLabel, 'fr', 'fr', null]])
    await page.keyboard.press('Tab')
    assert.ok(await option(page, 'en').evaluate(el => el === document.activeElement))
    await page.keyboard.press('Escape')
    assert.ok(await option(page, 'fr').isHidden())
    assert.ok(await trigger.evaluate(el => el === document.activeElement))
    await trigger.click()
    await page.mouse.click(10, page.viewportSize().height - 20)
    assert.ok(await option(page, 'fr').isHidden())
    await trigger.press('Space')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.waitForURL(base + 'fr/welcome/?view=grid#gallery.harbor')
    await checkTarget(page, 'gallery.harbor')
    assert.equal((await control(page, french).textContent()).trim(), 'FR')
    assert.equal(await page.title(), 'Visiter le musée — Balades en ville')
  })

  await t.test('the dialog and selector have translated accessible names', async () => {
    const page = await browser.newPage()
    await page.goto(base + 'fr/')
    await page.click('#notes summary')
    const close = page.getByRole('dialog').getByRole('button', { name: 'Fermer', exact: true })
    assert.equal(await close.count(), 1)
    await close.click()
    assert.ok(await control(page, french).isVisible())
  })

  await t.test('touch, collapsed navigation and a long label fit a small screen', async () => {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true })
    await page.goto(base + deep)
    await checkTarget(page, 'gallery.harbor')
    const trigger = control(page, english)
    assert.ok(await trigger.isVisible())
    await page.locator('header details:has(nav) summary').tap()
    assert.ok(await page.locator('header nav:visible a[href$="#gallery"]').isVisible())
    await trigger.tap()
    const link = option(page, 'fr')
    const box = await link.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.y >= 0 && box.y + box.height <= 568)
    assert.ok(await link.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth))
    await link.tap()
    await page.waitForURL(base + 'fr/welcome/?view=grid#gallery.harbor')
    await checkTarget(page, 'gallery.harbor')
  })

  await t.test('changes to queries and encoded fragments survive repeated switches', async () => {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(base + deep)
    assert.ok(await control(page, english).isVisible())
    const hash = '#gallery.' + encodeURIComponent('港').toLowerCase()
    await page.evaluate(fragment => {
      history.replaceState(null, '', '?word=a%20b&view=map')
      location.hash = fragment
    }, hash)
    await control(page, english).click()
    await option(page, 'fr').click()
    await page.waitForURL(base + 'fr/welcome/?word=a%20b&view=map' + hash)
    await checkTarget(page, 'gallery.港')
    for (const fragment of ['#missing', '#bad%']) {
      await page.evaluate(hash => { location.hash = hash }, fragment)
      await control(page, french).click()
      assert.equal(await option(page, 'en').evaluate(el => el.href), base + 'en/welcome/?word=a%20b&view=map')
      await page.keyboard.press('Escape')
    }
    await page.evaluate(() => { location.hash = '#gallery' })
    await control(page, french).click()
    await option(page, 'en').click()
    await page.waitForURL(base + 'en/welcome/?word=a%20b&view=map#gallery')
    await checkTarget(page, 'gallery')
    assert.deepEqual(errors, [])
  })

  await t.test('mobile section links leave the target visible without scripts', async () => {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } })
    await page.goto(base + 'en/')
    const trigger = page.locator('header details:has(nav) summary')
    if (await trigger.isVisible()) await trigger.click()
    await page.locator('header nav:visible a[href="#welcome"]').click()
    await page.waitForURL(base + 'en/#welcome')
    const heading = page.locator('#welcome h2')
    assert.ok(await heading.evaluate(el => {
      const box = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + 12))
    }), 'The navigation covers the section heading')
  })

  await t.test('real links reach the equivalent page without scripts', async () => {
    const page = await browser.newPage({ javaScriptEnabled: false })
    await page.goto(base + deep)
    assert.ok(await control(page, english).isVisible())
    await control(page, english).click()
    await option(page, 'fr').click()
    await page.waitForURL(base + 'fr/welcome/')
    assert.ok(await control(page, french).isVisible())
  })
})

test('Astro hosts can place just the selector and provide custom destinations', async t => {
  const { root, write, build } = walks(t)
  write('astro.config.mjs', `import zstro from 'zstro'
export default { integrations: [zstro({ routes: false })] }`)
  write('src/pages/balades.astro', `---
import { plans } from 'virtual:zstro'
import LanguageSelector from 'zstro/LanguageSelector.astro'

const urls = { en: '/walks/', fr: '/balades/' }
---
<LanguageSelector plan={plans.fr} urls={urls} />`)
  write('src/pages/walks.astro', '<h1>City walks</h1>')
  build()
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(server.url + '/balades/')
  assert.equal(await page.locator('header').count(), 0)
  await control(page, french).click()
  assert.equal(await option(page, 'fr').getAttribute('href'), '/balades/')
  await option(page, 'en').click()
  await page.waitForURL(server.url + '/walks/')
  assert.equal(await page.innerText('h1'), 'City walks')
})

test('one locale retains the original header without a selector', async t => {
  const { root, build } = walks(t, { languages: ['fr'] })
  build()
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(server.url + '/guide/')
  assert.equal(await page.locator('html').getAttribute('lang'), 'fr')
  assert.equal(await control(page, french).count(), 0)
  assert.equal(await page.locator('header a[hreflang]').count(), 0)
  assert.equal(await page.locator('body > header').evaluate(el => getComputedStyle(el).position), 'static')
})
