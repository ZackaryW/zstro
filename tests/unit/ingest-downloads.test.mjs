import assert from 'node:assert/strict'
import dns from 'node:dns/promises'
import { EventEmitter } from 'node:events'
import https from 'node:https'
import { isIP } from 'node:net'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { ingest } from '../../dist/ingest/index.js'
import { sample, site } from '../submission.mjs'

const assets = {
  sources: ['github-release', 'url'], allowedHosts: ['storage.example.com'],
  formats: ['webp'], maxSizeMB: 0.0001,
}
const remote = { source: 'url', url: 'https://storage.example.com/test?secret=expires' }
const release = { source: 'github-release', assetId: 412 }
const image = Buffer.from('UklGRjgAAABXRUJQVlA4ICwAAACwAQCdASoCAAIAAUAmJaACdLoABGaAAP75ni//PzP90/zv16/1XiDM9ZAAAA==', 'base64')
const success = { statusCode: 200, chunks: [image] }
const redirect = to => ({ statusCode: 302, headers: { location: to } })

// No socket can open. Exercise the DNS policy and the request's pinned lookup
// independently, including a changed DNS answer before a second submission.
function fixture(t, responses = [], ips = ['8.8.8.8']) {
  const current = site(t, { assets })
  const calls = []
  const lookups = t.mock.method(dns, 'lookup', async (_host, options) => {
    assert.equal(options.all, true)
    return ips.map(address => ({ address, family: isIP(address) }))
  })
  t.mock.method(https, 'get', (url, options, receive) => {
    const request = new EventEmitter()
    const target = new URL(url)
    const call = { url: target.href, options }
    calls.push(call)
    options.lookup(target.hostname, {}, (error, address) => {
      assert.ifError(error)
      call.address = address
    })
    const response = responses.shift()
    if (!response) throw Error('Unexpected network request')
    if (receive) request.on('response', receive)
    if (response === 'timeout') {
      options.signal.addEventListener('abort', () => { call.aborted = true })
      return request
    }
    const stream = Readable.from(response.chunks ?? [])
    Object.assign(stream, { statusCode: response.statusCode, headers: response.headers ?? {} })
    queueMicrotask(() => request.emit('response', stream))
    return request
  })
  const env = { GITHUB_REPOSITORY: 'site-owner/private-site', GH_TOKEN: 'test-only-secret' }
  for (const [key, value] of Object.entries(env)) {
    const old = process.env[key]
    process.env[key] = value
    t.after(() => { if (old === undefined) delete process.env[key]
      else process.env[key] = old })
  }
  return { ...current, calls, lookups, submit: images => ingest(current.root, { ...sample, images }) }
}

test('GitHub asset requests authenticate only the configured repository and never forward credentials', async t => {
  const target = 'https://release-assets.githubusercontent.com/example'
  const { submit, calls, lookups } = fixture(t, [redirect(target), success, success, success])
  const files = await submit([release, remote, release])
  assert.equal(files.length, 4)
  const api = 'https://api.github.com/repos/site-owner/private-site/releases/assets/412'
  assert.deepEqual(calls.map(c => c.url), [api, target, remote.url, api])
  for (const { options, address, url } of calls) {
    assert.equal(address, '8.8.8.8')
    assert.equal(options.agent, false)
    assert.equal(options.servername, new URL(url).hostname)
    assert.ok(options.signal instanceof AbortSignal)
    const headers = new Headers(options.headers)
    if (url === api) {
      assert.equal(headers.get('authorization'), 'Bearer test-only-secret')
      assert.equal(headers.get('accept'), 'application/octet-stream')
    } else assert.equal(headers.has('authorization'), false)
  }
  assert.equal(lookups.mock.callCount(), 4)
})

test('a changed DNS answer and private or mixed records fail before connecting', async t => {
  const ips = ['8.8.8.8']
  const { submit, calls, files } = fixture(t, [success], ips)
  await submit([remote])
  const before = files()
  for (const addresses of [
    ['127.0.0.1'], ['10.10.10.1'], ['::1'], ['::ffff:127.0.0.1'], ['fe80::1'], ['169.254.169.254'],
    ['fc00::1'], ['100.64.0.1'], ['8.8.8.8', '192.168.0.1'], [],
  ]) {
    ips.splice(0, ips.length, ...addresses)
    await assert.rejects(submit([remote]), /images\[0\]/)
    assert.equal(calls.length, 1)
    assert.deepEqual(files(), before)
  }
})

test('remote redirects, expired links and excessive response streams do not leave partial results', async t => {
  const responses = [
    redirect('https://storage.example.com/also-forbidden'), redirect('https://unrelated.example.com/'),
    { statusCode: 403, chunks: [Buffer.from('secret response')] },
    { statusCode: 200, headers: { 'content-length': '101' }, chunks: [image] },
    { statusCode: 200, chunks: [image, image] },
  ]
  const { submit, calls, files } = fixture(t, responses)
  const before = files()
  for (const [index, descriptor] of [remote, release, remote, remote, remote].entries()) {
    await assert.rejects(submit([descriptor]), error => {
      assert.match(error.message, /images\[0\]/)
      assert.doesNotMatch(error.message, /secret|expires|https:/)
      return true
    })
    assert.equal(calls.length, index + 1)
    assert.deepEqual(files(), before)
  }
})

test('an unresponsive provider times out and does not install an earlier image', { timeout: 5000 }, async t => {
  const { submit, calls, files } = fixture(t, [success, 'timeout'])
  const before = files()
  const timeout = AbortSignal.timeout
  t.mock.method(AbortSignal, 'timeout', () => timeout(50))
  // The simulated connection has no socket to hold the event loop open.
  const keepAlive = setTimeout(() => {}, 750)
  t.after(() => clearTimeout(keepAlive))
  await assert.rejects(submit([release, remote]), /images\[1\]/)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].aborted, true)
  assert.deepEqual(files(), before)
})

test('an invalid trusted repository identity is rejected before contacting GitHub', async t => {
  const { submit, calls } = fixture(t, [success])
  process.env.GITHUB_REPOSITORY = 'owner/site/../other'
  await assert.rejects(submit([release]), /images\[0\]/)
  assert.equal(calls.length, 0)
  process.env.GITHUB_REPOSITORY = 'site-owner/private-site'
  await submit([release])
  assert.equal(calls.length, 1)
})
