import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { localized, sample, site } from '../submission.mjs'
import { install, run } from '../support.mjs'

for (const translated of [false, true]) {
  test('packaged ingestion creates a buildable ' + (translated ? 'localized' : 'plain') + ' record', t => {
    const { root, path, put } = site(t, { root: install('ingest'), translated })
    const cli = (...args) => run(root, process.execPath, [join(root, 'node_modules/zstro/dist/cli.js'), ...args])
    const payload = translated ? localized : sample
    put('input.json', JSON.stringify(payload))
    const { files } = JSON.parse(cli('ingest', 'input.json'))
    assert.deepEqual(files, ['src/[gallery]/clock-tower.yaml', ...(translated ? ['src/[gallery]/locale.yaml'] : [])])
    const { gallery } = JSON.parse(cli('inspect', '--json')).modules
    assert.equal(gallery.items[0].file, files[0])
    assert.equal(gallery.translations, files[1] ?? null)
    assert.deepEqual(JSON.parse(cli('check', '--json')).errors, [])
    cli('build')
    for (const lang of translated ? ['en', 'fr'] : ['']) {
      const html = readFileSync(path('dist/' + lang + '/index.html'), 'utf8')
      assert.ok(html.includes((payload.text?.[lang] ?? payload.data).title))
      assert.ok(html.includes('id="gallery.clock-tower"'))
      assert.ok(!html.includes('ingest.modules'))
    }
  })
}
