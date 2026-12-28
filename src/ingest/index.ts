import { existsSync, lstatSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { parseDocument, stringify } from 'yaml'
import { compile } from '../core/compile.js'
import type { Origins } from '../core/discover.js'
import { mapping, readData } from '../core/files.js'
import { stageImages, type Acquire } from './images.js'
import { install, type Change } from './stage.js'

function allowKeys(value: Record<string, unknown>, keys: string[], field: string) {
  if (Object.keys(value).some(key => !keys.includes(key))) throw Error('Unknown field in ' + field)
}

function itemId(id: unknown) {
  if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
    /^(data|locale|con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id)) {
    throw Error('Invalid or reserved ingest id.')
  }
  return id
}

function translations(path: string, locales: string[], text: unknown, fields: string[],
  id: string, record: Record<string, unknown>, replay: boolean): Change {
  const input = mapping(text, 'ingest.text')
  allowKeys(input, locales, 'text')
  const previous = existsSync(path) ? readFileSync(path, 'utf8') : undefined
  const doc = parseDocument(previous ?? '{}')
  const tags = new Map(Object.keys(doc.toJS({ maxAliasCount: 0 }) ?? {}).map(tag => [Intl.getCanonicalLocales(tag)[0], tag]))
  const names = Object.keys(mapping(input[locales[0]], 'ingest.text'))
  if (!names.length || names.includes('order')) throw Error('Invalid translated fields.')
  for (const locale of locales) {
    const values = mapping(input[locale], 'ingest.text.' + locale)
    allowKeys(values, fields, 'text.' + locale)
    allowKeys(values, names, 'text.' + locale)
    for (const name of names) {
      const value = values[name]
      if (typeof value !== 'string') throw Error('Expected translated text for every field.')
      const key = id + '.' + name
      const location = [tags.get(locale) ?? locale, key]
      const escaped = value.replace(/\{[\w.-]+\}/g, '{$&}')
      if (replay ? doc.getIn(location) !== escaped : doc.hasIn(location)) {
        throw Error('Translation key conflict.')
      }
      if (!replay) doc.setIn(location, escaped)
      record[name] = '{' + key + '}'
    }
  }
  return { path, previous, content: doc.toString() }
}

export async function ingest(root: string, payload: unknown, acquire?: Acquire) {
  const input = mapping(payload, 'payload')
  allowKeys(input, ['module', 'id', 'version', 'data', 'text', 'images'], 'payload')
  if (input.version !== undefined && input.version !== 1) throw Error('Unsupported payload version.')
  const id = itemId(input.id)
  const origins: Origins = new Map()
  const { policy, plan } = compile(root, {}, () => {}, origins)
  const module = input.module
  if (typeof module !== 'string' || !policy?.modules.has(module)) throw Error('Module not allowed by ingest policy.')
  const { dir, fields } = policy.modules.get(module)!
  const origin = origins.get(module)!
  const path = join(dir, id + '.yaml')
  const existing = plan.modules[module].items.find(item => item.id.toLowerCase() === id)
  if (existing && origin.items.get(id) !== path) throw Error('Item conflict.')
  const record = { ...mapping(input.data, 'ingest.data') }
  allowKeys(record, fields, 'data')
  for (const [name, value] of Object.entries(record)) {
    if (name === 'order' ? !Number.isSafeInteger(value) : plan.localization || typeof value !== 'string') {
      throw Error('Invalid ingest data. Use integer order and literal text, with translated fields under text.')
    }
  }
  let dictionary: Change | undefined
  if (plan.localization) {
    dictionary = translations(origin.translations ?? join(dir, 'locale.yaml'), Object.keys(plan.localization.locales),
      input.text, fields, id, record, !!existing)
  } else if (input.text !== undefined) {
    throw Error('Unexpected text without localization.')
  }
  if (existing && !isDeepStrictEqual(record, readData(path, true))) throw Error('Item conflict.')
  const scratch = mkdtempSync(join(tmpdir(), 'zstro-media-'))
  try {
    const media = await stageImages(input.images, policy.assets, acquire, dir, id, scratch)
    // A provider can take seconds to reply. Rediscover links, item identities
    // and policy after that wait, before using any saved destination paths.
    if (media.length) {
      const current: Origins = new Map()
      const refreshed = compile(root, {}, () => {}, current)
      if (!isDeepStrictEqual(policy, refreshed.policy) || !isDeepStrictEqual(origins, current) ||
        !isDeepStrictEqual(plan.modules[module], refreshed.plan.modules[module])) {
        throw Error('Ingestion conflict. Site inputs changed while downloading images.')
      }
    }
    if (existing) {
      if (existing.images.length !== media.length || media.some(({ path, file }, i) =>
        path !== existing.images[i] || !readFileSync(path).equals(readFileSync(file)))) throw Error('Image conflict.')
      return []
    }
    const changes: Change[] = [{ path, content: stringify(record) }, ...media]
    if (dictionary) changes.push(dictionary)
    return install(root, plan, origins, changes)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

export function ingestFile(root: string, file: string) {
  let payload: unknown
  try {
    if (!lstatSync(file).isFile()) throw Error()
    payload = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw Error('Expected a readable JSON payload file.')
  }
  return ingest(root, payload)
}
