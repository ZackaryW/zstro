import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import { at, invalid } from '../core/diagnostics.js'
import { checkKeys, mapping } from '../core/files.js'
import type { SitePlan } from '../core/index.js'

function list(value: unknown, field: string) {
  if (!Array.isArray(value) || !value.length || value.some(v => typeof v !== 'string') ||
    new Set(value).size !== value.length) {
    throw invalid('Expected a nonempty list of distinct strings.', { field })
  }
  return value as string[]
}

// Keep the receiving policy outside the data serialized into site pages.
export function readPolicy(config: Record<string, unknown>, site: SitePlan) {
  if (config.ingest === undefined) return
  const raw = mapping(config.ingest, 'ingest')
  checkKeys(raw, ['modules'], 'ingest', 'ingest.')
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
  return { modules }
}
