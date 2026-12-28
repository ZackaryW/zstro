import { destinations, itemAnchor } from './actions.js'
import { at, invalid } from './diagnostics.js'
import { mapping } from './files.js'
import type { Placement, SitePage, SitePlan } from './index.js'

const file = 'zstro.yaml'

// Run after discovery so a selector can use records from any source directory.
export function parsePages(plan: SitePlan, raw: unknown, variants: string[] | undefined) {
  const declared = at({ file, field: 'pages' }, () => mapping(raw, 'pages'))
  if (!Object.hasOwn(declared, 'home')) throw invalid('Declare a home page.', { file, field: 'pages.home' })
  const names = new Map<string, string>()
  const records = new Map<string, Set<string>>()
  return Object.entries(declared).map(([page, list]) => {
    if (!/^[A-Za-z][\w-]*$/.test(page)) throw invalid('Invalid page ID.', { file, field: 'pages' })
    const field = 'pages.' + page
    const earlier = names.get(page.toLowerCase())
    if (earlier) throw invalid(`Conflicting page IDs: ${earlier} and ${page}.`, { file, field })
    names.set(page.toLowerCase(), page)
    if (!Array.isArray(list)) throw invalid('Expected a list of module selectors.', { file, field })
    const path = page === 'home' ? '/' : '/' + page + '/'
    const entries = list.map((selector: unknown, index) => {
      const field = `pages.${page}.${index}`
      if (typeof selector !== 'string') throw invalid('Expected a module selector.', { file, field })
      const match = /^([A-Za-z][\w-]*)(?:\[([^\[\]]*)\])?(?:@([A-Za-z][\w-]*))?$/.exec(selector)
      if (!match) throw invalid(`Invalid page selector "${selector}".`, { file, field })
      const [, id, selected, variant] = match
      const location = { file, field, module: id, variant }
      if (variant && !variants?.includes(variant)) {
        throw invalid(`Undeclared variant in "${selector}".`, location)
      }
      if (!Object.hasOwn(plan.modules, id)) {
        throw invalid(`Unknown module in "${selector}".`, location)
      }
      if (selected) {
        if (!records.has(id)) records.set(id, new Set(plan.modules[id].items.map(item => item.id)))
        if (!records.get(id)!.has(selected)) {
          throw invalid(`Unknown record in "${selector}".`, { ...location, item: selected })
        }
      }
      return { index, selector, id, selected, variant }
    })
    return { page, path, entries }
  })
}

export function composePages(plan: SitePlan, parsed: ReturnType<typeof parsePages>) {
  const pages: Record<string, SitePage> = {}
  for (const { page, path, entries } of parsed) {
    const sections: Placement[] = []
    for (const { index, selector, id, selected, variant } of entries) {
      if (variant && variant !== plan.variant) continue
      function place(item: string | null) {
        const anchor = item === null ? id : itemAnchor(id, item)
        sections.push({ page, index, selector, module: id, item, anchor, location: path + '#' + encodeURIComponent(anchor) })
      }
      if (selected === '') {
        for (const item of plan.modules[id].items) place(item.id)
      } else place(selected ?? null)
    }
    pages[page] = { path, sections }
    plan.documents.push({ page, path, parent: null, sections: sections.map(section => section.anchor) })
  }
  plan.pages = pages
  const { targets, sources } = destinations(plan)
  for (const mod of Object.values(plan.modules)) {
    const whole = targets.get(mod.id)
    if (whole?.size === 1) mod.navigation.section = whole.values().next().value!
    if (plan.variant && !sources.has(mod.id)) continue
    for (const [i, id] of mod.navigation.links.entries()) {
      const candidates = targets.get(id)
      if (candidates?.size === 1) continue
      const message = candidates ? `Ambiguous link to ${id} on pages ${[...candidates.keys()].join(', ')}.`
        : `No whole section for ${id}.`
      throw invalid(message, { file, module: mod.id, field: `modules.${mod.id}.links.${i}` })
    }
  }
}
