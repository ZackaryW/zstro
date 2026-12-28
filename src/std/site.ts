import type { Item, SiteModule, SitePlan, Warnings } from '../core/index.js'

function itemAnchor(moduleId: string, itemId: string) {
  // Module IDs exclude dots. Item IDs exclude ~, so it can stand for a space.
  return moduleId + '.' + itemId.replaceAll(' ', '~')
}

export function linkResolver(site: SitePlan, base: string) {
  return (moduleId: string, itemId?: string) => {
    if (!Object.hasOwn(site.modules, moduleId)) throw Error(`Unknown module: ${moduleId}`)
    const mod = site.modules[moduleId]
    const section = base + mod.navigation.section.slice(1)
    if (itemId === undefined) return section
    if (mod.template === 'std/modal' || !mod.items.some(item => item.id === itemId)) {
      throw Error(`Module "${moduleId}" has no body for item "${itemId}"`)
    }
    return section.split('#')[0] + '#' + encodeURIComponent(itemAnchor(moduleId, itemId))
  }
}

export function title({ data, id }: Item): string {
  return typeof data.title === 'string' && data.title.trim() ? data.title : id.replace(/[-_]/g, ' ')
}

// Standard parts can identify individual fields. A custom part can only
// identify its owner, so it receives all of that owner's diagnostics.
export function fallback(warnings?: Warnings, ...fields: string[]) {
  if (!warnings) return
  if (!fields.length) return JSON.stringify(warnings)
  const affected = fields.filter(field => Object.hasOwn(warnings, field))
  if (affected.length) return JSON.stringify(Object.fromEntries(affected.map(field => [field, warnings[field]])))
}

export function viewProps(mod: SiteModule, item?: Item, hrefFor?: ReturnType<typeof linkResolver>) {
  const { data, images } = item ?? mod
  const id = item ? itemAnchor(mod.id, item.id) : mod.id
  const href = item && mod.template !== 'std/modal' ? '#' + encodeURIComponent(id) : undefined
  return { id, href, hrefFor, module: mod, item, data, images }
}

export type ViewProps = ReturnType<typeof viewProps>
