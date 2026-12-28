import { invalid } from './diagnostics.js'
import { checkKeys } from './files.js'
import type { SitePlan } from './index.js'

// Module IDs exclude dots. Item IDs exclude ~, so it can stand for a space.
export function itemAnchor(moduleId: string, itemId: string) {
  return moduleId + '.' + itemId.replaceAll(' ', '~')
}

export function namedAction(href: unknown, allowPage = true) {
  if (!href || typeof href !== 'object' || Array.isArray(href)) return
  const target = href as Record<string, unknown>
  checkKeys(target, allowPage ? ['module', 'item', 'page'] : ['module', 'item'], 'href', 'href.')
  const { module, item, page } = target
  if (typeof module !== 'string') throw invalid('Expected a module ID string.', { field: 'href.module' })
  if (item !== undefined && typeof item !== 'string') {
    throw invalid('Expected an item ID string.', { field: 'href.item' })
  }
  if (page !== undefined && typeof page !== 'string') {
    throw invalid('Expected a page ID string.', { field: 'href.page' })
  }
  return { module, item, page }
}

// Both YAML actions and custom views can address sections and non-modal bodies.
export function destinationModule(site: SitePlan, moduleId: string, itemId?: string, pageId?: string) {
  if (!Object.hasOwn(site.modules, moduleId)) {
    throw invalid(`Unknown module: ${moduleId}`, { field: 'href.module' })
  }
  const mod = site.modules[moduleId]
  if (itemId !== undefined && ((!site.pages && mod.template === 'std/modal') || !mod.items.some(item => item.id === itemId))) {
    const message = site.pages ? `Unknown record "${moduleId}[${itemId}]".` : `Module "${moduleId}" has no body for item "${itemId}"`
    throw invalid(message, { field: 'href.item' })
  }
  if (pageId !== undefined) {
    if (!site.pages) throw invalid('Page targets require pages.', { field: 'href.page' })
    if (!Object.hasOwn(site.pages, pageId)) throw invalid(`Unknown page: ${pageId}`, { field: 'href.page' })
  }
  return mod
}

// Index only generated destinations. Retain original IDs as lookup keys, including
// spaces. A localized or deserialized plan rebuilds this index on its first link.
interface Destinations {
  targets: Map<string, Map<string, string>>
  // A whole module (null) renders all its records, even when they have no address.
  sources: Map<string, Set<string | null>>
}
const cache = new WeakMap<SitePlan, Destinations>()

export function destinations(site: SitePlan) {
  const existing = cache.get(site)
  if (existing) return existing
  const targets: Destinations['targets'] = new Map()
  const sources: Destinations['sources'] = new Map()
  for (const [page, { path, sections }] of Object.entries(site.pages ?? {})) {
    const owners = new Map<string, number>()
    for (const section of sections) {
      const mod = site.modules[section.module]
      if (!sources.has(mod.id)) sources.set(mod.id, new Set())
      sources.get(mod.id)!.add(section.item)
      function register(item: string | null) {
        const anchor = item === null ? mod.id : itemAnchor(mod.id, item)
        const prior = owners.get(anchor)
        if (prior !== undefined) {
          const field = `pages.${page}.${section.index}`
          throw invalid(`Duplicate #${anchor} at pages.${page}.${prior} and ${field}.`,
            { file: 'zstro.yaml', field, module: mod.id, item: item ?? undefined })
        }
        owners.set(anchor, section.index)
        const key = item === null ? mod.id : mod.id + '.' + item
        const pages = targets.get(key) ?? new Map<string, string>()
        pages.set(page, path + '#' + encodeURIComponent(anchor))
        targets.set(key, pages)
      }
      register(section.item)
      if (section.item === null && mod.template !== 'std/modal') {
        for (const item of mod.items) register(item.id)
      }
    }
  }
  const table = { targets, sources }
  cache.set(site, table)
  return table
}

export function destinationPath(site: SitePlan, moduleId: string, itemId?: string, pageId?: string) {
  const mod = destinationModule(site, moduleId, site.pages ? undefined : itemId, pageId)
  if (!site.pages) {
    const section = mod.navigation.section
    return itemId === undefined ? section : section.split('#')[0] + '#' + encodeURIComponent(itemAnchor(moduleId, itemId))
  }
  const key = itemId === undefined ? moduleId : moduleId + '.' + itemId
  const matches = destinations(site).targets.get(key)
  const url = pageId === undefined
    ? (matches?.size === 1 ? matches.values().next().value : undefined)
    : matches?.get(pageId)
  if (url) return url
  const available = matches ? ` Candidate pages: ${[...matches.keys()].join(', ')}.` : ''
  const reason = pageId !== undefined ? `Missing target "${key}" on page "${pageId}".`
    : matches ? `Ambiguous target "${key}".` : `No published target for "${key}".`
  throw invalid(reason + available, { field: itemId === undefined ? 'href.module' : 'href.item' })
}
