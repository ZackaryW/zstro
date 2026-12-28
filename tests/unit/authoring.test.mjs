import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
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
  const args = [cli, command, ...(root ? [root] : []), '--json']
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

test('inspection reports the localized module tree and real override paths without copying content', () => {
  const result = report('inspect', 'examples/walks')
  const { modules, ...site } = result
  assert.deepEqual(site, {
    ...clean, title: 'City walks', variant: 'default', variants: ['default', 'pocket'],
    defaultLanguage: 'en', languages: ['en', 'fr', 'pt-BR'],
    translations: 'locale.yaml', roots: ['welcome', 'tips'],
  })
  assert.deepEqual(modules.welcome.children, ['overview', 'gallery', 'directions'])
  assert.deepEqual(modules.welcome.navigation, {
    section: '/#welcome', open: '/welcome/#gallery', entry: 'gallery', links: ['overview', 'gallery', 'directions'],
  })
  assert.deepEqual(modules.gallery, {
    navigation: { section: '/welcome/#gallery', open: '/welcome/gallery/#map', entry: 'map', links: [] },
    parent: 'welcome', children: ['map'], template: 'std/carousel', sources: ['src/[gallery]'],
    file: 'src/[gallery]/data.yaml', translations: 'src/[gallery]/locale.yaml',
    overrides: { index: 'src/mod_gallery/index.astro' },
    items: ['harbor', 'market', 'observatory', 'tram'].map((id, index) => ({
      id, order: (index + 1) * 10, file: 'src/[gallery]/' + id + '.yaml', images: ['src/[gallery]/' + id + '.svg'],
    })),
  })
  assert.equal(modules.welcome.parent, null)
  assert.deepEqual(modules.map.overrides, { card: 'src/mod_map/card.astro' })
  assert.ok(!JSON.stringify(result).includes(process.cwd()))
  assert.doesNotMatch(JSON.stringify(result), /le musée|The harbor|pier\.lead/)
})

test('inspection finds the seasonal tomato and keeps album order across sources', () => {
  const { modules, languages, translations } = report('inspect', 'examples/gallery')
  assert.deepEqual(languages, ['en'])
  assert.equal(translations, null)
  assert.equal(modules.introduction.navigation.open, '/introduction/#plants')
  assert.equal(modules.plants.navigation.open, '/introduction/plants/#care')
  assert.deepEqual(modules.plants.sources, ['src/[plants]', 'season/[plants]'])
  assert.deepEqual(modules.plants.items.at(-1), {
    id: 'tomato', file: 'season/[plants]/tomato.yaml',
    images: ['season/[plants]/tomato.svg', 'season/[plants]/tomato/01-flower.svg',
      'season/[plants]/tomato/02-fruit.svg'],
  })
  assert.deepEqual(modules.notes.sources, ['src/notes', 'src/notes_1', 'src/notes_2', 'src/notes_3'])
  assert.deepEqual(modules.plants.overrides, {
    body: 'src/mod_plants/body.astro', index: 'src/mod_plants/index.astro', card: 'src/mod_plants/card.astro',
  })
})

test('inspection preserves original filenames without executing components or writing files', t => {
  const { root, put } = site(t)
  put('zstro.yaml', { version: 1, lang: 'fr', sources: ['src'], modules: {
    gallery: 'std/gallery', notes: 'std/modal', extra: 'local',
  } })
  put('src/[gallery]/locale.yaml', { title: 'Locale' })
  put('src/[gallery]/photo.svg', '<svg/>')
  put('src/notes_02/data.yaml', {})
  put('src/notes_10/data.yaml', {})
  put('src/mod_extra/card.astro', '---\nthrow Error("must never execute")\n---\n')
  const snapshot = () => readdirSync(root, { recursive: true }).sort()
    .map(name => [name, statSync(join(root, name)).mtimeMs])
  const before = snapshot()
  const result = report('inspect', root)
  assert.deepEqual(report('inspect', undefined, 0, root), result)
  assert.deepEqual(snapshot(), before)
  assert.deepEqual(result.languages, ['fr'])
  assert.equal(result.translations, null)
  const { gallery, extra, notes } = result.modules
  assert.equal(gallery.translations, null)
  assert.deepEqual(gallery.items[0], { id: 'locale', file: 'src/[gallery]/locale.yaml', images: [] })
  assert.deepEqual(gallery.items[1], { id: 'photo', file: null, images: ['src/[gallery]/photo.svg'] })
  assert.deepEqual(notes.items, [
    { id: '2', file: 'src/notes_02/data.yaml', images: [] },
    { id: '10', file: 'src/notes_10/data.yaml', images: [] },
  ])
  assert.deepEqual(extra.sources, [])
  assert.equal(extra.file, null)
  assert.deepEqual(extra.items, [])
  const usage = spawnSync(process.execPath, [cli, 'inspect'], { cwd: root, encoding: 'utf8' })
  assert.equal(usage.status, 1)
  assert.match(usage.stderr, /inspect .*--json/)
})

test('inspection shares validation diagnostics and withholds partial inventory on failure', t => {
  const { root, put, en, fr } = site(t)
  delete fr.venue
  put('locale.yaml', { en, fr })
  const warnings = report('check', root).warnings
  assert.deepEqual(report('inspect', root).warnings, warnings)
  delete en.venue
  put('locale.yaml', { en, fr })
  assert.deepEqual(report('inspect', root, 1), report('check', root, 1))
  put('zstro.yaml', 'broken: [')
  assert.deepEqual(report('inspect', root, 1), report('check', root, 1))
})

for (const [href, source, missing] of [
  [{ module: 'care' }, { module: 'notes', item: '3', file: 'src/notes_3/data.yaml', field: 'href.module' }, /care/],
  [{ module: 'plants', item: 'tomato' }, { module: 'contact', file: 'src/contact/data.yaml', field: 'href.item' }, /tomato/],
]) {
  test(`check and inspect locate an invalid action in ${source.file}`, t => {
    const { root, put } = site(t)
    put('zstro.yaml', { version: 1, sources: ['src'], modules: {
      gallery: 'std/gallery', plants: 'std/gallery', notes: 'std/modal', contact: 'std/contact',
    } })
    put('src/[plants]/lettuce.yaml', { title: 'Lettuce' })
    put(source.file, { href })
    const result = report('check', root, 1)
    assert.deepEqual(report('inspect', root, 1), result)
    assert.ok(!('modules' in result))
    const { message, ...issue } = result.errors[0]
    assert.deepEqual(issue, { code: 'invalid_site', ...source })
    assert.match(message, missing)
  })
}

test('a failed phrase retains earlier fallback locations, including a cached term', t => {
  const { root, put, en, fr } = site(t)
  delete fr.venue
  put('locale.yaml', {
    en: { ...en, start: 'Visit {venue}' }, fr: { ...fr, heading: '{start} {unknown}', start: 'Visiter {venue}' },
  })
  put('src/[gallery]/pier.yaml', { intro: '{start}', title: '{heading}' })
  const result = report('check', root, 1)
  assert.deepEqual(result.warnings.map(({ field, chain }) => [field, chain]), [
    ['intro', ['start', 'venue']], ['title', ['heading', 'start', 'venue']],
  ])
  assert.deepEqual(result.errors[0].chain, ['heading', 'unknown'])
  assert.deepEqual(report('inspect', root, 1), result)
})

test('unknown declaration fields keep the path to their parent', t => {
  const { root, put } = site(t)
  put('zstro.yaml', { version: 1, sources: ['src'], modules: {
    gallery: { template: 'std/gallery', parnt: 'intro' },
  } })
  const [issue] = report('check', root, 1).errors
  assert.equal(issue.field, 'modules.gallery.parnt')
  assert.equal(issue.file, 'zstro.yaml')
})

test('JSON mode keeps raw YAML parser warnings off the console', t => {
  const { root, put } = site(t)
  put('src/[gallery]/pier.yaml', 'title: !unsupported private-sample')
  assert.deepEqual(report('check', root), clean)
  assert.doesNotMatch(JSON.stringify(report('inspect', root)), /private-sample/)
  put('src/[gallery]/pier.yaml', 'title: First\n---\ntitle: Another')
  assert.equal(report('check', root, 1).errors[0].code, 'invalid_yaml')
})

test('inspect separates a section from the action opening its children', t => {
  const { root, put } = site(t)
  const modules = {
    guide: { template: 'std/hero', entry: 'gallery', links: ['intro', 'gallery'] },
    intro: { template: 'std/article', parent: 'guide' },
    gallery: { template: 'std/gallery', parent: 'guide' },
  }
  const config = { version: 1, sources: ['src'], modules }
  put('zstro.yaml', config)
  const result = report('inspect', root)
  assert.deepEqual(result.modules.guide.navigation, {
    section: '/#guide', open: '/guide/#gallery', entry: 'gallery', links: ['intro', 'gallery'],
  })
  assert.deepEqual(result.modules.gallery.navigation, {
    section: '/guide/#gallery', open: null, entry: null, links: [],
  })

  modules.guide.links[1] = 'missing'
  put('zstro.yaml', config)
  const bad = report('inspect', root, 1)
  assert.deepEqual(bad, report('check', root, 1))
  assert.equal(bad.errors[0].file, 'zstro.yaml')
  assert.equal(bad.errors[0].module, 'guide')
  assert.equal(bad.errors[0].field, 'modules.guide.links.1')
  assert.ok(!('modules' in bad))
})

test('inspection exposes only explicit item ranks in the effective order', t => {
  const { root, put } = site(t)
  put('src/[gallery]/pier.yaml', { order: 0, body: 'Private copy' })
  put('src/[gallery]/arch.webp', '')
  put('src/gallery_02/data.yaml', { order: -5 })
  const result = report('inspect', root)
  assert.deepEqual(result.modules.gallery.items, [
    { id: '2', order: -5, file: 'src/gallery_02/data.yaml', images: [] },
    { id: 'pier', order: 0, file: 'src/[gallery]/pier.yaml', images: [] },
    { id: 'arch', file: null, images: ['src/[gallery]/arch.webp'] },
  ])
})

test('invalid item ranks point to the original numbered file in both reports', t => {
  const { root, put } = site(t)
  put('src/gallery_02/data.yaml', { order: '15' })
  const result = report('inspect', root, 1)
  assert.deepEqual(result, report('check', root, 1))
  assert.equal(result.modules, undefined)
  const { message, ...location } = result.errors[0]
  assert.match(message, /safe integer/)
  assert.deepEqual(location, { code: 'invalid_site', file: 'src/gallery_02/data.yaml',
    module: 'gallery', item: '2', field: 'order' })
})
