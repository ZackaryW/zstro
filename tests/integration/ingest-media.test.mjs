import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { localized, site } from '../submission.mjs'
import { install, run } from '../support.mjs'

test('the installed command can stage mixed media and rebuild with the providers removed', async t => {
  const { root, put, path } = site(t, { root: install('ingest-media'), translated: true, assets: {
    sources: ['embed', 'github-release', 'url'], formats: ['webp', 'jpg', 'png'],
    allowedHosts: ['storage.example.com'], maxSizeMB: 1,
  } })
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  const pixel = sharp({ create: { width: 4, height: 3, channels: 3, background: '#345612' } })
  const images = []
  for (const type of ['webp', 'jpeg', 'png']) images.push((await pixel.clone()[type]().toBuffer()).toString('base64'))
  put('mock.mjs', `import dns from 'node:dns/promises'
import https from 'node:https'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
dns.lookup = async () => [{ family: 4, address: '8.8.8.8' }]
https.get = (url, options, receive) => {
  const req = new EventEmitter()
  if (receive) req.on('response', receive)
  const api = new URL(url).hostname === 'api.github.com'
  const data = Buffer.from(api ? '${images[1]}' : '${images[2]}', 'base64')
  const response = Object.assign(Readable.from([data]), {
    statusCode: !api && process.env.EXPIRED === 'yes' ? 403 : 200, headers: {}
  })
  queueMicrotask(() => req.emit('response', response))
  return req
}
`)
  const secret = 'a-test-only-sentinel'
  put('payload.json', JSON.stringify({ ...localized, images: [
    { source: 'embed', base64: images[0] }, { source: 'github-release', assetId: 123 },
    { source: 'url', url: 'https://storage.example.com/test?signature=' + secret },
  ] }))
  function invoke(expired) {
    const result = spawnSync(process.execPath, ['--import', path('mock.mjs'), cli, 'ingest', 'payload.json'], {
      cwd: root, encoding: 'utf8',
      env: { ...process.env, GITHUB_REPOSITORY: 'owner/site', GH_TOKEN: secret, EXPIRED: expired },
    })
    assert.ifError(result.error)
    assert.ok(!(result.stdout + result.stderr).includes(secret))
    return result
  }
  const failed = invoke('yes')
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /images\[2\]/)
  assert.deepEqual(readdirSync(path('src/[gallery]')), [])
  const success = invoke('no')
  assert.equal(success.status, 0, success.stderr)
  const files = JSON.parse(success.stdout).files
  assert.deepEqual(files.slice(1, -1).map(name => name.replace('src/[gallery]/', '')),
    ['clock-tower.webp', 'clock-tower/01.jpg', 'clock-tower/02.png'])
  for (const name of files) assert.equal(readFileSync(path(name)).includes(secret), false)
  run(root, process.execPath, [cli, 'build'])
  for (const filename of ['dist/en/index.html', 'dist/fr/index.html']) {
    const html = readFileSync(path(filename), 'utf8')
    assert.ok(!html.includes(secret) && !html.includes('storage.example.com'))
    for (const ext of ['webp', 'jpg', 'png']) {
      const source = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].find(match => match[1].endsWith('.' + ext))
      assert.ok(source && existsSync(join(root, 'dist', source[1])), 'Expected built ' + ext + ' image')
    }
  }
})
