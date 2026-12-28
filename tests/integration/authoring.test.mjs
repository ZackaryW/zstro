import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'
import { install, run } from '../support.mjs'

test('the npm package ships a self-contained skill and its read-only CLI workflow', t => {
  const root = install('authoring')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const pkg = join(root, 'node_modules/zstro')
  const skill = join(pkg, 'skills/zstro-author')
  const entry = readFileSync(join(skill, 'SKILL.md'), 'utf8')
  const metadata = parse(entry.split('---')[1])
  assert.equal(metadata.name, 'zstro-author')
  assert.ok(metadata.description)
  const links = Array.from(entry.matchAll(/\]\((references\/[^)]+)\)/g), match => match[1])
  assert.deepEqual(links.sort(), ['references/customization.md', 'references/localization.md', 'references/modules.md'])
  for (const link of links) assert.ok(readFileSync(join(skill, link), 'utf8').trim())

  const { scripts } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'))
  for (const hook of ['preinstall', 'install', 'postinstall']) assert.equal(scripts[hook], undefined)
  for (const dir of ['.agents', '.codex']) assert.equal(existsSync(join(root, dir)), false)

  const json = command => JSON.parse(run(root, process.execPath, [join(pkg, 'dist/cli.js'), command, '--json']))
  writeFileSync(join(root, 'zstro.yaml'), 'version: 1\nsources: [src]\nmodules: { guide: std/gallery }\n')
  mkdirSync(join(root, 'src/[guide]'), { recursive: true })
  const [source] = json('inspect').modules.guide.sources
  writeFileSync(join(root, source, 'pier.yaml'), 'title: The pier\n')
  assert.deepEqual(json('check'), { schemaVersion: 1, valid: true, warnings: [], errors: [] })
  assert.equal(json('inspect').modules.guide.items[0].file, 'src/[guide]/pier.yaml')
  assert.equal(existsSync(join(root, 'dist')), false)
})
