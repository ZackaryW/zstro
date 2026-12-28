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
export function destinationModule(site: SitePlan, moduleId: string, itemId?: string) {
  if (!Object.hasOwn(site.modules, moduleId)) {
    throw invalid(`Unknown module: ${moduleId}`, { field: 'href.module' })
  }
  const mod = site.modules[moduleId]
  if (itemId !== undefined && (mod.template === 'std/modal' || !mod.items.some(item => item.id === itemId))) {
    throw invalid(`Module "${moduleId}" has no body for item "${itemId}"`, { field: 'href.item' })
  }
  return mod
}

// Index only generated destinations. Retain original IDs as lookup keys, including
// spaces. A localized or deserialized plan rebuilds this index on its first link.
type Destinations = Map<string, Map<string, string>>
const cache = new WeakMap<SitePlan, Destinations>()

export function destinations(site: SitePlan) {
  const existing = cache.get(site)
  if (existing) return existing
  const table: Destinations = new Map()
  for (const [page, { path, sections }] of Object.entries(site.pages ?? {})) {
    const owners = new Map<string, number>()
    for (const section of sections) {
      const mod = site.modules[section.module]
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
        const pages = table.get(key) ?? new Map<string, string>()
        pages.set(page, path + '#' + encodeURIComponent(anchor))
        table.set(key, pages)
      }
      register(section.item)
      if (section.item === null && mod.template !== 'std/modal') {
        for (const item of mod.items) register(item.id)
      }
    }
  }
  cache.set(site, table)
  return table
}

export function destinationPath(site: SitePlan, moduleId: string, itemId?: string, pageId?: string) {
  const mod = destinationModule(site, moduleId, site.pages ? undefined : itemId)
  if (!site.pages) {
    if (pageId !== undefined) throw invalid('Page targets require pages.', { field: 'href.page' })
    const section = mod.navigation.section
    return itemId === undefined ? section : section.split('#')[0] + '#' + encodeURIComponent(itemAnchor(moduleId, itemId))
  }
  if (pageId !== undefined && !Object.hasOwn(site.pages, pageId)) {
    throw invalid(`Unknown page: ${pageId}`, { field: 'href.page' })
  }
  const key = itemId === undefined ? moduleId : moduleId + '.' + itemId
  const matches = destinations(site).get(key)
  const url = pageId === undefined
    ? (matches?.size === 1 ? matches.values().next().value : undefined)
    : matches?.get(pageId)
  if (url) return url
  const available = matches ? ` Candidate pages: ${[...matches.keys()].join(', ')}.` : ''
  const reason = pageId !== undefined ? `Missing target "${key}" on page "${pageId}".`
    : matches ? `Ambiguous target "${key}".` : `No published target for "${key}".`
  throw invalid(reason + available, { field: itemId === undefined ? 'href.module' : 'href.item' })
}
