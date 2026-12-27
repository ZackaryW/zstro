import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join, win32 } from 'node:path'
import { parse } from 'yaml'

export function checkKeys(obj: Record<string, unknown>, allowed: string[], context: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw new Error(`${context}: unknown field ${key}`)
  }
}

export function mapping(value: unknown, context: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${context} must be a mapping`)
  }
  return value as Record<string, unknown>
}

export function readData(path: string): Record<string, unknown> {
  if (!lstatSync(path).isFile()) throw new Error(`Expected a regular file at ${path}`)
  let value: unknown
  try {
    value = parse(readFileSync(path, 'utf8'), { maxAliasCount: 0 })
  } catch (cause) {
    throw new Error(`${path}: ${cause}`, { cause })
  }
  return mapping(value ?? {}, path)
}

export function sourceDirectories(root: string, sources: unknown): string[] {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error('zstro.yaml requires a nonempty sources list')
  }
  const seen = new Set<string>()
  return sources.map(name => {
    if (typeof name !== 'string' || !name.trim() || win32.isAbsolute(name)) {
      throw new Error(`Invalid source path: ${name}`)
    }
    // Check intermediate components too, so a linked parent cannot redirect a source.
    let path = root
    for (const part of name.split(/[\\/]/)) {
      if (part === '..') throw new Error(`Invalid source path: ${name}`)
      path = join(path, part)
      if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) {
        throw new Error(`Expected a source directory at ${path}`)
      }
    }
    const key = realpathSync(path)
    if (seen.has(key)) throw new Error(`Duplicate source: ${path}`)
    seen.add(key)
    return path
  })
}

export function entries(dir: string) {
  const children = readdirSync(dir, { withFileTypes: true })
    .filter(entry => !entry.name.startsWith('.'))
    .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  for (const child of children) {
    if (child.isSymbolicLink()) throw new Error(`Unexpected symlink: ${join(dir, child.name)}`)
  }
  return children
}
