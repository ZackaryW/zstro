import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join } from 'node:path'
import { parse } from 'yaml'
import { loadSite } from '../../dist/core/index.js'
import { preview } from './preview.mjs'

test('project page follows the Waterfront plans and remains useful outside the Pages build', async t => {
  const { page, url, root, browser } = await preview(t, 'homepage')
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text } },
    })
  })
  await page.goto(url)
  assert.equal(await page.title(), 'Zstro')
  const hero = page.locator('#overview img')
  assert.equal(await page.locator('link[rel=preload]').getAttribute('href'), await hero.getAttribute('src'))
  assert.equal(await page.locator('.site').count(), 3)
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded()
    await image.evaluate(el => el.decode())
  }
  for (const width of [320, 375, 768, 820, 1366]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
  }
  await page.getByRole('link', { name: 'Variants', exact: true }).click()
  const snippet = parse(await page.locator('#variants code').innerText())
  for (const variant of ['default', 'short']) {
    const plan = loadSite(join(root, '../pages'), { variant })
    const result = page.locator('[data-edition="' + variant + '"]')
    await page.getByRole('radio', { name: variant }).check()
    assert.equal(await page.locator('.result:visible').count(), 1)
    const stops = name => plan.pages[name].sections.filter(section => section.item)
      .map(section => plan.modules.stops.items.find(item => item.id === section.item).data.title)
    assert.deepEqual(await result.locator('dd').allTextContents(), [stops('home')[0], stops('tour').join(' → ')])
    for (const sections of Object.values(plan.pages).map(p => p.sections)) {
      for (const section of sections)
        assert.equal(snippet.pages[section.page][section.index], section.selector)
    }
  }
  await page.getByRole('link', { name: 'Quick start' }).click()
  assert.match(await page.locator('.steps code').innerText(), /npm ci\nnpm run demo -- homepage/)
  await page.getByRole('button', { name: 'Copy commands' }).click()
  await page.getByText('Commands copied').waitFor()
  assert.equal(await page.evaluate(() => window.copied), await page.locator('.steps code').innerText())
  const plain = await browser.newPage({ javaScriptEnabled: false })
  await plain.goto(url)
  assert.equal(await plain.locator('.site a.source').count(), 3)
  for (const href of await plain.locator('a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href'))))
    assert.ok(href.startsWith('https://github.com/ZackaryW/zstro') || href.startsWith('#') || href === '/', href)
  await plain.locator('[value=short]').check()
  assert.equal(await plain.locator('[data-edition="short"]').isVisible(), true)
})
