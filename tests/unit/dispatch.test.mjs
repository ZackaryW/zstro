import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { test } from 'node:test'
import { parse } from 'yaml'
import { project } from '../support.mjs'

const receiver = join(project, 'dist/gitops/receive.js')
const eventSecret = 'https://storage.example.com/media?key=sentinel'

function fixture(t) {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(join(work, 'dispatch-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const cwd = join(root, 'site')
  const cli = join(cwd, 'node_modules/zstro/dist/cli.js')
  const temp = join(root, 'runner')
  mkdirSync(join(cwd, 'node_modules/zstro/dist'), { recursive: true })
  mkdirSync(temp)
  // Isolate dispatch handling from provider downloads. Echo hostile data on
  // failure so any accidental stderr propagation is visible to this test.
  writeFileSync(cli, `
    const fs = require('node:fs')
    const [command, file] = process.argv.slice(2)
    if (command !== 'ingest') throw Error(command)
    fs.writeFileSync('invoked', file)
    const data = JSON.parse(fs.readFileSync(file))
    if (data.fail) throw Error(JSON.stringify(data))
    fs.writeFileSync('record', data.data.title)
    console.log(JSON.stringify({ files: ['record'] }))
  `)
  writeFileSync(join(cwd, 'node_modules/zstro/package.json'), '{"type":"commonjs"}')
  const path = join(root, 'event.json')
  function dispatch(payload, eventName = 'workflow_dispatch') {
    writeFileSync(path, JSON.stringify({ inputs: { payload } }))
    const result = spawnSync(process.execPath, [receiver], {
      cwd, encoding: 'utf8', env: { GITHUB_EVENT_NAME: eventName, GITHUB_EVENT_PATH: path, RUNNER_TEMP: temp },
    })
    assert.equal((result.stdout + result.stderr).includes(eventSecret), false)
    return result
  }
  return { cli, cwd, root, temp, dispatch }
}

test('workflow delegates a string input to the packaged receiver without shell interpolation', () => {
  const source = readFileSync(join(project, 'dist/gitops/zstro-ingest.yml'), 'utf8')
  const template = parse(source)
  assert.equal(template.on.workflow_dispatch.inputs.payload.type, 'string')
  assert.equal(template.on.workflow_dispatch.inputs.payload.required, true)
  assert.match(template.jobs.prepare.if, /default_branch/)
  assert.equal(template.permissions.contents, 'read')
  assert.doesNotMatch(source, /\$\{\{[^}]*inputs/)
  assert.ok(template.jobs.prepare.steps.some(step => step.run === 'node node_modules/zstro/dist/gitops/receive.js'))
})

test('dispatch and direct ingestion see identical literal content outside the checkout', t => {
  const { cli, cwd, root, temp, dispatch } = fixture(t)
  const payload = JSON.stringify({ module: 'posts', id: 'hello', data: { title: '$(touch BAD) "\n \u0060test\u0060' }, images: [{ source: 'url', url: eventSecret }] })
  const input = join(root, 'direct.json')
  writeFileSync(input, payload)
  const direct = execFileSync(process.execPath, [cli, 'ingest', input], { cwd, encoding: 'utf8' })
  const content = readFileSync(join(cwd, 'record'), 'utf8')
  rmSync(join(cwd, 'record'))
  const result = dispatch(payload)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(readFileSync(join(cwd, 'record'), 'utf8'), content)
  assert.equal(existsSync(join(cwd, 'BAD')), false)
  const transient = readFileSync(join(cwd, 'invoked'), 'utf8')
  assert.ok(transient.startsWith(temp + sep))
  assert.equal(existsSync(transient), false)
  assert.deepEqual(readdirSync(temp), ['zstro-files.json'])
  assert.deepEqual(JSON.parse(readFileSync(join(temp, 'zstro-files.json'))), JSON.parse(direct).files)
})

test('malformed dispatch never reaches the writer and failed ingestion removes temporary inputs', t => {
  const { cwd, temp, dispatch } = fixture(t)
  assert.ok(existsSync(receiver))
  for (const value of [undefined, '', {}, 1, '[]', 'null', '{"broken": "' + eventSecret]) {
    assert.notEqual(dispatch(value).status, 0)
  }
  assert.notEqual(dispatch('{}', 'push').status, 0)
  assert.equal(existsSync(join(cwd, 'invoked')), false)
  assert.notEqual(dispatch(JSON.stringify({ fail: eventSecret })).status, 0)
  assert.equal(existsSync(join(cwd, 'invoked')), true)
  assert.deepEqual(readdirSync(temp), [])
})
