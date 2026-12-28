import { join } from 'node:path'
import { at, invalid, type Location } from './diagnostics.js'
import { checkKeys, mapping, type ReadData } from './files.js'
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

export function language(value: unknown, context: string, location: Location): string {
  if (typeof value === 'string') {
    try {
      return Intl.getCanonicalLocales(value)[0]
    } catch { /* Include the file and original tag below. */ }
  }
  throw invalid('Invalid language tag.', location, `${context}: invalid language tag ${value}`)
}

function label(value: unknown, context: string, location: Location) {
  if (typeof value !== 'string' || !value.trim()) {
    throw invalid('Expected a nonempty language label.', location, `${context} must be a nonempty string`)
  }
  return value.trim()
}

export function dictionary(path: string, config: Localization, read: ReadData, module?: string): Dictionary {
  const messages: Dictionary = {}
  const source = { file: path, module }
  const data = at(source, () => read(path))
  for (const [tag, raw] of Object.entries(data)) {
    const lang = language(tag, path, source)
    const location = { ...source, locale: lang, field: tag }
    if (!Object.hasOwn(config.locales, lang)) {
      throw invalid('Undeclared locale.', location, `${path}: undeclared locale ${tag}`)
    }
    if (Object.hasOwn(messages, lang)) {
      throw invalid('Duplicate locale.', location, `${path}: duplicate locale ${tag}`)
    }
    const terms = at(location, () => mapping(raw, `${path} ${tag}`))
    for (const [name, value] of Object.entries(terms)) {
      const validKey = /^[\w.-]+$/.test(name)
      if (!validKey || typeof value !== 'string') {
        throw invalid(validKey ? 'Expected a flat string translation.' : 'Invalid translation key.',
          validKey ? { ...location, field: tag + '.' + name, key: name } : location,
          `${path}: expected a flat string for ${tag} key "${name}"`)
      }
    }
    messages[lang] = terms as Record<string, string>
  }
  return messages
}

function declaration(site: Record<string, unknown>): Localization {
  const context = 'zstro.yaml localization'
  const raw = mapping(site.localization, context)
  checkKeys(raw, ['default', 'locales'], context, 'localization.')
  const locales: Localization['locales'] = {}
  const field = 'localization.locales'
  const definitions = at({ field }, () => mapping(raw.locales, context + '.locales'))
  for (const [tag, value] of Object.entries(definitions)) {
    const lang = language(tag, context, { field })
    const location = { locale: lang, field: field + '.' + tag }
    if (Object.hasOwn(locales, lang)) {
      throw invalid('Duplicate locale.', location, `${context}: duplicate locale ${tag}`)
    }
    const data = at(location, () => mapping(value, `${context} ${tag}`))
    at(location, () => checkKeys(data, ['label', 'shortLabel'], `${context} ${tag}`, location.field + '.'))
    const readLabel = (key: string) => label(data[key], `${context} ${tag} ${key}`, {
      locale: lang, field: location.field + '.' + key,
    })
    const full = readLabel('label')
    const short = data.shortLabel === undefined ? full : readLabel('shortLabel')
    locales[lang] = { label: full, shortLabel: short }
  }
  const lang = language(raw.default, context + '.default', { field: 'localization.default' })
  if (!Object.hasOwn(locales, lang)) {
    throw invalid('Default language must appear in locales.', { field: 'localization.default', locale: lang },
      `${context}: default ${lang} must appear in locales`)
  }
  if (site.lang !== undefined && language(site.lang, context, { field: 'lang' }) !== lang) {
    throw invalid('Language must match the default locale.', { field: 'lang', locale: lang },
      `${context}: lang ${site.lang} must match the default ${lang}`)
  }
  return { default: lang, locales }
}

export function readCatalogs(root: string, site: Record<string, unknown>, read: ReadData): Catalogs | undefined {
  if (!Object.hasOwn(site, 'localization')) return
  const config = at({ file: 'zstro.yaml', field: 'localization' }, () => declaration(site))
  const global = dictionary(join(root, 'locale.yaml'), config, read)
  return { config, global, modules: new Map(), paths: new Map() }
}
