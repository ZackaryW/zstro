import { relative, sep } from 'node:path'
import { SiteError, type Diagnostic } from './diagnostics.js'
import type { Item, SiteModule, SitePlan } from './index.js'
import type { Catalogs, Dictionary } from './locales.js'

export interface LocaleOptions {
  /** Select a declared build. Omission selects default on variant sites. */
  variant?: string
  /** Retain relative per-field diagnostics for a local preview. */
  debug?: boolean
  /** Hosts with their own routes can omit the language selector. */
  routes?: boolean
  onWarning?: (message: string) => void
}

export type Warnings = Record<string, string[]>
type Report = (diagnostic: Diagnostic) => void
type Phrase = { text: string; missing?: Map<string, string[]>; depth: number }

const maxDepth = 64
const maxLength = 1_000_000

function lookup(dictionary: Dictionary | undefined, lang: string, key: string) {
  const terms = dictionary?.[lang]
  if (terms && Object.hasOwn(terms, key)) return terms[key]
}

// Cache relative chains, so each use of the same phrase reports its own field.
function translator(catalogs: Catalogs, requested: string, options: LocaleOptions, report?: Report, mod?: SiteModule) {
  const module = mod?.id
  const fallback = catalogs.config.default
  const local = module ? catalogs.modules.get(module) : undefined
  const cache = new Map<string, Phrase>()
  const active = new Set<string>()
  const find = (lang: string, key: string) =>
    lookup(local, lang, key) ?? lookup(catalogs.global, lang, key)

  function failure(reason: string, chain: string[], code: Diagnostic['code'] = 'invalid_site') {
    const message = chain.length ? reason + ' ' + chain.join(' -> ') : reason
    return new SiteError({ code, message, key: chain.at(-1), chain })
  }

  function expand(template: string, lang: string, chain: string[], onFallback?: (path: string[]) => void): Phrase {
    let missing: Phrase['missing']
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
      if (raw === undefined) throw failure('missing translation', path, 'unresolved_translation')
      const id = source + ':' + key
      if (active.has(id)) throw failure('translation cycle', path, 'translation_cycle')
      if (path.length > maxDepth) throw failure('translation depth limit at', path)
      // JSON reports keep earlier fallbacks even if a later term in this field fails.
      if (lang !== source) onFallback?.(path)
      let phrase = cache.get(id)
      if (phrase) {
        if (onFallback && phrase.missing) {
          for (const nested of phrase.missing.values()) onFallback([...path, ...nested])
        }
      } else {
        active.add(id)
        phrase = expand(raw, source, path, onFallback)
        active.delete(id)
        cache.set(id, phrase)
      }
      depth = Math.max(depth, phrase.depth + 1)
      if (chain.length + depth > maxDepth) throw failure('translation depth limit at', path)
      if (lang !== source) (missing ??= new Map()).set(key, [key])
      if (phrase.missing) {
        missing ??= new Map()
        for (const [label, nested] of phrase.missing) missing.set(key + ' -> ' + label, [key, ...nested])
      }
      text += phrase.text
      if (text.length > maxLength || (missing && missing.size > 1024)) {
        throw failure('translation expansion limit at', path)
      }
    }
    text += template.slice(start)
    if (text.length > maxLength) throw failure('translation expansion limit exceeded', chain)
    return { text, missing, depth }
  }

  return function translate(owner: { warnings?: Warnings }, file: string, item?: string) {
    function field(value: unknown, name: string): unknown {
      if (name === 'code' && mod?.template === 'std/code') return value
      if (Array.isArray(value)) return value.map((part, i) => field(part, name + '.' + i))
      if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, field(v, name ? name + '.' + k : k)]))
      }
      if (typeof value !== 'string' || !value.includes('{')) return value
      const location = [module, item, name].filter(Boolean).join(' / ') + ' in ' + file
      const warning = (label: string) =>
        `Missing ${requested} translation for ${label}. Showing ${fallback}. Field ${location}.`
      let seen: Set<string> | undefined
      const onFallback = report && ((chain: string[]) => {
        const label = chain.join(' -> ')
        if (seen?.has(label)) return
        seen ??= new Set()
        seen.add(label)
        report({
          code: 'missing_translation', message: warning(label), file, field: name, module, item,
          locale: requested, fallback, key: chain.at(-1), chain,
        })
      })
      let phrase: Phrase
      try {
        phrase = expand(value, requested, [], onFallback)
      } catch (error) {
        if (!(error instanceof SiteError)) throw error
        throw new SiteError({
          ...error.diagnostic, file, field: name, module, item, locale: requested,
          message: `${requested} ${location}: ${error.message}`,
        })
      }
      if (report || !phrase.missing) return phrase.text
      for (const label of phrase.missing.keys()) {
        const message = warning(label)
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

export function localize(root: string, plan: SitePlan, catalogs: Catalogs, lang: string, options: LocaleOptions, report?: Report) {
  const site = structuredClone(plan)
  site.lang = lang
  const global = translator(catalogs, lang, options, report)
  site.title = global(site, 'zstro.yaml')(site.title, 'title') as string
  site.ui = {}
  const label = global(site, 'locale.yaml')
  const published = Object.hasOwn(site.localization!.locales, lang)
  const menu = options.routes !== false || Object.values(catalogs.global).some(
    terms => Object.hasOwn(terms, 'ui.languageMenu'))
  if (published && menu && Object.keys(site.localization!.locales).length > 1) {
    site.ui.languageMenu = label('{ui.languageMenu}', 'ui.languageMenu') as string
  }
  // Unlisted modules and empty expansions render no automatic controls.
  const rendered = site.pages && options.routes !== false
    ? Object.values(site.pages).flatMap(page => page.sections.map(s => site.modules[s.module]))
    : Object.values(site.modules)
  if (published && options.routes !== false && rendered.some(mod => mod.loading.modules === 'lazy')) {
    site.ui.retry = label('{ui.retry}', 'ui.retry') as string
  }
  if (published && rendered.some(mod => mod.template === 'std/modal')) {
    site.ui.close = label('{ui.close}', 'ui.close') as string
  }
  if (published && rendered.some(mod => mod.template === 'std/code')) {
    for (const key of ['copyCode', 'copied', 'copyFallback'] as const) {
      const term = 'ui.' + key
      if (Object.values(catalogs.global).some(terms => Object.hasOwn(terms, term))) {
        site.ui[key] = label('{' + term + '}', term) as string
      }
    }
  }
  for (const mod of Object.values(site.modules)) {
    const translate = translator(catalogs, lang, options, report, mod)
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
