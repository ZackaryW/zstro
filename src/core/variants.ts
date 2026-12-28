import { at, invalid } from './diagnostics.js'
import { checkKeys, mapping } from './files.js'
import { language, type Localization } from './locales.js'
import type { SitePlan } from './index.js'

const file = 'zstro.yaml'

function publishedLocales(raw: unknown, field: string, site: SitePlan) {
  const catalog = site.localization
  if (raw === undefined) return catalog
  if (!Array.isArray(raw) || raw.length === 0) {
    throw invalid('Expected a nonempty list of locales.', { field })
  }
  const selected = new Set<string>()
  const fallback = catalog?.default ?? language(site.lang, 'lang', { field: 'lang' })
  for (const [index, value] of raw.entries()) {
    const location = { field: field + '.' + index }
    const tag = language(value, location.field, location)
    if (catalog ? !Object.hasOwn(catalog.locales, tag) : tag !== fallback) {
      throw invalid(`Undeclared locale "${tag}".`, location)
    }
    if (selected.has(tag)) throw invalid(`Duplicate locale "${tag}".`, location)
    selected.add(tag)
  }
  if (!catalog) return
  const locales = Object.fromEntries([...selected].map(tag => [tag, catalog.locales[tag]]))
  return { locales, default: selected.has(fallback) ? fallback : Object.keys(locales)[0] }
}

export function readVariants(raw: unknown, site: SitePlan, requested?: string) {
  const location = { file, field: 'variants' }
  if (raw === undefined) {
    if (requested !== undefined) throw invalid(`Unknown variant "${requested}". This site declares no variants.`, location)
    return
  }
  const declared = at(location, () => mapping(raw, 'variants'))
  const builds = new Map<string, Localization | undefined>()
  const names = Object.keys(declared)
  const seen = new Set<string>()
  for (const variant of names) {
    const field = 'variants.' + variant
    at({ file, variant, field }, () => {
      if (!/^[A-Za-z][\w-]*$/.test(variant)) throw invalid(`Invalid variant ID "${variant}".`, {})
      if (seen.has(variant.toLowerCase())) throw invalid(`Conflicting variant ID "${variant}".`, {})
      seen.add(variant.toLowerCase())
      const settings = mapping(declared[variant], field)
      checkKeys(settings, ['locales'], field, field + '.')
      builds.set(variant, publishedLocales(settings.locales, field + '.locales', site))
    })
  }
  if (!Object.hasOwn(declared, 'default')) {
    throw invalid('Declare a default variant.', { file, field: 'variants.default' })
  }
  if (requested !== undefined && !Object.hasOwn(declared, requested)) {
    throw invalid(`Unknown variant "${requested}". Available variants: ${names.join(', ')}.`, location)
  }
  return builds
}
