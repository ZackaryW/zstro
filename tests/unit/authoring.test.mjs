import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'

const cli = resolve('dist/cli.js')
const clean = { schemaVersion: 1, valid: true, warnings: [], errors: [] }

function site(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro authoring '))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(name, value) {
    const path = join(root, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, typeof value === 'string' ? value : stringify(value))
  }
  put('zstro.yaml', {
    version: 1, sources: ['src'], modules: { gallery: 'std/gallery' },
    localization: { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } },
  })
  put('src/[gallery]/pier.yaml', { title: '{heading}' })
  const en = { heading: 'Visit {venue}', venue: 'the harbor', 'ui.languageMenu': 'Language' }
  const fr = { heading: 'Visiter {venue}', venue: 'le port', 'ui.languageMenu': 'Langue' }
  put('locale.yaml', { en, fr })
  return { root, put, en, fr }
}

function report(command, root, status = 0, cwd = process.cwd()) {
  const args = [cli, command, ...root ? [root] : [], '--json']
  const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 5000 })
  assert.ifError(result.error)
  assert.equal(result.status, status, result.stderr)
  assert.equal(result.stderr, '')
  assert.ok(result.stdout.endsWith('\n'))
  const json = JSON.parse(result.stdout)
  assert.equal(json.schemaVersion, 1)
  assert.equal(json.valid, status === 0)
  assert.equal(json.errors.length, status)
  assert.ok(Array.isArray(json.warnings))
  return json
}

test('check returns one clean report for a directory or the current site', t => {
  const { root } = site(t)
  assert.deepEqual(report('check', root), clean)
  assert.deepEqual(report('check', undefined, 0, root), clean)
})

test('check locates every use of a cached fallback and distinguishes shared UI labels', t => {
  const { root, en, fr, put } = site(t)
  delete fr.venue
  delete fr['ui.languageMenu']
  put('locale.yaml', { en, fr })
  put('src/[gallery]/pier.yaml', { title: '{heading}', list: [{ label: '{heading}' }] })
  const { warnings } = report('check', root)
  assert.equal(warnings.length, 3)
  const [ui, ...uses] = warnings
  assert.equal(ui.file, 'locale.yaml')
  assert.equal(ui.field, 'ui.languageMenu')
  assert.equal(ui.module, undefined)
  assert.equal(ui.item, undefined)
  assert.deepEqual(uses.map(w => w.field), ['title', 'list.0.label'])
  for (const warning of uses) {
    const { field, message, ...details } = warning
    assert.match(message, /venue/)
    assert.deepEqual(details, {
      code: 'missing_translation', locale: 'fr', fallback: 'en',
      module: 'gallery', item: 'pier', file: 'src/[gallery]/pier.yaml',
      key: 'venue', chain: ['heading', 'venue'],
    })
  }
})

test('check keeps previous warnings and identifies missing keys and cycles in another locale', t => {
  const { root, en, fr, put } = site(t)
  delete fr['ui.languageMenu']
  for (const [value, code, chain] of [
    ['{unknown}', 'unresolved_translation', ['heading', 'venue', 'unknown']],
    ['{heading}', 'translation_cycle', ['heading', 'venue', 'heading']],
  ]) {
    put('locale.yaml', { en, fr: { ...fr, venue: value } })
    const result = report('check', root, 1)
    assert.deepEqual(result.warnings.map(w => w.key), ['ui.languageMenu'])
    const { message, ...error } = result.errors[0]
    assert.ok(message)
    assert.deepEqual(error, { code, chain, key: chain.at(-1), locale: 'fr',
      file: 'src/[gallery]/pier.yaml', field: 'title', module: 'gallery', item: 'pier' })
  }
})

test('unsupported JSON requests fail before starting a server or build', t => {
  const { root } = site(t)
  for (const command of ['dev', 'build']) {
    const result = spawnSync(process.execPath, [cli, command, '--json'], {
      cwd: root, encoding: 'utf8', timeout: 3000,
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Usage:/)
  }
})

test('invalid inputs report the affected file without leaking paths, stacks or YAML excerpts', t => {
  const { root, put } = site(t)
  function checkError(code, file) {
    const result = report('check', root, 1)
    const [error] = result.errors
    assert.equal(error.code, code)
    assert.equal(error.file, file)
    assert.ok(error.message)
    assert.equal(error.stack, undefined)
    assert.ok(!JSON.stringify(result).includes(root))
    assert.doesNotMatch(error.message, /private-sample|\n\s+at /)
    return error
  }
  rmSync(join(root, 'locale.yaml'))
  checkError('invalid_site', 'locale.yaml')
  put('zstro.yaml', { version: 1, sources: ['src'], modules: { gallery: 'std/gallery' } })
  put('src/[gallery]/pier.yaml', 'title: [private-sample')
  checkError('invalid_yaml', 'src/[gallery]/pier.yaml')
  put('src/[gallery]/pier.yaml', { title: 'Pier' })
  put('src/gallery_01/data.yaml', { title: 'First' })
  put('src/[gallery]/1.yaml', { title: 'Same ID' })
  const duplicate = report('check', root, 1).errors[0]
  assert.equal(duplicate.code, 'duplicate_item')
  assert.equal(duplicate.module, 'gallery')
  assert.equal(duplicate.item, '1')
  assert.ok(['src/[gallery]/1.yaml', 'src/gallery_01/data.yaml'].includes(duplicate.file))
  put('zstro.yaml', { version: 1, sources: ['src'], modules: {
    gallery: { template: 'std/gallery', parent: 'absent' },
  } })
  const invalid = checkError('invalid_site', 'zstro.yaml')
  assert.equal(invalid.module, 'gallery')
  assert.equal(invalid.field, 'modules.gallery.parent')
  put('zstro.yaml', { version: 1, sources: [root], modules: { gallery: 'std/gallery' } })
  checkError('invalid_site', 'zstro.yaml')
  rmSync(join(root, 'zstro.yaml'))
  checkError('invalid_site', 'zstro.yaml')
})
