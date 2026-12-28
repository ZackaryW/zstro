import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { download } from './download.js'
import type { AssetPolicy } from './policy.js'

export type Remote = { source: 'github-release'; assetId: number } | { source: 'url'; url: URL }
export type Acquire = (image: Remote, limit: number) => Promise<Buffer>
type Image = { source: 'embed'; base64: string } | Remote

function descriptor(value: unknown, policy: NonNullable<AssetPolicy>, i: number): Image {
  const field = 'images[' + i + ']'
  if (value && typeof value === 'object' && Object.keys(value).length === 2) {
    const { source, base64, assetId, url } = value as Record<string, unknown>
    if (typeof source !== 'string' || !policy.sources.includes(source)) throw Error(field + ' source not allowed.')
    if (source === 'embed' && typeof base64 === 'string') return { source, base64 }
    if (source === 'github-release' && typeof assetId === 'number' && Number.isSafeInteger(assetId) && assetId > 0) {
      return { source, assetId }
    }
    if (source === 'url' && typeof url === 'string' && URL.canParse(url)) {
      const target = new URL(url)
      if (target.protocol === 'https:' && !target.port && !target.username && !target.password &&
        !target.hash && policy.allowedHosts.includes(target.hostname)) return { source, url: target }
    }
  }
  throw Error('Invalid ' + field + ' descriptor.')
}

function decode(encoded: string, limit: number) {
  if (!encoded || encoded.length > Math.ceil(limit / 3) * 4) throw Error()
  const bytes = Buffer.from(encoded, 'base64')
  if (bytes.toString('base64') !== encoded) throw Error()
  return bytes
}

async function format(bytes: Buffer) {
  // Keep active document formats out of the image decoder.
  if (!bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.readUInt16BE(0) !== 0xffd8 &&
    !(bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP')) throw Error()
  const image = sharp(bytes, { failOn: 'warning', limitInputPixels: 40_000_000, animated: true })
  const info = await image.metadata()
  await image.stats()
  return info.format === 'jpeg' ? 'jpg' : info.format
}

export async function stageImages(raw: unknown, policy: AssetPolicy, acquire: Acquire = download,
  dir: string, id: string, scratch: string) {
  if (raw === undefined || Array.isArray(raw) && !raw.length) return []
  if (!Array.isArray(raw) || !policy) throw Error('Images disabled or invalid images list.')
  const images = raw.map((value, i) => descriptor(value, policy, i))
  const width = Math.max(2, String(images.length - 1).length)
  const changes = []
  for (const [i, image] of images.entries()) {
    let bytes: Buffer
    let ext: string
    try {
      bytes = image.source === 'embed' ? decode(image.base64, policy.limit) : await acquire(image, policy.limit)
      if (!bytes.length || bytes.length > policy.limit) throw Error()
      ext = await format(bytes)
    } catch {
      // Upstream errors may contain signed URLs or response bodies.
      throw Error('images[' + i + '] could not be retrieved or decoded within the limits.')
    }
    if (!policy.formats.includes(ext)) throw Error('images[' + i + '] format is not allowed.')
    const file = join(scratch, String(i))
    writeFileSync(file, bytes, { flag: 'wx' })
    const name = i === 0 ? id : join(id, String(i).padStart(width, '0'))
    changes.push({ path: join(dir, name + '.' + ext), file })
  }
  return changes
}
