import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { loadSite } from '../../dist/core/index.js'
import { reportSite } from '../../dist/core/authoring.js'

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-loading-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src'))
  return (loading, local) => {
    const modules = {
      welcome: { template: 'std/hero', loading: local },
      gallery: 'std/gallery',
      other: { template: 'std/article', parent: 'welcome' },
    }
    writeFileSync(join(root, 'zstro.yaml'), JSON.stringify({ version: 1, sources: ['src'], loading, modules }))
    return root
  }
}

test('resolve module and image policies independently, regardless of parent or shorthand', t => {
  const set = setup(t)
  assert.deepEqual(loadSite(set()).modules.gallery.loading, { images: 'auto', modules: 'eager' })
  const site = { images: 'lazy', modules: 'lazy' }
  const { modules } = loadSite(set(site, { modules: 'eager' }))
  assert.deepEqual(modules.welcome.loading, { images: 'lazy', modules: 'eager' })
  assert.deepEqual(modules.gallery.loading, site)
  assert.deepEqual(modules.other.loading, site)
  assert.deepEqual(loadSite(set(site, { images: 'auto' })).modules.welcome.loading, { images: 'auto', modules: 'lazy' })
})

test('check and inspect agree on the exact invalid loading field', t => {
  const set = setup(t)
  for (const [value, key] of [[false, ''], [null, ''], [[], ''], [{ images: false }, '.images'],
    [{ modules: 'auto' }, '.modules'], [{ image: 'lazy' }, '.image'], [{ images: null }, '.images']]) {
    for (const local of [true, false]) {
      const root = local ? set(undefined, value) : set(value)
      const check = reportSite(root, false)
      assert.deepEqual(reportSite(root, true).errors, check.errors)
      assert.equal(check.valid, false)
      const error = check.errors[0]
      assert.equal(error.file, 'zstro.yaml')
      assert.equal(error.module, local ? 'welcome' : undefined)
      assert.equal(error.field, (local ? 'modules.welcome.' : '') + 'loading' + key)
    }
  }
})
