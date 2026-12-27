import { join } from 'node:path'
import { checkKeys, mapping, readData } from './files.js'
import type { Item } from './index.js'

export interface Localization {
  default: string
  locales: Record<string, { label: string; shortLabel: string }>
}

export type Dictionary = Record<string, Record<string, string>>

export interface Catalogs {
  config: Localization
  global: Dictionary
  modules: Map<string, Dictionary>
  paths: Map<Item, string>
}

function language(value: unknown, context: string): string {
  if (typeof value === 'string') {
    try {
      return Intl.getCanonicalLocales(value)[0]
    } catch { /* Include the file and original tag below. */ }
  }
  throw new Error(`${context}: invalid language tag ${value}`)
}

function label(value: unknown, context: string) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${context} must be a nonempty string`)
  return value.trim()
}

export function dictionary(path: string, config: Localization): Dictionary {
  const messages: Dictionary = {}
  for (const [tag, raw] of Object.entries(readData(path))) {
    const lang = language(tag, path)
    if (!Object.hasOwn(config.locales, lang)) throw new Error(`${path}: undeclared locale ${tag}`)
    if (Object.hasOwn(messages, lang)) throw new Error(`${path}: duplicate locale ${tag}`)
    const terms = mapping(raw, `${path} ${tag}`)
    for (const [name, value] of Object.entries(terms)) {
      if (!/^[\w.-]+$/.test(name) || typeof value !== 'string') {
        throw new Error(`${path}: expected a flat string for ${tag} key "${name}"`)
      }
    }
    messages[lang] = terms as Record<string, string>
  }
  return messages
}

export function readCatalogs(root: string, site: Record<string, unknown>): Catalogs | undefined {
  if (!Object.hasOwn(site, 'localization')) return
  const context = 'zstro.yaml localization'
  const raw = mapping(site.localization, context)
  checkKeys(raw, ['default', 'locales'], context)
  const locales: Localization['locales'] = {}
  for (const [tag, value] of Object.entries(mapping(raw.locales, context + '.locales'))) {
    const lang = language(tag, context)
    if (Object.hasOwn(locales, lang)) throw new Error(`${context}: duplicate locale ${tag}`)
    const data = mapping(value, `${context} ${tag}`)
    checkKeys(data, ['label', 'shortLabel'], `${context} ${tag}`)
    const full = label(data.label, `${context} ${tag} label`)
    const short = data.shortLabel === undefined ? full : label(data.shortLabel, `${context} ${tag} shortLabel`)
    locales[lang] = { label: full, shortLabel: short }
  }
  const lang = language(raw.default, context + '.default')
  if (!Object.hasOwn(locales, lang)) throw new Error(`${context}: default ${lang} must appear in locales`)
  if (site.lang !== undefined && language(site.lang, context) !== lang) {
    throw new Error(`${context}: lang ${site.lang} must match the default ${lang}`)
  }
  const config = { default: lang, locales }
  const global = dictionary(join(root, 'locale.yaml'), config)
  return { config, global, modules: new Map(), paths: new Map() }
}
