import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { ingest } from '../../dist/ingest/index.js'
import { loadSite } from '../../dist/core/index.js'
import { localized, sample, site } from '../submission.mjs'

const assets = {
  sources: ['embed', 'github-release', 'url'],
  formats: ['jpg', 'webp', 'png'], allowedHosts: ['storage.example.com'], maxSizeMB: 1,
}
const tile = () => sharp({ create: { width: 3, height: 2, channels: 3, background: '#5020ad' } })
const cover = await tile().webp().toBuffer()
const second = await tile().jpeg().toBuffer()
const last = await tile().png().toBuffer()
const embed = buffer => ({ source: 'embed', base64: buffer.toString('base64') })
const remote = { source: 'url', url: 'https://storage.example.com/photo.jpg?token=temporary-secret' }
const release = { source: 'github-release', assetId: 70 }
const mixed = { ...localized, images: [embed(cover), release, remote] }

test('an ordered mix becomes a cover and album discovered by the site without the original providers', async t => {
  const { root, path, files } = site(t, { translated: true, assets })
  const acquire = t.mock.fn(async image => image.source === 'github-release' ? second : last)
  assert.deepEqual(await ingest(root, mixed, acquire), [
    'src/[gallery]/clock-tower.yaml', 'src/[gallery]/clock-tower.webp',
    'src/[gallery]/clock-tower/01.jpg', 'src/[gallery]/clock-tower/02.png', 'src/[gallery]/locale.yaml',
  ])
  assert.deepEqual(acquire.mock.calls.map(call => call.arguments[0].source), ['github-release', 'url'])
  const [item] = loadSite(root).modules.gallery.items
  assert.deepEqual(item.images.map(name => readFileSync(name)), [cover, second, last])
  assert.equal(readFileSync(path('src/[gallery]/clock-tower.yaml'), 'utf8').includes('base64'), false)
  const before = files()
  assert.equal(before.some(([, data]) => data.includes('temporary-secret')), false)
  assert.deepEqual(await ingest(root, mixed, acquire), [])
  await assert.rejects(ingest(root, mixed, async () => cover), /conflict/i)
  await assert.rejects(ingest(root, localized), /conflict/i)
  assert.deepEqual(files(), before)
})

test('album padding preserves order beyond two digits', async t => {
  const { root } = site(t, { assets })
  const files = await ingest(root, { ...sample, images: Array(101).fill(embed(last)) })
  assert.ok(files[2].endsWith('/001.png'))
  assert.ok(files.at(-1).endsWith('/100.png'))
  const [item] = loadSite(root).modules.gallery.items
  assert.deepEqual(item.images, files.slice(1).map(name => join(root, name)))
})

test('all descriptors and policy permissions are checked before any provider request', async t => {
  const acquire = t.mock.fn(async () => last)
  const { root, files } = site(t, { assets })
  const before = files()
  for (const invalid of [
    { source: 'script' }, null, { ...release, assetId: -1 },
    { ...release, assetId: 1.25 }, { ...release, repository: 'other/repo' },
    { ...remote, base64: 'extra' }, { ...release, path: 'file.png' }, { source: 'embed' },
    { ...remote, url: 'https://x.storage.example.com/x' },
    { ...remote, url: 'http://storage.example.com/x' }, { ...remote, url: 'https://user@storage.example.com/a' },
    { ...remote, url: 'https://storage.example.com:8000/x' },
  ]) {
    await assert.rejects(ingest(root, { ...sample, images: [release, invalid] }, acquire), /images\[1\]/)
  }
  for (const policy of [undefined, { ...assets, sources: ['embed'] }]) {
    const denied = site(t, { assets: policy })
    await assert.rejects(ingest(denied.root, { ...sample, images: [remote] }, acquire), /allow|disabled/)
  }
  assert.equal(acquire.mock.callCount(), 0)
  assert.deepEqual(files(), before)
})

test('asset configuration is validated offline', t => {
  for (const patch of [
    { sources: ['ftp'] }, { allowedHosts: [] }, { allowedHosts: ['*.example.com'] },
    { formats: ['svg'] }, { formats: [] }, { maxSizeMB: -1 }, { maxSizeMB: '1' }, { bogus: true },
  ]) {
    const { root } = site(t, { assets: { ...assets, ...patch } })
    assert.throws(() => loadSite(root), /ingest.assets/)
  }
})

test('reject malformed bytes, disguised files, large dimensions and byte limits without changing sources', async t => {
  const { root, files } = site(t, { assets })
  const before = files()
  const expansive = Buffer.from(second)
  const sof = expansive.indexOf(Buffer.from([0xff, 0xc0]))
  assert.ok(sof > 0)
  expansive.writeUInt16BE(50000, sof + 5)
  expansive.writeUInt16BE(50000, sof + 7)
  for (const image of [
    { source: 'embed', base64: '!!!!' }, { source: 'embed', base64: cover.toString('base64') + '!' },
    embed(Buffer.from('<svg/>')), embed(Buffer.from('<html>')), embed(cover.subarray(0, 20)),
    embed(expansive), embed(Buffer.alloc(1_000_001)),
  ]) {
    await assert.rejects(ingest(root, { ...sample, images: [image] }), /images\[0\]/)
  }
  const denied = site(t, { assets: { ...assets, formats: ['jpg'] } })
  await assert.rejects(ingest(denied.root, { ...sample, images: [embed(last)] }), /format/)
  assert.deepEqual(files(), before)
})

test('existing media-only item and failed final download leave no new files', async t => {
  const { root, put, files, path } = site(t, { translated: true, assets })
  const rejected = t.mock.fn(async () => { throw Error(remote.url) })
  const before = files()
  await assert.rejects(ingest(root, { ...mixed, images: [embed(last), remote] }, rejected), error => {
    assert.match(error.message, /images\[1\]/)
    assert.doesNotMatch(error.message, /temporary-secret/)
    return true
  })
  assert.ok(!existsSync(path('src/[gallery]/clock-tower')))
  assert.deepEqual(files(), before)
  put('second/[gallery]/clock-tower.webp', cover)
  await assert.rejects(ingest(root, mixed, rejected), /conflict/i)
  assert.equal(rejected.mock.callCount(), 1)
})

test('recheck the authorized destination after retrieval and before installing any source', async t => {
  const { root, path } = site(t, { assets })
  mkdirSync(path('other'))
  await assert.rejects(ingest(root, { ...sample, images: [remote] }, async () => {
    renameSync(path('src/[gallery]'), path('original'))
    symlinkSync(path('other'), path('src/[gallery]'), 'dir')
    return last
  }), /symlink|conflict/i)
  assert.deepEqual(readdirSync(path('other')), [])
})

test('a new item in another root during download cannot create an ambiguous identity', async t => {
  const { root, path, put } = site(t, { assets })
  await assert.rejects(ingest(root, { ...sample, images: [remote] }, async () => {
    put('second/[gallery]/clock-tower.yaml', 'title: Another item')
    return last
  }), /conflict/i)
  assert.deepEqual(readdirSync(path('src/[gallery]')), [])
  assert.equal(readFileSync(path('second/[gallery]/clock-tower.yaml'), 'utf8'), 'title: Another item')
})
