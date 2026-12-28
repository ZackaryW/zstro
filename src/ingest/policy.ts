import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import { at, invalid } from '../core/diagnostics.js'
import { checkKeys, mapping } from '../core/files.js'
import type { SitePlan } from '../core/index.js'

function list(value: unknown, field: string) {
  if (!Array.isArray(value) || !value.length || value.some(v => typeof v !== 'string') ||
    new Set(value).size !== value.length) {
    throw invalid('Expected a nonempty list of distinct strings in ' + field + '.', { field })
  }
  return value as string[]
}

function assets(value: unknown) {
  if (value === undefined) return
  const raw = mapping(value, 'ingest.assets')
  checkKeys(raw, ['sources', 'formats', 'allowedHosts', 'maxSizeMB'], 'ingest.assets', 'ingest.assets.')
  const sources = list(raw.sources, 'ingest.assets.sources')
  const formats = list(raw.formats, 'ingest.assets.formats')
  const allowedHosts = !sources.includes('url') && raw.allowedHosts === undefined
    ? [] : list(raw.allowedHosts, 'ingest.assets.allowedHosts')
  const limit = typeof raw.maxSizeMB === 'number' ? Math.floor(raw.maxSizeMB * 1_000_000) : 0
  if (sources.some(s => !['embed', 'url', 'github-release'].includes(s))) {
    throw invalid('Invalid ingest.assets.sources.', { field: 'ingest.assets.sources' })
  }
  if (formats.some(s => !['webp', 'jpg', 'png'].includes(s))) {
    throw invalid('Invalid ingest.assets.formats.', { field: 'ingest.assets.formats' })
  }
  if (allowedHosts.some(s => !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s))) {
    throw invalid('Invalid ingest.assets.allowedHosts.', { field: 'ingest.assets.allowedHosts' })
  }
  if (limit < 1 || !Number.isSafeInteger(limit)) {
    throw invalid('Invalid ingest.assets.maxSizeMB.', { field: 'ingest.assets.maxSizeMB' })
  }
  return { sources, formats, allowedHosts: allowedHosts.map(s => s.toLowerCase()), limit }
}

export type AssetPolicy = ReturnType<typeof assets>

// Keep the receiving policy outside the data serialized into site pages.
export function readPolicy(config: Record<string, unknown>, site: SitePlan) {
  if (config.ingest === undefined) return
  const raw = mapping(config.ingest, 'ingest')
  checkKeys(raw, ['modules', 'assets'], 'ingest', 'ingest.')
  const targets = mapping(raw.modules, 'ingest.modules')
  const modules = new Map<string, { dir: string; fields: string[] }>()
  for (const [id, target] of Object.entries(targets)) {
    const field = 'ingest.modules.' + id
    const entry = at({ field }, () => mapping(target, field))
    checkKeys(entry, ['source', 'fields'], field, field + '.')
    const index = (config.sources as string[]).indexOf(entry.source as string)
    if (!Object.hasOwn(site.modules, id) || index < 0) {
      throw invalid('Expected a declared module and source.', { field })
    }
    const dir = join(site.sources[index], '[' + id + ']')
    if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      throw invalid('Expected an existing bracketed collection.', { field })
    }
    const fields = list(entry.fields, field + '.fields')
    if (fields.some(key => !/^[a-zA-Z][\w-]*$/.test(key) || ['constructor', 'prototype'].includes(key))) {
      throw invalid('Invalid field name.', { field: field + '.fields' })
    }
    modules.set(id, { dir, fields })
  }
  // Submissions must supply the entire source catalog, even if default publishes one language.
  const locales = site.localization && Object.keys(site.localization.locales)
  return { modules, assets: assets(raw.assets), locales }
}
