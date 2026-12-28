import dns from 'node:dns/promises'
import https from 'node:https'
import type { IncomingMessage } from 'node:http'
import ipaddr from 'ipaddr.js'
import type { Remote } from './images.js'

const releaseHosts = new Set(['release-assets.githubusercontent.com', 'objects.githubusercontent.com',
  'github-releases.githubusercontent.com'])

function publicAddress(address: string) {
  const parsed = ipaddr.parse(address)
  if (parsed.range() !== 'unicast') return false
  // Restrict IPv6 to global unicast space. Ignore transition, local and mapped forms.
  return parsed.kind() === 'ipv4' || (parsed.toByteArray()[0] & 0xe0) === 0x20
}

async function request(url: URL, signal: AbortSignal, api: boolean) {
  const addresses = await dns.lookup(url.hostname, { all: true })
  signal.throwIfAborted()
  if (!addresses.length || !addresses.every(a => publicAddress(a.address))) throw Error()
  const { address, family } = addresses[0]
  const headers: Record<string, string> = { 'User-Agent': 'zstro-ingest' }
  if (api) {
    headers.Accept = 'application/octet-stream'
    const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
    if (token) headers.Authorization = 'Bearer ' + token
  }
  // Pin the checked address, keep TLS verification against the original name
  // and bypass pooled sockets. Never resolve the hostname again at connect time.
  return new Promise<IncomingMessage>((resolve, reject) => {
    const req = https.get(url, {
      signal, headers, servername: url.hostname, agent: false, family,
      lookup: (_host, _options, callback) => callback(null, address, family),
    }, resolve)
    req.on('error', reject)
  })
}

async function retrieve(image: Remote, limit: number, signal: AbortSignal) {
  let response: IncomingMessage
  if (image.source === 'url') {
    response = await request(image.url, signal, false)
  } else {
    const repo = process.env.GITHUB_REPOSITORY ?? ''
    if (!/^[\w-]+\/[\w.-]+$/.test(repo) || repo.endsWith('/.') || repo.endsWith('/..')) throw Error()
    const api = new URL('https://api.github.com/repos/' + repo + '/releases/assets/' + image.assetId)
    response = await request(api, signal, true)
    if (response.statusCode === 302) {
      response.destroy()
      const location = new URL(response.headers.location ?? '')
      if (location.protocol !== 'https:' || !releaseHosts.has(location.hostname) || location.port ||
        location.username || location.password) throw Error()
      response = await request(location, signal, false)
    }
  }

  try {
    if (response.statusCode !== 200 || Number(response.headers['content-length']) > limit) throw Error()
    const blocks: Buffer[] = []
    let size = 0
    for await (const block of response) {
      size += block.length
      if (size > limit) throw Error()
      blocks.push(block)
    }
    return Buffer.concat(blocks, size)
  } finally {
    response.destroy()
  }
}

export function download(image: Remote, limit: number) {
  const signal = AbortSignal.timeout(30_000)
  // The same deadline covers DNS, request headers, a release redirect and body.
  return Promise.race([retrieve(image, limit, signal), new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(Error()), { once: true })
  })])
}
