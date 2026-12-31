import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { releaseNotes } from '../../scripts/release-notes.mjs'

test('the tagged section preserves Markdown and excludes newer and older notes', () => {
  const notes = '### Fixed\n\n- Keep **markup** and $HOME.\n\n```md\n## [1.2.3]\n```'
  const log = ['# Changelog', '## [Unreleased]', '- Future', '## [1.2.30]', '- Other',
    '## [1.2.3] - 2026-01-01', '', notes, '', '## 1.1.0', '- Older'].join('\n')
  assert.equal(releaseNotes('v1.2.3', log), notes)
  assert.equal(releaseNotes('1.2.3', log.replaceAll('\n', '\r\n')), notes)
})

test('exact prerelease and build identifiers are kept separate from stable releases', () => {
  const log = '## v2.0.0\nStable\n## [v2.0.0-rc.1+linux]\nCandidate\n## [Unreleased]\nNext'
  assert.equal(releaseNotes('v2.0.0-rc.1+linux', log), 'Candidate')
  assert.equal(releaseNotes('2.0.0', log), 'Stable')
})

test('unrelated tags and incomplete or duplicate sections fail closed', () => {
  for (const tag of ['nightly', 'v1', '1.0', 'v1.0.0/other', 'v1.0.0-', 'v1.0.0;exit']) {
    assert.throws(() => releaseNotes(tag, '## ' + tag + '\nText'), /version tag/)
  }
  for (const log of ['## [Unreleased]\nFuture', '## [1.0.0]\n\n## 0.9.0\nPast',
    '## [1.0.0]\nOne\n## v1.0.0\nTwo', '## 1.0.0-rc.1\nCandidate']) {
    assert.throws(() => releaseNotes('v1.0.0', log), /1\.0\.0.*CHANGELOG/)
  }
})

test('the CLI previews the package version and returns no partial notes on error', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  const cli = tag => spawnSync(process.execPath, ['scripts/release-notes.mjs', tag], { encoding: 'utf8' })
  const result = cli('v' + version)
  assert.equal(result.status, 0, result.stderr)
  assert.ok(result.stdout.trim())
  assert.doesNotMatch(result.stdout, /^## /m)
  const bad = cli('invalid')
  assert.equal(bad.status, 1)
  assert.equal(bad.stdout, '')
  const missing = spawnSync(process.execPath, [resolve('scripts/release-notes.mjs'), 'v' + version],
    { cwd: 'tests/unit', encoding: 'utf8' })
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /CHANGELOG\.md/)
  assert.equal(missing.stdout, '')
})
