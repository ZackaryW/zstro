import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { reportSite } from '../../dist/core/authoring.js'
import { loadSite, loadSitePlans } from '../../dist/core/index.js'

function site(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-code-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(file, data) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), stringify(data))
  }
  const config = {
    version: 1, sources: ['src'],
    modules: { install: 'std/code', snippets: { template: 'std/code' }, intro: 'std/article' },
    pages: { home: ['intro'], docs: ['install', 'snippets[]'] },
  }
  put('zstro.yaml', config)
  put('src/install/data.yaml', { code: 'npm ci' })
  put('src/[snippets]/data.yaml', { title: 'Samples' })
  return { root, config, put }
}

test('expand code records in rank order without requiring code on collection metadata', t => {
  const { root, config, put } = site(t)
  assert.deepEqual(loadSite(root).documents[1].sections, ['install'])
  put('src/[snippets]/a.yaml', { order: 30, code: 'a' })
  put('src/[snippets]/b.yaml', { order: 10, code: 'b' })
  put('zstro.yaml', { ...config, pages: { ...config.pages, one: ['snippets[a]'], all: ['snippets'] } })
  assert.deepEqual(loadSite(root).documents.map(doc => doc.sections), [
    ['intro'], ['install', 'snippets.b', 'snippets.a'], ['snippets.a'], ['snippets'],
  ])
})

test('check, inspect and build identify the code field and its owner', t => {
  const { root, put } = site(t)
  for (const [file, data, module, item] of [
    ['src/install/data.yaml', { title: 'Missing' }, 'install'],
    ['src/[snippets]/a.yaml', { code: 42 }, 'snippets', 'a'],
    ['src/snippets_2/data.yaml', { code: null }, 'snippets', '2'],
  ]) {
    put(file, data)
    const check = reportSite(root, false)
    assert.deepEqual(reportSite(root, true), check)
    assert.equal(check.valid, false)
    const [error] = check.errors
    assert.deepEqual([error.file, error.module, error.item, error.field], [file, module, item, 'code'])
    assert.throws(() => loadSite(root), { message: error.message })
    put(file, { code: '' })
  }
})

test('only literal source skips localization and copy labels use optional global terms', t => {
  const { root, config, put } = site(t)
  const localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
  put('zstro.yaml', { ...config, localization })
  const en = { 'ui.languageMenu': 'Language', name: 'Guide' }
  const fr = { 'ui.languageMenu': 'Langue', name: 'Exemple' }
  put('locale.yaml', { en, fr })
  const code = '  {name} {{name}}\n  <a>{missing}</a>\n'
  put('src/install/data.yaml', { code, title: '{name}' })
  put('src/[snippets]/a.yaml', { code, description: '{name}', metadata: { code: '{name}' } })
  put('src/intro/data.yaml', { code: '{name}' })
  for (const plan of Object.values(loadSitePlans(root).plans)) {
    const name = plan.lang === 'en' ? en.name : fr.name
    assert.deepEqual(plan.modules.install.data, { code, title: name })
    assert.deepEqual(plan.modules.snippets.items[0].data, { code, description: name, metadata: { code: name } })
    assert.equal(plan.modules.intro.data.code, name)
    assert.deepEqual(Object.keys(plan.ui), ['languageMenu'])
  }
  put('locale.yaml', {
    en: { ...en, 'ui.copyCode': 'Copy', 'ui.copied': 'Copied', 'ui.copyFallback': 'Select the text' },
    fr: { ...fr, 'ui.copyCode': 'Copier', 'ui.copied': 'Copié' },
  })
  const { plans } = loadSitePlans(root, { debug: true, onWarning() {} })
  assert.deepEqual(plans.fr.ui, {
    languageMenu: 'Langue', copyCode: 'Copier', copied: 'Copié', copyFallback: 'Select the text',
  })
  assert.deepEqual(Object.keys(plans.fr.warnings), ['ui.copyFallback'])
})
