import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs, { existsSync, readFileSync, symlinkSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { resolve } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { loadSitePlans } from '../../dist/core/index.js'
import { localized, sample, site } from '../submission.mjs'

const cli = resolve('dist/cli.js')
function invoke(cwd, args, status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.status, status, result.stderr)
  return result
}

test('ingest accepts a JSON filename in the current site and reports only changed source paths', t => {
  const { root, put, files, path } = site(t)
  const before = files()
  for (const command of ['check', 'inspect']) {
    const report = JSON.parse(invoke(root, [command, '--json']).stdout)
    assert.equal(report.valid, true)
    assert.ok(!('ingest' in report))
  }
  assert.deepEqual(files(), before)
  const payload = { ...sample, data: { order: 50, title: '{literal}', body: '$(no command)' } }
  put('input/request.json', JSON.stringify(payload))
  const args = ['ingest', 'input/request.json']
  const file = 'src/[gallery]/clock-tower.yaml'
  assert.deepEqual(JSON.parse(invoke(root, args).stdout), { files: [file] })
  assert.deepEqual(parse(readFileSync(path(file), 'utf8')), payload.data)
  assert.ok(!existsSync(path('src/[gallery]/locale.yaml')))
  const installed = files()
  assert.deepEqual(JSON.parse(invoke(root, args).stdout), { files: [] })
  assert.deepEqual(files(), installed)

  put('bad.json', '{"token":"do-not-echo"')
  const malformed = invoke(root, ['ingest', 'bad.json'], 1)
  assert.match(malformed.stderr, /JSON/)
  assert.doesNotMatch(malformed.stderr, /do-not-echo/)
  for (const suffix of [[], ['input/request.json', '--json'], ['input/request.json', '--debug']]) {
    assert.match(invoke(root, ['ingest', ...suffix], 1).stderr, /Usage:/)
  }
})

test('validated policy is opt-in, identifies bad declarations offline and preserves ordinary sites', async t => {
  const { root, put, config, files } = site(t)
  const { ingest } = await import('../../dist/ingest/index.js')
  const { ingest: policy, ...plain } = config
  put('zstro.yaml', plain)
  assert.equal(JSON.parse(invoke(root, ['check', '--json']).stdout).valid, true)
  await assert.rejects(ingest(root, sample), /ingest/)
  for (const bad of [
    { modules: { absent: policy.modules.gallery } },
    { modules: { gallery: { source: '../other', fields: ['title'] } } },
    { modules: { gallery: { source: 'src', fields: ['title', 'title'] } } },
    { modules: { guide: { source: 'src', fields: ['title'] } } },
    { modules: { gallery: { source: 'src', fields: ['__proto__'] } } },
    { ...policy, extra: true },
  ]) {
    put('zstro.yaml', { ...plain, ingest: bad })
    const before = files()
    const e = JSON.parse(invoke(root, ['inspect', '--json'], 1).stdout).errors[0]
    assert.equal(e.file, 'zstro.yaml')
    assert.match(e.field, /^ingest/)
    assert.deepEqual(files(), before)
  }
})

test('a restricted default build still requires submissions for all source languages', async t => {
  const { root, config, put } = site(t, { translated: true })
  const { ingest } = await import('../../dist/ingest/index.js')
  put('zstro.yaml', { ...config, variants: { default: { locales: ['fr'] }, full: {} } })
  await assert.rejects(ingest(root, { ...localized, text: { fr: localized.text.fr } }), /ingest\.text\.en/)
  await ingest(root, localized)
  assert.deepEqual(Object.keys(loadSitePlans(root).plans), ['fr'])
  const { plans } = loadSitePlans(root, { variant: 'full' })
  assert.equal(plans.en.modules.gallery.items[0].data.title, localized.text.en.title)
})

test('localized ingestion extends the one module dictionary across roots and escapes literal phrases', async t => {
  const { root, put, path, files } = site(t, { translated: true })
  const { ingest } = await import('../../dist/ingest/index.js')
  const dictionary = 'second/[gallery]/locale.yaml'
  put(dictionary, '# Existing notes\nen: { heading: Harbor }\nfr: { heading: Port }\n')
  const changed = await ingest(root, localized)
  assert.deepEqual(changed.sort(), [dictionary, 'src/[gallery]/clock-tower.yaml'])
  assert.ok(!existsSync(path('src/[gallery]/locale.yaml')))
  assert.match(readFileSync(path(dictionary), 'utf8'), /# Existing notes/)
  const translations = parse(readFileSync(path(dictionary), 'utf8'))
  assert.equal(translations.en.heading, 'Harbor')
  assert.equal(translations.fr.heading, 'Port')
  const { plans } = loadSitePlans(root)
  for (const [language, plan] of Object.entries(plans)) {
    const [item] = plan.modules.gallery.items
    assert.deepEqual(item.data, { ...localized.data, ...localized.text[language] })
  }
  const installed = files()
  assert.deepEqual(await ingest(root, localized), [])
  await assert.rejects(ingest(root, { ...localized, data: { order: -1 } }), /conflict/i)
  assert.deepEqual(files(), installed)
})

test('malformed payloads, locale gaps, reserved IDs and unknown fields leave no side effects', async t => {
  const { root, files } = site(t, { translated: true })
  const { ingest } = await import('../../dist/ingest/index.js')
  const before = files()
  for (const patch of [
    { version: 2 }, { source: 'second' }, { module: 'guide' }, { module: 'constructor' },
    { data: { title: 'overlaps' } }, { data: { order: '10' } }, { data: { order: 1.5 } },
    { data: { path: '/tmp' } }, { data: null }, { text: { en: localized.text.en } },
    { text: { ...localized.text, es: {} } }, { text: { ...localized.text, fr: { title: 'Missing body' } } },
    { text: { en: { alt: 1 }, fr: { alt: true } } },
    ...['../bad', 'a/b', 'a\\b', 'data', 'locale', 'NUL', 'con', 'Test', 'x.json', '.', ''].map(id => ({ id })),
  ]) {
    await assert.rejects(ingest(root, { ...localized, ...patch }), /invalid|expected|unknown|ingest|allow|unsupported/i)
    assert.deepEqual(files(), before)
  }
})

test('cross-source conflicts and links cannot overwrite existing records or redirect writes', async t => {
  const { ingest } = await import('../../dist/ingest/index.js')
  for (const [file, value] of [
    ['second/[gallery]/clock-tower.yaml', sample.data],
    ['second/[gallery]/clock-tower.jpg', 'existing cover'],
    ['second/[gallery]/CLOCK-TOWER.yaml', sample.data],
    ['src/[gallery]/locale.yaml', { en: { 'clock-tower.title': 'Existing' } }],
  ]) {
    const { root, put, files } = site(t, { translated: true })
    put(file, value)
    const before = files()
    await assert.rejects(ingest(root, localized), /conflict/i)
    assert.deepEqual(files(), before)
  }
  const { root, files, path } = site(t)
  symlinkSync(path('zstro.yaml'), path('src/[gallery]/clock-tower.yaml'))
  const before = files()
  await assert.rejects(ingest(root, sample), /symlink/i)
  assert.deepEqual(files(), before)
})

test('failure while replacing a dictionary rolls the new item back', async t => {
  const { root, put, files, path } = site(t, { translated: true })
  const { ingest } = await import('../../dist/ingest/index.js')
  const dict = 'src/[gallery]/locale.yaml'
  put(dict, { en: { intro: 'Welcome' } })
  const original = fs.renameSync
  const before = files()
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === path(dict)) {
      assert.ok(existsSync(path('src/[gallery]/clock-tower.yaml')))
      throw Error('Simulated failure')
    }
    original(from, to)
  })
  syncBuiltinESMExports()
  try {
    await assert.rejects(ingest(root, localized), /Simulated failure/)
    assert.deepEqual(files(), before)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
})
