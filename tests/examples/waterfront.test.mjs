import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { parse, stringify } from 'yaml'
import { preview } from './preview.mjs'

for (const variant of ['default', 'short']) {
  test('Waterfront links the ' + variant + ' route to every gallery stop with or without scripts', async t => {
    const { browser, page, url } = await preview(t, 'pages', undefined, variant)
    const short = variant === 'short'
    const stops = ['Harbor', 'Market']
    const route = short ? ['Harbor'] : stops
    const native = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 740 } })
    native.setDefaultTimeout(6000)
    await page.setViewportSize({ width: 1280, height: 800 })
    for (const tab of [page, native]) {
      const walk = tab.getByRole('navigation', { name: short ? 'Short walk' : 'Full walk' })
      const guide = tab.getByRole('navigation', { name: 'Full guide' })
      const destinations = nav => nav.locator('li a').evaluateAll(links => links.map(a => a.href))
      await tab.goto(url)
      await tab.getByRole('link', { name: 'Start at the harbor' }).click()
      await tab.waitForURL(url + '/tour/#stops.harbor')
      assert.deepEqual(await destinations(walk), route.map(stop => url + '/tour/#stops.' + stop.toLowerCase()))
      assert.deepEqual(await destinations(guide), stops.map(stop => url + '/guide/#stops.' + stop.toLowerCase()))
      assert.equal(await tab.locator('#contact a[href^="mailto:"]').getAttribute('href'), 'mailto:guides@example.org')
      assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await walk.getByRole('link', { name: route.at(-1) }).click()
      await tab.waitForURL(url + '/tour/#stops.' + route.at(-1).toLowerCase())
      await guide.getByRole('link', { name: 'Market' }).click()
      await tab.waitForURL(url + '/guide/#stops.market')
      assert.equal(await tab.locator('[id="stops.market"] h3').innerText(), 'Market')
      await tab.goBack()
      await guide.getByRole('link', { name: 'Full guide' }).click()
      await tab.waitForURL(url + '/guide/#stops')
      assert.deepEqual(await tab.locator('#stops .zs-index strong').allTextContents(), stops)
    }
  })
}

test('The walk follows page order while the full guide follows record order', async t => {
  const { page, url } = await preview(t, 'pages', root => {
    writeFileSync(join(root, 'src/[stops]/pier 2.yaml'), 'order: 5\ntitle: Old pier\n')
    const file = join(root, 'zstro.yaml')
    const site = parse(readFileSync(file, 'utf8'))
    site.pages.tour = ['stops[harbor]', 'stops[pier 2]', 'contact']
    writeFileSync(file, stringify(site))
  })
  await page.goto(url)
  const walk = page.getByRole('navigation', { name: 'Full walk' })
  const guide = page.getByRole('navigation', { name: 'Full guide' })
  const hashes = nav => nav.locator('li a').evaluateAll(links => links.map(a => a.hash))
  assert.deepEqual(await hashes(walk), ['#stops.harbor', '#stops.pier~2'])
  assert.deepEqual(await hashes(guide), ['#stops.pier~2', '#stops.harbor', '#stops.market'])
  await walk.getByRole('link', { name: 'Old pier' }).click()
  await page.waitForURL(url + '/tour/#stops.pier~2')
  assert.equal(await page.locator('[id="stops.pier~2"] h2').innerText(), 'Old pier')
})
