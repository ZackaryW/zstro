import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { loadSite } from '../../dist/core/index.js'
import { preview } from './preview.mjs'

async function checkGuideLink(link) {
  await link.hover()
  const style = await link.evaluate(el => {
    const { color, backgroundColor, textDecorationLine } = getComputedStyle(el)
    return { color, backgroundColor, textDecorationLine }
  })
  assert.notEqual(style.color, style.backgroundColor, await link.innerText())
  assert.equal(style.textDecorationLine, 'underline')
}

async function checkPreviews(page, records, width) {
  await page.setViewportSize({ width, height: 800 })
  for (const { id, data } of records) {
    const section = page.locator('[id="snippets.' + id + '"]')
    const image = section.locator('.zs-media img')
    await image.scrollIntoViewIfNeeded()
    await image.evaluate(img => img.decode())
    assert.ok(data.alt?.trim(), id)
    assert.equal(await image.getAttribute('alt'), data.alt, id)
    assert.ok(await image.evaluate(img => img.closest('a')?.href === img.currentSrc), id)
    assert.ok(await image.evaluate(img => img.naturalWidth > 0 && new URL(img.currentSrc).origin === location.origin), id)
    const code = await section.locator('pre').boundingBox()
    const result = await image.boundingBox()
    assert.ok(result?.width > 0 && result.height > 0, id)
    if (width === 1280) {
      assert.ok(code.x + code.width <= result.x, id)
      const overlap = Math.min(code.y + code.height, result.y + result.height) - Math.max(code.y, result.y)
      assert.ok(overlap >= Math.min(code.height, result.height) / 2, id)
    } else {
      assert.ok(code.y + code.height <= result.y, id)
    }
    const source = section.locator('a.zs-action')
    const link = await source.boundingBox()
    assert.ok(link.y >= Math.max(code.y + code.height, result.y + result.height), id)
    await checkGuideLink(source)
  }
  await checkGuideLink(page.locator('#installation .zs-action'))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
}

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
  for (const image of await page.locator('img:visible').all()) {
    await image.scrollIntoViewIfNeeded()
    await image.evaluate(el => el.decode())
  }
  for (const width of [320, 375, 768, 820, 1366]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
  }
  await page.getByRole('link', { name: 'Variants', exact: true }).click()
  assert.equal(await page.locator('pre, code').count(), 0)
  for (const variant of ['default', 'short']) {
    const plan = loadSite(join(root, '../pages'), { variant })
    const result = page.locator('[data-edition="' + variant + '"]')
    await page.getByRole('radio', { name: variant }).check()
    assert.equal(await page.locator('.result:visible').count(), 1)
    const stops = name => plan.pages[name].sections.filter(section => section.item)
      .map(section => plan.modules.stops.items.find(item => item.id === section.item).data.title)
    assert.deepEqual(await result.locator('dd').allTextContents(), [stops('home')[0], stops('tour').join(' → ')])
    const preview = page.locator('.tour-preview figure:visible')
    await preview.locator('img').evaluate(el => el.decode())
    assert.equal(await preview.locator('strong').innerText(), stops('home')[0])
    assert.equal(await preview.getAttribute('data-edition'), variant)
  }
  await page.getByRole('link', { name: 'Read the docs' }).click()
  assert.equal(page.url(), url + '/docs/#introduction')
  for (const width of [320, 390, 768, 864, 1366]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
  }
  const installation = page.locator('#installation')
  assert.match(await installation.locator('code').innerText(), /npm ci\nnpm run demo -- homepage/)
  const records = loadSite(root).modules.snippets.items
  assert.equal(await page.locator('pre code').count(), records.length + 1)
  await checkPreviews(page, records, 1280)
  for (const { id, data } of records) {
    const section = page.locator('[id="snippets.' + id + '"]')
    const sample = parse(await section.locator('code').textContent())
    const path = data.eyebrow
    const source = parse(readFileSync(join(root, '..', path), 'utf8'))
    assert.equal(await section.locator('a.zs-action').getAttribute('href'),
      'https://github.com/ZackaryW/zstro/blob/main/examples/' + path)
    // Compare entire selectors in order, even when a sample omits other pages.
    for (const [key, value] of Object.entries(sample)) {
      if (key === 'pages' || key === 'modules') {
        for (const [name, part] of Object.entries(value)) assert.deepEqual(part, source[key][name], id)
      } else assert.deepEqual(value, source[key], id)
    }
    await section.getByRole('button', { name: 'Copy code' }).click()
    await section.getByRole('status').filter({ hasText: 'Copied' }).waitFor()
    assert.equal(await page.evaluate(() => window.copied), data.code)
  }
  const plain = await browser.newPage({ javaScriptEnabled: false })
  await plain.goto(url)
  assert.equal(await plain.locator('.site a.source').count(), 3)
  assert.equal(await plain.locator('code').count(), 0)
  await plain.locator('[value=short]').check()
  assert.ok(await plain.locator('.result[data-edition="short"]').isVisible())
  await plain.getByRole('link', { name: 'Start the guide' }).click()
  assert.equal(plain.url(), url + '/docs/#installation')
  await plain.getByRole('link', { name: 'Collections', exact: true }).click()
  assert.equal(plain.url(), url + '/docs/#snippets.collections')
  assert.ok(await plain.locator('[id="snippets.collections"] code').isVisible())
  await checkPreviews(plain, records, 375)
  await plain.getByRole('link', { name: 'Explore the demos' }).click()
  assert.equal(plain.url(), url + '/#examples')
})
