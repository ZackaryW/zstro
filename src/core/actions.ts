import { invalid } from './diagnostics.js'
import { checkKeys } from './files.js'
import type { SitePlan } from './index.js'

export function namedAction(href: unknown) {
  if (!href || typeof href !== 'object' || Array.isArray(href)) return
  const target = href as Record<string, unknown>
  checkKeys(target, ['module', 'item'], 'href', 'href.')
  const { module, item } = target
  if (typeof module !== 'string') throw invalid('Expected a module ID string.', { field: 'href.module' })
  if (item !== undefined && typeof item !== 'string') {
    throw invalid('Expected an item ID string.', { field: 'href.item' })
  }
  return { module, item }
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
