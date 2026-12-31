import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preview } from './preview.mjs'

const stops = ['harbor', 'market', 'observatory', 'tram']
const labels = {
  en: ['Departure time', 'The harbor', '4:00 pm · 0 km', 'next day'],
  fr: ['Heure de départ', 'Le port', '16 h · 0 km', 'le lendemain'],
  'pt-BR': ['Horário de saída', 'O porto', '16h · 0 km', 'dia seguinte'],
}

for (const variant of ['default', 'pocket']) {
  test('City walks updates the localized timetable and keeps native stop links in ' + variant, async t => {
    const { page, url, browser } = await preview(t, 'walks', undefined, variant)
    const native = await browser.newPage({ javaScriptEnabled: false })
    const pocket = variant === 'pocket'
    for (const lang of pocket ? ['fr'] : Object.keys(labels)) {
      const [label, harbor, sample, nextDay] = labels[lang]
      const walk = url + (pocket ? '/' : '/' + lang.toLowerCase() + '/') + 'welcome/'
      await page.goto(walk + '#overview')
      const start = page.getByLabel(label)
      assert.equal(await start.inputValue(), '16:00')
      const estimates = page.locator('#overview ol span')
      await start.fill('08:15')
      const times = await estimates.allInnerTexts()
      assert.deepEqual(times.map(time => time.match(/\d+:\d+/)[0].padStart(5, '0')),
        ['08:15', '08:35', '09:20', '09:45'])
      await start.fill('23:40')
      const late = await estimates.allInnerTexts()
      assert.deepEqual(late.map(time => time.includes(nextDay)), [false, true, true, true])
      assert.match(late[1], lang === 'en' ? /^12:00\sAM/ : /^0?0:00/)
      assert.match(late[3], lang === 'en' ? /^1:10\sAM/ : /^0?1:10/)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

      await native.goto(walk + '#overview')
      assert.equal(await native.getByLabel(label).isVisible(), false)
      assert.equal(await native.locator('#overview ol span').first().innerText(), sample)
      for (const visitor of [page, native]) {
        const links = visitor.locator('#overview ol a')
        assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)),
          stops.map(id => walk + '#gallery.' + id))
        await links.first().press('Enter')
        await visitor.waitForURL(walk + '#gallery.harbor')
        assert.equal(await visitor.innerText('[id="gallery.harbor"] h3'), harbor)
      }
    }
  })
}
