import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { chrome, serve } from '../support.mjs'
import { walks } from '../walks.mjs'

async function guide(t, languages) {
  const { root, write, build } = walks(t, { languages })
  const site = parse(readFileSync(join(root, 'zstro.yaml'), 'utf8'))
  write('zstro.yaml', {
    ...site,
    modules: {
      welcome: { template: 'std/hero', entry: 'gallery' },
      overview: { template: 'std/article', parent: 'welcome' },
      gallery: site.modules.gallery,
      finish: { template: 'std/article', parent: 'welcome' },
      map: site.modules.map,
      notes: site.modules.notes,
    },
  })
  // Leave enough room on either side of the entry to scroll. The short final
  // section can never reach the top of the viewport.
  write('src/styling_global/scroll.css', `
    #overview, #gallery [data-zstro-part="body"] { min-height: 120vh }
    #finish { padding-block: 1rem }
  `)
  build()
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  return { browser, base: server.url + '/guide/' }
}

async function active(page, section, fragment = section) {
  const links = page.locator('header nav a[aria-current="location"]')
  await links.first().waitFor({ state: 'attached', timeout: 5000 })
  await page.waitForFunction(id => location.hash === '#' + id, fragment, { timeout: 5000 })
  const targets = await links.evaluateAll(nodes => nodes.map(a => a.hash))
  assert.deepEqual([...new Set(targets)], ['#' + section])
}

test('a single-language page follows free scrolling without trapping focus or history', async t => {
  const { browser, base } = await guide(t, ['en'])
  const page = await browser.newPage()
  await page.goto(base)
  await page.locator('#welcome .zs-children a').click()
  await active(page, 'gallery')
  const start = await page.evaluate(() => {
    history.replaceState({ marker: 'reader' }, '')
    const section = document.getElementById('gallery')
    section.tabIndex = -1
    section.focus({ preventScroll: true })
    return { y: scrollY, entries: history.length }
  })

  await page.mouse.move(250, 350)
  await page.mouse.wheel(0, -320)
  await active(page, 'overview')
  const y = await page.evaluate(() => scrollY)
  assert.ok(y > 0 && y < start.y, 'the wheel leaves the reader partway through overview')
  await page.keyboard.press('End')
  await active(page, 'finish')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'gallery')
  assert.equal(await page.evaluate(() => history.state.marker), 'reader')
  assert.equal(await page.evaluate(() => history.length), start.entries)

  await page.goBack()
  assert.equal(page.url(), base)
  await page.goForward()
  await active(page, 'finish')
  assert.ok(await page.locator('#finish').evaluate(node => node.getBoundingClientRect().top < innerHeight))
})

test('localized navigation preserves deep links and tracks the section being read', async t => {
  const { browser, base } = await guide(t, ['en', 'fr'])

  await t.test('a late image and scrolling inside a body preserve its explicit anchor', async () => {
    const page = await browser.newPage()
    const item = base + 'en/welcome/?view=grid#gallery.harbor'
    await page.goto(item)
    await active(page, 'gallery', 'gallery.harbor')
    const before = await page.evaluate(async () => {
      const target = document.getElementById('gallery.harbor')
      const image = new Image()
      image.style.width = '160px'
      target.before(image)
      image.src = target.querySelector('img').src
      await image.decode()
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return scrollY
    })
    assert.equal(page.url(), item)
    await page.mouse.move(300, 350)
    await page.mouse.wheel(0, 125)
    await page.waitForFunction(y => scrollY > y, before)
    await active(page, 'gallery', 'gallery.harbor')
    assert.equal(page.url(), item)

    await page.keyboard.press('End')
    await active(page, 'finish')
    const target = base + 'fr/welcome/?view=grid#finish'
    const french = page.locator('header a[hreflang="fr"]')
    // Check before opening the menu, so its toggle handler cannot mask stale links.
    assert.equal(await french.evaluate(a => a.href), target)
    await page.locator('.zs-language summary').click()
    await french.click()
    await page.waitForURL(target)
    await active(page, 'finish')
    await page.close()
  })

  await t.test('a keyboard scroll can start before the previous item jump settles', async () => {
    const page = await browser.newPage()
    await page.goto(base + 'en/welcome/#gallery.harbor')
    await active(page, 'gallery', 'gallery.harbor')
    // Reproduce the event order when the browser delivers the tail of
    // the anchor jump just after Home, before the first keyboard scroll.
    await page.evaluate(() => {
      window.addEventListener('keydown', () => {
        document.dispatchEvent(new Event('scroll', { bubbles: true }))
        document.dispatchEvent(new Event('scrollend', { bubbles: true }))
        window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: location.href }))
      }, { once: true })
    })
    await page.keyboard.press('Home')
    await active(page, 'overview')
    await page.close()
  })

  await t.test('a narrow touch screen can scroll back above the entry and switch language', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true })
    await page.goto(base + 'en/welcome/?tour=1#gallery')
    await active(page, 'gallery')
    const touch = await page.context().newCDPSession(page)
    for (const y of [180, 245, 330, 425, 505]) {
      await touch.send('Input.dispatchTouchEvent', {
        type: y === 180 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x: 180, y }],
      })
    }
    // The fragment updates during the swipe. A tap while the page is still
    // coasting stops the scroll instead of opening the language menu.
    await page.evaluate(() => {
      document.addEventListener('scrollend', () => { window.swipeEnded = true }, { once: true })
    })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await active(page, 'overview')
    await page.waitForFunction(() => window.swipeEnded, null, { timeout: 5000 })
    await page.locator('.zs-language summary').tap()
    await page.locator('header a[hreflang="fr"]').tap()
    await page.waitForURL(base + 'fr/welcome/?tour=1#overview')
    await active(page, 'overview')
    await page.close()
  })
})
