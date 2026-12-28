import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { stringify } from 'yaml'
import { loadSite, loadSitePlans } from '../../dist/core/index.js'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'zstro-variants-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src'))
  const site = { version: 1, sources: ['src'], modules: { banner: 'std/hero' }, pages: { home: ['banner'] } }
  function declare(variants) {
    writeFileSync(join(root, 'zstro.yaml'), stringify({ ...site, variants }))
  }
  return { root, declare, site }
}

test('selection is exact and independent of declaration order', t => {
  const { root, declare } = fixture(t)
  declare({ short: {}, default: {}, 'Walk_2-long': {} })
  const first = loadSite(root)
  assert.equal(first.variant, 'default')
  assert.deepEqual(first.variants, ['short', 'default', 'Walk_2-long'])
  assert.deepEqual(loadSite(root, { variant: 'default' }), first)
  assert.equal(loadSitePlans(root, { variant: 'Walk_2-long' }).plans.en.variant, 'Walk_2-long')
  for (const variant of ['Short', 'constructor', '', 'toString']) {
    assert.throws(() => loadSite(root, { variant }), /short.*default.*Walk_2-long/)
  }
  declare(undefined)
  const original = loadSite(root)
  assert.equal('variant' in original || 'variants' in original, false)
  assert.deepEqual(original.pages, first.pages)
  assert.throws(() => loadSite(root, { variant: 'default' }), /default/)
})

test('reject malformed or conflicting variant declarations at their original fields', t => {
  const { root, declare } = fixture(t)
  for (const [variants, field] of [
    [null, 'variants'], [[], 'variants'], [{}, 'variants.default'], [{ extra: {} }, 'variants.default'],
    [{ default: {}, DEFAULT: {} }, 'variants.DEFAULT'], [{ default: null }, 'variants.default'],
    [{ default: {}, extra: [] }, 'variants.extra'], [{ default: { tags: [] } }, 'variants.default.tags'],
    [{ default: {}, short: { replace: {} } }, 'variants.short.replace'],
    ...['1', 'a/b', 'two words', 'a@b', '_dev', 'a.b', 'été'].map(id => [{ default: {}, [id]: {} }, 'variants.' + id]),
  ]) {
    declare(variants)
    assert.throws(() => loadSite(root), error => {
      assert.equal(error.diagnostic.file, 'zstro.yaml')
      assert.equal(error.diagnostic.field, field)
      return true
    })
  }
})
