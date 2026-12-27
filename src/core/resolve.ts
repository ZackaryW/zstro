import { relative, sep } from 'node:path'
import type { Item, SitePlan } from './index.js'
import type { Catalogs, Dictionary } from './locales.js'

export interface LocaleOptions {
  /** Retain relative per-field diagnostics for a local preview. */
  debug?: boolean
  /** Hosts with their own routes can omit the language selector. */
  routes?: boolean
  onWarning?: (message: string) => void
}

export type Warnings = Record<string, string[]>
type Phrase = { text: string; missing: Set<string>; depth: number }

const maxDepth = 64
const maxLength = 1_000_000

function lookup(dictionary: Dictionary | undefined, lang: string, key: string) {
  const terms = dictionary?.[lang]
  if (terms && Object.hasOwn(terms, key)) return terms[key]
}

// Cache relative chains, so each use of the same phrase reports its own field.
function translator(catalogs: Catalogs, requested: string, options: LocaleOptions, module?: string) {
  const fallback = catalogs.config.default
  const local = module ? catalogs.modules.get(module) : undefined
  const cache = new Map<string, Phrase>()
  const active = new Set<string>()
  const find = (lang: string, key: string) =>
    lookup(local, lang, key) ?? lookup(catalogs.global, lang, key)

  function expand(template: string, lang: string, chain: string[]): Phrase {
    const missing = new Set<string>()
    let text = ''
    let start = 0
    let depth = 0
    for (const match of template.matchAll(/\{\{([\w.-]+)\}\}|\{([\w.-]+)\}/g)) {
      text += template.slice(start, match.index)
      start = match.index! + match[0].length
      if (match[1]) {
        text += '{' + match[1] + '}'
        continue
      }
      const key = match[2]
      const path = [...chain, key]
      const value = find(lang, key)
      const source = value === undefined ? fallback : lang
      const raw = value ?? find(fallback, key)
      if (raw === undefined) throw Error('missing translation ' + path.join(' -> '))
      const id = source + ':' + key
      if (active.has(id)) throw Error('translation cycle ' + path.join(' -> '))
      if (path.length > maxDepth) throw Error('translation depth limit at ' + path.join(' -> '))
      let phrase = cache.get(id)
      if (!phrase) {
        active.add(id)
        phrase = expand(raw, source, path)
        active.delete(id)
        cache.set(id, phrase)
      }
      depth = Math.max(depth, phrase.depth + 1)
      if (chain.length + depth > maxDepth) throw Error('translation depth limit at ' + path.join(' -> '))
      if (lang !== source) missing.add(key)
      for (const nested of phrase.missing) missing.add(key + ' -> ' + nested)
      text += phrase.text
      if (text.length > maxLength || missing.size > 1024) {
        throw Error('translation expansion limit at ' + path.join(' -> '))
      }
    }
    text += template.slice(start)
    if (text.length > maxLength) throw Error('translation expansion limit exceeded')
    return { text, missing, depth }
  }

  return function translate(owner: { warnings?: Warnings }, file: string, item?: string) {
    function field(value: unknown, name: string): unknown {
      if (Array.isArray(value)) return value.map((part, i) => field(part, name + '.' + i))
      if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, field(v, name ? name + '.' + k : k)]))
      }
      if (typeof value !== 'string' || !value.includes('{')) return value
      const location = [module, item, name].filter(Boolean).join(' / ') + ' in ' + file
      let phrase: Phrase
      try {
        phrase = expand(value, requested, [])
      } catch (error) {
        throw Error(`${requested} ${location}: ${(error as Error).message}`, { cause: error })
      }
      for (const chain of phrase.missing) {
        const message = `Missing ${requested} translation for ${chain}. Showing ${fallback}. Field ${location}.`
        const warn = options.onWarning ?? console.warn
        warn(message)
        if (options.debug) {
          const warnings = owner.warnings ??= Object.create(null)
          const messages = warnings[name] ??= []
          messages.push(message)
        }
      }
      return phrase.text
    }
    return field
  }
}

export function localize(root: string, plan: SitePlan, catalogs: Catalogs, lang: string, options: LocaleOptions) {
  const site = structuredClone(plan)
  site.lang = lang
  const global = translator(catalogs, lang, options)
  site.title = global(site, 'zstro.yaml')(site.title, 'title') as string
  site.ui = {}
  const label = global(site, 'locale.yaml')
  const menu = options.routes !== false || Object.values(catalogs.global).some(
    terms => Object.hasOwn(terms, 'ui.languageMenu'))
  if (menu && Object.keys(catalogs.config.locales).length > 1) {
    site.ui.languageMenu = label('{ui.languageMenu}', 'ui.languageMenu') as string
  }
  if (Object.values(site.modules).some(mod => mod.template === 'std/modal')) {
    site.ui.close = label('{ui.close}', 'ui.close') as string
  }
  for (const mod of Object.values(site.modules)) {
    const translate = translator(catalogs, lang, options, mod.id)
    const original = plan.modules[mod.id]
    function data(source: Item, target: Item) {
      const path = catalogs.paths.get(source)
      if (!path) return
      const fields = translate(target, relative(root, path).split(sep).join('/'), target === mod ? undefined : target.id)
      target.data = fields(source.data, '') as Item['data']
    }
    data(original, mod)
    mod.items.forEach((item, index) => data(original.items[index], item))
  }
  return site
}
