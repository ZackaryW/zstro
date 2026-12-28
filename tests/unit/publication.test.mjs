import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { parse } from 'yaml'
import { project } from '../support.mjs'

const template = parse(readFileSync(join(project, 'dist/gitops/zstro-ingest.yml'), 'utf8'))
const step = (job, id) => template.jobs[job]?.steps.find(entry => entry.id === id)
const record = 'src/[gallery]/clock.yaml'
const article = 'title: Clock tower\n'

// Use Git for Windows' Bash and GNU utilities when the system Bash launcher points to WSL.
const windows = process.platform === 'win32'
const bash = windows
  ? join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../../bin/bash.exe')
  : 'bash'

function fixture(t, adapter = true) {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(join(work, 'publication-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const site = join(root, 'site')
  const remote = join(root, 'remote.git')
  const runner = join(root, 'runner')
  const live = join(root, 'live')
  const env = {
    PATH: process.env.PATH, HOME: root, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GITHUB_REF: 'refs/heads/main', RUNNER_TEMP: runner, GITHUB_EVENT_PATH: join(root, 'event.json'),
    GITHUB_OUTPUT: join(root, 'output'), LIVE: live,
  }
  if (windows) {
    // All job checkouts are siblings of runner. Avoid drive letters in GNU tar.
    env.RUNNER_TEMP = '../runner'
    // Git Bash ships sha256sum. --zero prevents backslashes in filenames from escaping the digest.
    env.BASH_ENV = '../shasum.sh'
    writeFileSync(join(root, 'shasum.sh'), `
      shasum() { [[ $# == 3 && $1 == -a && $2 == 256 ]] && sha256sum --zero "$3"; }
    `)
    // The prepare step invokes shasum directly. Route only that command through the same function.
    env.NODE_OPTIONS = '--require=../shasum.cjs'
    writeFileSync(join(root, 'shasum.cjs'), `
      const cp = require('node:child_process')
      const run = cp.execFileSync
      cp.execFileSync = (command, args, options) => command === 'shasum'
        ? run('bash', ['-c', 'shasum "$@"', command, ...args], options)
        : run(command, args, options)
      require('node:module').syncBuiltinESMExports()
    `)
  }
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, stdio: 'pipe', encoding: 'utf8' }).trim()
  const tip = () => git(remote, 'rev-parse', 'main')
  const outputs = () => Object.fromEntries(readFileSync(env.GITHUB_OUTPUT, 'utf8').trim().split('\n').map(line => line.split('=')))
  const run = (cwd, job, id, vars = {}) => {
    const command = step(job, id)?.run
    assert.ok(command, `Missing ${job} step ${id}`)
    return spawnSync(bash, ['-euo', 'pipefail', '-c', command], {
      cwd, encoding: 'utf8', env: { ...env, ...vars },
    })
  }

  mkdirSync(runner)
  git(root, 'init', '-b', 'main', site)
  writeFileSync(join(site, '.gitignore'), 'dist/\n.astro/\nnode_modules/\n')
  writeFileSync(join(site, 'README.md'), 'untouched')
  if (adapter) {
    mkdirSync(join(site, '.github'))
    writeFileSync(join(site, '.github/zstro-deploy'), `#!/bin/sh
set -eu
[ -z "$FAIL" ] || exit 1
[ "$(cat "$1/index.html")" = "title: Clock tower" ]
echo "$2" > "$LIVE"
`, { mode: 0o755 })
  }
  git(site, 'add', '.')
  git(site, '-c', 'user.name=owner', '-c', 'user.email=owner@example.org', 'commit', '-m', 'initial')
  git(root, 'clone', '--bare', site, remote)
  git(site, 'remote', 'add', 'origin', remote)
  const base = tip()
  env.GITHUB_SHA = base
  writeFileSync(live, base)
  writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify({ inputs: { payload: JSON.stringify({ module: 'gallery', id: 'clock' }) } }))
  mkdirSync(join(site, 'node_modules/zstro/dist/gitops'), { recursive: true })
  writeFileSync(join(site, 'node_modules/zstro/package.json'), '{"type":"module"}')
  // Use the packaged runner with a site CLI double to isolate validation, Git and release behavior.
  writeFileSync(join(site, 'node_modules/zstro/dist/gitops/prepare.js'), readFileSync(join(project, 'dist/gitops/prepare.js')))
  writeFileSync(join(site, 'node_modules/zstro/dist/cli.js'), `
    import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
    const cmd = process.argv[2]
    if (process.env.FAIL === cmd) process.exit(1)
    if (cmd === 'build') {
      if (existsSync('dist/stale.html')) throw Error('stale output')
      mkdirSync('dist', {recursive:true})
      writeFileSync('dist/index.html', readFileSync('${record}'))
      if (process.env.FAIL === 'changed') writeFileSync('${record}', 'changed during build')
    } else if (cmd === 'check' || cmd === 'inspect') {
      if (process.argv[3] !== '--json') process.exit(1)
      console.log(JSON.stringify({ valid: true, modules: { gallery: {
        items: [{ id: 'clock', file: '${record}', images: [] }], translations: null
      } } }))
    } else throw Error(cmd)
  `)
  mkdirSync(join(site, 'src/[gallery]'), { recursive: true })
  writeFileSync(join(site, record), article)
  mkdirSync(join(site, 'dist'))
  writeFileSync(join(site, 'dist/stale.html'), 'old')
  const manifest = files => writeFileSync(join(runner, 'zstro-files.json'), JSON.stringify(files))
  manifest([record])

  let sequence = 0
  function checkout() {
    const clone = join(root, 'checkout-' + sequence++)
    git(root, 'clone', remote, clone)
    return clone
  }
  return {
    site, remote, base, tip, manifest, runner, git, outputs,
    live: () => readFileSync(live, 'utf8').trim(),
    prepare: (failure = '') => run(site, 'prepare', 'candidate', { FAIL: failure }),
    accept: (vars = {}) => run(checkout(), 'accept', 'accept', { EXPECTED_TREE: outputs().tree, ...vars }),
    deploy: (failure = '', vars = {}) => run(checkout(), 'deploy', 'publish', {
      ACCEPTED_REVISION: outputs().revision, EXPECTED_DIGEST: outputs().digest, FAIL: failure, ...vars,
    }),
    advance() {
      const clone = checkout()
      git(clone, '-c', 'user.name=owner', '-c', 'user.email=owner@example.org', 'commit', '--allow-empty', '-m', 'concurrent')
      git(clone, 'push', 'origin', 'main')
    },
    replay() {
      git(site, 'fetch', 'origin', 'main')
      git(site, 'reset', '--hard', 'origin/main')
      env.GITHUB_SHA = tip()
      rmSync(join(runner, 'candidate'), { recursive: true })
      manifest([])
    },
    expire() { rmSync(env.GITHUB_EVENT_PATH) },
  }
}

function succeeds(result) {
  assert.equal(result.status, 0, result.stderr + result.stdout)
  return result.stdout
}

test('the default branch workflow isolates write access and binds the same artifact to both jobs', () => {
  const { prepare, accept, deploy } = template.jobs
  assert.equal(template.permissions.contents, 'read')
  assert.equal(prepare.steps[0].with['persist-credentials'], false)
  assert.equal(accept.permissions.contents, 'write')
  assert.deepEqual(accept.needs, 'prepare')
  assert.deepEqual(deploy.needs, ['prepare', 'accept'])
  assert.equal(deploy.environment, 'production')
  assert.equal(deploy.concurrency['cancel-in-progress'], false)
  assert.match(deploy.steps[0].with.ref, /needs.accept.outputs.revision/)
  for (const job of [accept, deploy]) {
    const download = job.steps.find(s => s.uses?.startsWith('actions/download-artifact@'))
    assert.match(download.with['artifact-ids'], /needs.prepare.outputs.artifact/)
  }
})

test('only approved paths reach a local remote and deployment retries reuse accepted content', t => {
  const f = fixture(t)
  succeeds(f.prepare())
  assert.equal(f.tip(), f.base)
  succeeds(f.accept())
  const revision = f.outputs().revision
  assert.equal(f.tip(), revision)
  assert.notEqual(revision, f.base)
  assert.equal(f.git(f.remote, 'diff', '--name-only', f.base, revision), record)
  assert.equal(f.git(f.remote, 'show', revision + ':' + record), article.trim())
  assert.equal(f.live(), f.base)
  assert.notEqual(f.deploy('adapter').status, 0)
  assert.equal(f.live(), f.base)
  f.expire()
  assert.match(succeeds(f.deploy()), /Published/)
  assert.equal(f.live(), revision)
  assert.equal(f.tip(), revision)
})

test('unapproved paths and validation or build failures never produce an acceptable candidate', t => {
  const f = fixture(t)
  writeFileSync(join(f.site, 'README.md'), 'unrelated')
  assert.notEqual(f.prepare().status, 0)
  f.manifest([record, 'README.md'])
  assert.notEqual(f.prepare().status, 0)
  f.manifest([record])
  writeFileSync(join(f.site, 'README.md'), 'untouched')
  for (const cause of ['inspect', 'check', 'build', 'changed']) {
    assert.notEqual(f.prepare(cause).status, 0, cause)
    assert.equal(existsSync(join(f.runner, 'candidate/source.patch')), false)
  }
  assert.equal(f.tip(), f.base)
  assert.equal(f.live(), f.base)
})

test('a mismatched tree, protected branch and a concurrent advance block acceptance', t => {
  const f = fixture(t)
  succeeds(f.prepare())
  assert.notEqual(f.accept({ EXPECTED_TREE: 'mismatch' }).status, 0)
  const hook = join(f.remote, 'hooks/pre-receive')
  writeFileSync(hook, '#!/bin/sh\nexit 1\n')
  chmodSync(hook, 0o755)
  assert.notEqual(f.accept().status, 0)
  assert.equal(f.tip(), f.base)
  rmSync(hook)
  f.advance()
  const winner = f.tip()
  assert.notEqual(f.accept().status, 0)
  assert.equal(f.tip(), winner)
  assert.equal(f.live(), f.base)
})

test('replayed submissions retain their revision and no adapter means no publication', t => {
  const f = fixture(t, false)
  succeeds(f.prepare())
  succeeds(f.accept())
  const accepted = f.tip()
  f.replay()
  succeeds(f.prepare())
  succeeds(f.accept())
  assert.equal(f.tip(), accepted)
  assert.match(succeeds(f.deploy()), /awaiting deployment/)
  assert.equal(f.live(), f.base)
})

test('a stale revision or mismatched archive never reaches the owner adapter', t => {
  const f = fixture(t)
  succeeds(f.prepare())
  succeeds(f.accept())
  assert.notEqual(f.deploy('', { EXPECTED_DIGEST: 'mismatch' }).status, 0)
  f.advance()
  assert.notEqual(f.deploy().status, 0)
  assert.equal(f.live(), f.base)
})
