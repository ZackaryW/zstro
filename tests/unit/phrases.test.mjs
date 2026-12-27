import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { parse, stringify } from 'yaml'
import * as core from '../../dist/core/index.js'

function walks(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-phrases-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src/welcome'), { recursive: true })
  mkdirSync(join(root, 'src/[gallery]'))
  const read = name => parse(readFileSync(join(root, name), 'utf8'))
  const put = (name, data) => writeFileSync(join(root, name), stringify(data))
  put('zstro.yaml', {
    version: 1, title: '{siteTitle}', sources: ['src'],
    localization: { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } },
    modules: { welcome: 'std/hero', gallery: { template: 'std/gallery', parent: 'welcome' } },
  })
  put('src/welcome/data.yaml', { title: '{heading}' })
  put('src/[gallery]/data.yaml', { title: '{heading}' })
  put('src/[gallery]/harbor.yaml', { title: '{harbor}' })
  put('src/[gallery]/locale.yaml', { en: { venue: 'the waterfront' }, fr: { venue: 'les quais' } })
  const messages = {
    en: {
      siteTitle: 'City walks', heading: 'Visit {venue}', venue: 'the museum', harbor: 'The harbor',
      'ui.languageMenu': 'Choose language', 'ui.close': 'Close', 'tour.name': '{venue}',
    },
    fr: {
      siteTitle: 'Balades en ville', heading: 'Visiter {venue}', venue: 'le musée', harbor: 'Le port',
      'ui.languageMenu': 'Choisir la langue', 'ui.close': 'Fermer',
    },
  }
  put('locale.yaml', messages)
  const warnings = []
  const load = (debug = false) => {
    put('locale.yaml', messages)
    return core.loadSitePlans(root, { debug, onWarning: message => warnings.push(message) })
  }
  return { root, messages, read, put, warnings, load }
}

test('a shared phrase uses its calling module and preserves escaped terms and plain text', t => {
  const { root, load, put, messages, warnings } = walks(t)
  assert.equal(core.loadSite(root).modules.gallery.data.title, 'Visit the waterfront')
  messages.fr['tour.name'] = '<i>{venue}</i> / {{heading}}'
  messages.fr.siteTitle = '{heading}'
  put('src/[gallery]/harbor.yaml', {
    title: '{harbor}', fields: [{ '{key}': '{tour.name} {venue} {venue}' }, false, null, 3],
  })
  put('src/[gallery]/harbor.png', '')
  const { plans, plan } = load()
  assert.equal(plan, plans.en)
  assert.equal(plans.fr.lang, 'fr')
  assert.equal(plans.fr.title, 'Visiter le musée')
  assert.equal(plans.fr.modules.welcome.data.title, 'Visiter le musée')
  const gallery = plans.fr.modules.gallery
  assert.equal(gallery.data.title, 'Visiter les quais')
  assert.deepEqual(gallery.items[0], {
    id: 'harbor', images: [join(root, 'src/[gallery]/harbor.png')],
    data: { title: 'Le port', fields: [{ '{key}': '<i>les quais</i> / {heading} les quais les quais' }, false, null, 3] },
  })
  assert.equal(plan.modules.gallery.items[0].data.title, 'The harbor')
  assert.deepEqual(warnings, [])
  gallery.items[0].images.pop()
  assert.equal(plan.modules.gallery.items[0].images.length, 1)
})

test('numbered records use ordinary module dictionaries without inheriting parent terms', t => {
  const { root, read, put, load } = walks(t)
  const config = read('zstro.yaml')
  config.modules.notes = { template: 'std/article', parent: 'gallery' }
  put('zstro.yaml', config)
  for (const dir of ['notes', 'notes_1', 'notes_2']) {
    mkdirSync(join(root, 'src', dir))
  }
  put('src/notes/locale.yaml', { fr: { extra: 'Info' }, en: { extra: 'Note' } })
  for (const i of [1, 2]) put('src/notes_' + i + '/data.yaml', { title: '{extra} {heading}' })
  assert.deepEqual(load().plans.fr.modules.notes.items.map(i => i.data.title),
    ['Info Visiter le musée', 'Info Visiter le musée'])
})

test('only missing terms fall back, and cached chains warn at every affected field', t => {
  const { put, load, messages, warnings, root } = walks(t)
  messages.en.extra = 'global'
  messages.en.ride = 'See {extra}'
  messages.fr.ride = 'Voir {extra}'
  messages.en.trip = 'Walk to {venue}'
  put('src/[gallery]/locale.yaml', {
    en: { extra: 'local', venue: 'the wharf', harbor: 'Local port' },
    fr: { venue: 'le quai' },
  })
  put('src/[gallery]/harbor.yaml', {
    title: '{ride} {ride}', fields: ['{ride}'], text: '{harbor} {trip}', fixed: '{{missing}}',
  })
  const item = load().plans.fr.modules.gallery.items[0]
  assert.deepEqual(item.data, {
    title: 'Voir local Voir local', fields: ['Voir local'], text: 'Le port Walk to the wharf', fixed: '{missing}',
  })
  assert.equal('warnings' in item, false)
  assert.equal(warnings.length, 3)
  for (const warning of warnings) {
    assert.match(warning, /\bfr\b.*\ben\b/)
    assert.match(warning, /src\/\[gallery\]\/harbor.yaml/)
    assert.ok(!warning.includes(root))
  }
  for (const field of ['title', 'fields.0']) {
    assert.ok(warnings.some(warning => warning.includes(field) && /ride.*extra/.test(warning)))
  }
  const debug = load(true).plans.fr.modules.gallery.items[0]
  assert.deepEqual(debug.warnings.title, warnings.filter(w => w.includes('title')).slice(0, 1))
})

test('resolve framework labels globally and report missing shared UI text', t => {
  const { read, put, messages, load } = walks(t)
  const config = read('zstro.yaml')
  config.modules.welcome = 'std/modal'
  put('zstro.yaml', config)
  put('src/welcome/locale.yaml', { fr: { 'ui.close': 'Local' } })
  assert.deepEqual(load().plans.fr.ui, { languageMenu: 'Choisir la langue', close: 'Fermer' })
  delete messages.en['ui.close']
  assert.throws(load, /ui\.close/)
})

test('reject cycles across scopes, invalid defaults and excessive expansion', t => {
  const { messages, load, put } = walks(t)
  put('src/[gallery]/locale.yaml', { fr: { venue: '{heading}' } })
  assert.throws(load, error => /fr/.test(error.message) && /gallery/.test(error.message)
    && /heading.*venue.*heading/.test(error.message) && /cycle/i.test(error.message))
  messages.fr.heading = '{heading}'
  assert.throws(load, /heading.*heading/)
  messages.fr.heading = '{unknown}'
  assert.throws(load, /heading.*unknown/)
  messages.fr.heading = '{n0}'
  for (let i = 0; i < 25; i++) messages.fr['n' + i] = ('{n' + (i + 1) + '}').repeat(2)
  messages.fr.n25 = 'x'
  assert.throws(load, /limit|excessive/i)
})

test('cached references still count towards expansion depth', t => {
  const { messages, load } = walks(t)
  for (let i = 0; i < 64; i++) messages.fr['k' + i] = '{k' + (i + 1) + '}'
  messages.fr.k64 = 'x'
  messages.fr.harbor = '{k2}{k1}'
  assert.throws(load, /depth limit/)
})

test('trailing literals count towards expanded output size', t => {
  const { messages, put, load } = walks(t)
  put('src/[gallery]/harbor.yaml', { title: '{harbor}!' })
  messages.fr.harbor = 'x'.repeat(1_000_000)
  assert.throws(load, /expansion limit/)
})

test('check inspects non-default languages and returns nonzero for a broken chain', t => {
  const { root, put, messages } = walks(t)
  const check = () => {
    put('locale.yaml', messages)
    return spawnSync(process.execPath, ['dist/cli.js', 'check', root], { encoding: 'utf8' })
  }
  messages.fr.harbor = 'Visiter {pier}'
  messages.en.pier = 'the pier'
  const result = check()
  assert.equal(result.status, 0)
  assert.match(result.stderr, /harbor.*pier/)
  delete messages.en.pier
  const invalid = check()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /harbor.*pier/)
  assert.match(invalid.stderr, /src\/\[gallery\]\/harbor.yaml/)
})
