import type { Item, SiteModule, SitePlan, Warnings } from '../core/index.js'

/** The root of each branch is a section on the homepage. */
export function slug(site: SitePlan, current: SiteModule): string {
  const segments = []
  while (current.parent !== null) {
    segments.unshift(current.id)
    current = site.modules[current.parent]
  }
  return segments.join('/')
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

export function viewProps(mod: SiteModule, item?: Item) {
  const { data, images } = item ?? mod
  // Module IDs exclude dots. Item IDs exclude ~, so it can safely stand for spaces in HTML IDs.
  const id = item ? mod.id + '.' + item.id.replaceAll(' ', '~') : mod.id
  const href = item && mod.template !== 'std/modal' ? '#' + encodeURIComponent(id) : undefined
  return { id, href, module: mod, item, data, images }
}

export type ViewProps = ReturnType<typeof viewProps>
