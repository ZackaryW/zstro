import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { parse } from 'yaml'
import { install } from '../support.mjs'

test('a packed site explicitly installs one reviewable workflow and protects local edits', t => {
  const root = install('workflow')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, '.github/workflows/zstro-ingest.yml')
  const invoke = (...args) => execFileSync(process.execPath, [
    join(root, 'node_modules/zstro/dist/cli.js'), 'gitops-install', ...args,
  ], { cwd: root, env: { PATH: '', npm_config_offline: 'true' }, stdio: 'pipe' })

  assert.equal(existsSync(join(root, '.github')), false)
  writeFileSync(join(root, 'zstro.yaml'), 'version: 1\nsources: [src]\nmodules: { home: std/hero }\n')
  mkdirSync(join(root, 'src'))
  assert.throws(() => invoke('elsewhere'), /Usage/)
  assert.throws(() => invoke('--debug'), /Usage/)
  invoke()
  assert.deepEqual(readdirSync(join(root, '.github/workflows')), ['zstro-ingest.yml'])
  const content = readFileSync(file, 'utf8')
  assert.equal(content, readFileSync(join(root, 'node_modules/zstro/dist/gitops/zstro-ingest.yml'), 'utf8'))
  const workflow = parse(content)
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch'])
  assert.equal(workflow.on.workflow_dispatch.inputs.payload.type, 'string')
  assert.equal(workflow.on.workflow_dispatch.inputs.payload.required, true)
  const before = statSync(file).mtimeMs
  invoke()
  assert.equal(statSync(file).mtimeMs, before)
  assert.equal(existsSync(join(root, '.git')), false)
  writeFileSync(file, '# owner edits')
  assert.throws(() => invoke(), /zstro-ingest\.yml/)
  assert.equal(readFileSync(file, 'utf8'), '# owner edits')

  for (const part of ['.github/workflows/zstro-ingest.yml', '.github/workflows', '.github']) {
    const link = join(root, part)
    rmSync(link, { recursive: true })
    symlinkSync(join(root, 'src'), link, 'dir')
    assert.throws(() => invoke(), /symlink/)
    assert.deepEqual(readdirSync(join(root, 'src')), [])
    rmSync(link)
  }
})
