import { destinationModule, destinationPath, itemAnchor } from '../core/actions.js'
import type { Item, Placement, SiteModule, SitePlan, Warnings } from '../core/index.js'

export { itemAnchor }

export function linkResolver(site: SitePlan, base: string) {
  return (moduleId: string, itemId?: string, pageId?: string) =>
    base + destinationPath(site, moduleId, itemId, pageId).slice(1)
}

export function imageHint(mod: SiteModule, firstHeroImage = false) {
  const { images } = mod.loading
  return images === 'auto' ? (firstHeroImage ? 'eager' : 'lazy') : images
}

export function title({ data, id }: Item, selectedId?: string | null): string {
  return typeof data.title === 'string' && data.title.trim() ? data.title : selectedId ?? id.replace(/[-_]/g, ' ')
}

// Index the bound, localized records once, even when every record has its own lazy resource.
const records = new WeakMap<SiteModule, Map<string, Item>>()

export function sectionAt(site: SitePlan, document: SitePlan['documents'][number], index: number) {
  const anchor = document.sections[index]
  const placement = document.page && site.pages ? site.pages[document.page].sections[index] : undefined
  const source = site.modules[placement?.module ?? anchor]
  let module = source
  if (placement?.item != null) {
    let items = records.get(source)
    if (!items) {
      items = new Map(source.items.map(item => [item.id, item]))
      records.set(source, items)
    }
    const { data, images, warnings } = items.get(placement.item)!
    // Present one record as a full section. itemsFor still sees the original collection.
    module = { ...source, data, images, warnings, items: [] }
  }
  return {
    module, placement, anchor,
    href: '#' + encodeURIComponent(anchor),
    label: title(module, placement?.item),
    warning: fallback(module.warnings, 'title'),
  }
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
  itemsFor?: ReturnType<typeof collectionResolver>, placement?: Placement) {
  const { data, images } = item ?? mod
  const id = item ? itemAnchor(mod.id, item.id) : placement?.anchor ?? mod.id
  const href = item && mod.template !== 'std/modal' ? '#' + encodeURIComponent(id) : undefined
  return { id, href, hrefFor, itemsFor, module: mod, item, data, images, ...(placement && { placement }) }
}

export type ViewProps = ReturnType<typeof viewProps>
