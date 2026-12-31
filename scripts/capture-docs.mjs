import { join, resolve } from 'node:path'
import { buildPages } from './pages.mjs'
import { chrome, serve } from '../tests/support.mjs'

// Capture the shipped sites without including a screenshot inside its own preview.
const examples = resolve('examples')
const output = resolve('.work/docs-captures')
const records = join(examples, 'homepage/src/[snippets]')
await buildPages(examples, output, '/')
const browser = await chrome()
const server = await serve(output)
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', locale: 'en-US' })
  page.setDefaultTimeout(8000)
  const captures = [
    // Record, page, final visible section, viewport width.
    ['pages', '/', '#overview', 930],
    ['templates', '/examples/gallery/', '#introduction', 820],
    ['code', '/docs/', '#installation', 720],
    ['collections', '/examples/pages/tour/', '[id="stops.market"]', 820],
    ['links', '/examples/pages/', '#welcome', 820],
    ['locales', '/examples/walks/en/', '#welcome', 920],
    ['variants', '/examples/pages/short/', '[id="stops.market"]', 850],
    ['pocket', '/examples/walks/pocket/', '#welcome', 920],
  ]
  for (const [name, path, selector, width] of captures) {
    await page.setViewportSize({ width, height: 1050 })
    await page.goto(server.url + path)
    if (name === 'locales') await page.locator('.zs-language summary').click()
    const end = page.locator(selector)
    await end.waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every(img =>
      !img.checkVisibility() || img.getBoundingClientRect().top >= innerHeight ||
      (img.complete && img.naturalWidth > 0)
    ))
    const file = join(records, name + '.png')
    if (name === 'code') {
      await end.scrollIntoViewIfNeeded()
      const { y, height } = await end.boundingBox()
      const top = y + await page.evaluate(() => scrollY)
      await page.screenshot({
        path: file, animations: 'disabled', fullPage: true,
        clip: { x: 0, y: Math.ceil(top), width, height: Math.floor(height) },
      })
    } else {
      const { y, height } = await end.boundingBox()
      await page.screenshot({
        path: file, animations: 'disabled', clip: { x: 0, y: 0, width, height: Math.ceil(y + height) },
      })
    }
    console.log('Captured', name, 'from', path)
  }
} finally {
  server.close()
  await browser.close()
}
