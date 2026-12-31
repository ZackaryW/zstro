import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoArgs } from '../../scripts/demo.mjs'

test('the demo defaults to the garden and keeps flags without a name', () => {
  assert.deepEqual(demoArgs(['pages', '--variant', 'short']), ['dev', 'examples/pages', '--variant', 'short'])
  assert.deepEqual(demoArgs([]), ['dev', 'examples/gallery'])
  assert.deepEqual(demoArgs(['gallery']), ['dev', 'examples/gallery'])
  assert.deepEqual(demoArgs(['--port', '4322']), ['dev', 'examples/gallery', '--port', '4322'])
})

for (const name of ['walks', 'pages', 'homepage']) {
  test(`${name} gets its own directory and the remaining development options`, () => {
    assert.deepEqual(demoArgs([name, '--port', '4322', '--debug']),
      ['dev', 'examples/' + name, '--port', '4322', '--debug'])
  })
}

test('unknown demo names list the available choices', () => {
  assert.throws(() => demoArgs(['missing']), /gallery.*walks.*pages/)
})
