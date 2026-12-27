import { join, resolve } from 'node:path'
import { discover } from './discover.js'
import { checkKeys, mapping, readData, sourceDirectories } from './files.js'
import { readCatalogs, type Localization } from './locales.js'
import { localize, type LocaleOptions, type Warnings } from './resolve.js'

export type { LocaleOptions, Warnings } from './resolve.js'

export type { Localization } from './locales.js'

export interface Item {
  warnings?: Warnings
  id: string
  data: Record<string, unknown>
  images: string[]
}

export interface SiteModule extends Item {
  template: string
  parent: string | null
  children: string[]
  items: Item[]
  overrides: Partial<Record<'index' | 'card' | 'body', string>>
  styles: string[]
  mobile: boolean
}

export interface SitePlan {
  title: string
  lang: string
  localization?: Localization
  ui?: { languageMenu?: string; close?: string }
  warnings?: Warnings
  roots: string[]
  modules: Record<string, SiteModule>
  styles: string[]
  sources: string[]
}

const templates = new Set([
  'std/hero', 'std/article', 'std/gallery', 'std/carousel', 'std/contact', 'std/modal', 'local',
])

function declaration(id: string, raw: unknown): SiteModule {
  if (!/^[a-zA-Z][\w-]*$/.test(id) || /^(mod_|styling_)|_(mobile|\d+)$/.test(id)) {
    throw new Error(`Invalid or reserved module ID: ${id}`)
  }
  const config = typeof raw === 'string' ? { template: raw } : mapping(raw, id)
  checkKeys(config, ['template', 'parent'], id)
  const { template, parent = null } = config
  if (typeof template !== 'string' || !templates.has(template)) {
    throw new Error(`${id}: unknown template ${template}`)
  }
  if (parent !== null && typeof parent !== 'string') throw new Error(`${id}: invalid parent`)
  return {
    id, template, parent, children: [], data: {}, images: [], items: [],
    overrides: {}, styles: [], mobile: false,
  }
}

function connect(modules: SitePlan['modules']) {
  const roots: string[] = []
  const resolved = new Set<string>()
  for (const mod of Object.values(modules)) {
    const chain = new Set<string>()
    let current = mod
    while (current.parent !== null && !resolved.has(current.id)) {
      if (chain.has(current.id)) {
        throw new Error(`Parent cycle: ${[...chain, current.id].join(' -> ')}`)
      }
      chain.add(current.id)
      if (!Object.hasOwn(modules, current.parent)) {
        throw new Error(`${current.id}: unknown parent ${current.parent}`)
      }
      current = modules[current.parent]
    }
    for (const id of chain) resolved.add(id)
    if (mod.parent === null) roots.push(mod.id)
    else modules[mod.parent].children.push(mod.id)
  }
  return roots
}

/** Compile the entire site without importing the project's Astro components. */
export function loadSite(root: string, options?: LocaleOptions): SitePlan {
  return loadSitePlans(root, options).plan
}

export function loadSitePlans(root: string, options: LocaleOptions = {}): {
  plan: SitePlan
  plans: Record<string, SitePlan>
} {
  const dir = resolve(root)
  const config = readData(join(dir, 'zstro.yaml'))
  checkKeys(config, ['version', 'title', 'lang', 'localization', 'sources', 'modules'], 'zstro.yaml')
  const { title = 'Zstro', lang = 'en' } = config
  if (config.version !== 1) throw new Error('zstro.yaml requires version: 1')
  if (typeof title !== 'string' || typeof lang !== 'string') {
    throw new Error('zstro.yaml title and lang must be strings')
  }
  const sources = sourceDirectories(dir, config.sources)
  const declarations = Object.entries(mapping(config.modules, 'zstro.yaml modules'))
  if (!declarations.length) throw new Error('zstro.yaml requires at least one module')
  const modules = Object.fromEntries(declarations.map(([id, raw]) => [id, declaration(id, raw)]))
  const plan: SitePlan = { title, lang, sources, modules, roots: connect(modules), styles: [] }
  const catalogs = readCatalogs(dir, config)
  if (catalogs) {
    plan.localization = catalogs.config
    plan.lang = catalogs.config.default
  }
  discover(plan, catalogs)
  if (!catalogs) return { plan, plans: { [lang]: plan } }
  const plans = Object.fromEntries(Object.keys(catalogs.config.locales).map(tag =>
    [tag, localize(dir, plan, catalogs, tag, options)]))
  return { plan: plans[plan.lang], plans }
}
