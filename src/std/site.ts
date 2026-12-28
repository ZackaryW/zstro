import { destinationModule } from '../core/actions.js'
import type { Item, SiteModule, SitePlan, Warnings } from '../core/index.js'

export function itemAnchor(moduleId: string, itemId: string) {
  // Module IDs exclude dots. Item IDs exclude ~, so it can stand for a space.
  return moduleId + '.' + itemId.replaceAll(' ', '~')
}

export function linkResolver(site: SitePlan, base: string) {
  return (moduleId: string, itemId?: string) => {
    const mod = destinationModule(site, moduleId, itemId)
    const section = base + mod.navigation.section.slice(1)
    if (itemId === undefined) return section
    return section.split('#')[0] + '#' + encodeURIComponent(itemAnchor(moduleId, itemId))
  }
}

export function imageHint(mod: SiteModule, firstHeroImage = false) {
  const { images } = mod.loading
  return images === 'auto' ? (firstHeroImage ? 'eager' : 'lazy') : images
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

type CollectionItem = Readonly<{
  id: string
  data: Readonly<Item['data']>
  images: readonly string[]
  warnings?: Readonly<Warnings>
}>

export function collectionResolver(site: SitePlan) {
  return (moduleId: string): readonly CollectionItem[] => destinationModule(site, moduleId).items
}

export function viewProps(mod: SiteModule, item?: Item, hrefFor?: ReturnType<typeof linkResolver>,
  itemsFor?: ReturnType<typeof collectionResolver>) {
  const { data, images } = item ?? mod
  const id = item ? itemAnchor(mod.id, item.id) : mod.id
  const href = item && mod.template !== 'std/modal' ? '#' + encodeURIComponent(id) : undefined
  return { id, href, hrefFor, itemsFor, module: mod, item, data, images }
}

export type ViewProps = ReturnType<typeof viewProps>
