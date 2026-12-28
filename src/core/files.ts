import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join, win32 } from 'node:path'
import { parse } from 'yaml'
import { at, invalid, SiteError } from './diagnostics.js'

export function checkKeys(obj: Record<string, unknown>, allowed: string[], context: string, prefix = '') {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      throw invalid('Unknown field.', /^[\w.-]+$/.test(key) ? { field: prefix + key } : {}, `${context}: unknown field ${key}`)
    }
  }
}

export function mapping(value: unknown, context: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalid('Expected a mapping.', {}, `${context} must be a mapping`)
  }
  return value as Record<string, unknown>
}

export type ReadData = (path: string) => Record<string, unknown>

export function readData(path: string, json: boolean): Record<string, unknown> {
  let source: string
  try {
    if (!lstatSync(path).isFile()) throw new Error(`Expected a regular file at ${path}`)
    source = readFileSync(path, 'utf8')
  } catch (error) {
    throw invalid('Expected a readable regular file.', { file: path }, (error as Error).message)
  }
  let value: unknown
  try {
    // YAML warnings can print excerpts. 'error' still rejects malformed and multi-document inputs.
    value = parse(source, { maxAliasCount: 0, logLevel: json ? 'error' : 'warn' })
  } catch (cause) {
    throw new SiteError({ code: 'invalid_yaml', file: path, message: 'Invalid YAML syntax or duplicate key.' },
      `${path}: ${cause}`)
  }
  return at({ file: path }, () => mapping(value ?? {}, path))
}

export function sourceDirectories(root: string, sources: unknown): string[] {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error('zstro.yaml requires a nonempty sources list')
  }
  const seen = new Set<string>()
  return sources.map((name, index) => {
    const location = { file: 'zstro.yaml', field: 'sources.' + index }
    if (typeof name !== 'string' || !name.trim() || win32.isAbsolute(name)) {
      throw invalid('Use a relative source path.', location, `Invalid source path: ${name}`)
    }
    // Check intermediate components too, so a linked parent cannot redirect a source.
    let path = root
    for (const part of name.split(/[\\/]/)) {
      if (part === '..') throw invalid('Source paths cannot contain .. segments.', location, `Invalid source path: ${name}`)
      path = join(path, part)
      if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) {
        throw invalid('Expected a source directory.', location, `Expected a source directory at ${path}`)
      }
    }
    const key = realpathSync(path)
    if (seen.has(key)) throw invalid('Duplicate source directory.', location, `Duplicate source: ${path}`)
    seen.add(key)
    return path
  })
}

export function entries(dir: string) {
  const children = readdirSync(dir, { withFileTypes: true })
    .filter(entry => !entry.name.startsWith('.'))
    .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  for (const child of children) {
    if (child.isSymbolicLink()) {
      const file = join(dir, child.name)
      throw invalid('Unexpected symlink.', { file }, `Unexpected symlink: ${file}`)
    }
  }
  return children
}
