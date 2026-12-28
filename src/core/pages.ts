import { destinations, itemAnchor } from './actions.js'
import { at, invalid } from './diagnostics.js'
import { mapping } from './files.js'
import type { Placement, SitePage, SitePlan } from './index.js'

const file = 'zstro.yaml'

// Run after discovery so a selector can use records from any source directory.
export function composePages(plan: SitePlan, raw: unknown) {
  const declared = at({ file, field: 'pages' }, () => mapping(raw, 'pages'))
  if (!Object.hasOwn(declared, 'home')) throw invalid('Declare a home page.', { file, field: 'pages.home' })
  const names = new Map<string, string>()
  const records = new Map<string, Set<string>>()
  const pages: Record<string, SitePage> = {}
  for (const [page, list] of Object.entries(declared)) {
    if (!/^[A-Za-z][\w-]*$/.test(page)) throw invalid('Invalid page ID.', { file, field: 'pages' })
    const field = 'pages.' + page
    const earlier = names.get(page.toLowerCase())
    if (earlier) throw invalid(`Conflicting page IDs: ${earlier} and ${page}.`, { file, field })
    names.set(page.toLowerCase(), page)
    if (!Array.isArray(list)) throw invalid('Expected a list of module selectors.', { file, field })
    const path = page === 'home' ? '/' : '/' + page + '/'
    const sections: Placement[] = []
    for (const [index, selector] of list.entries()) {
      const location = { file, field: field + '.' + index }
      const match = typeof selector === 'string' && /^([a-zA-Z][\w-]*)(?:\[([^\[\]]*)\])?$/.exec(selector)
      if (!match) throw invalid('Expected module, module[] or module[id].', location)
      const [, id, selected] = match
      if (!Object.hasOwn(plan.modules, id)) {
        throw invalid(`Unknown module in "${selector}".`, { ...location, module: id })
      }
      const mod = plan.modules[id]
      function place(item: string | null) {
        const anchor = item === null ? id : itemAnchor(id, item)
        sections.push({ page, index, selector, module: id, item, anchor, location: path + '#' + encodeURIComponent(anchor) })
      }
      if (selected === undefined) place(null)
      else if (selected === '') {
        for (const item of mod.items) place(item.id)
      } else {
        if (!records.has(id)) records.set(id, new Set(mod.items.map(item => item.id)))
        if (!records.get(id)!.has(selected)) {
          throw invalid(`Unknown record in "${selector}".`, { ...location, module: id, item: selected })
        }
        place(selected)
      }
    }
    pages[page] = { path, sections }
    plan.documents.push({ page, path, parent: null, sections: sections.map(section => section.anchor) })
  }
  plan.pages = pages
  const targets = destinations(plan)
  for (const mod of Object.values(plan.modules)) {
    const whole = targets.get(mod.id)
    if (whole?.size === 1) mod.navigation.section = whole.values().next().value!
    for (const [i, id] of mod.navigation.links.entries()) {
      const candidates = targets.get(id)
      if (candidates?.size === 1) continue
      const message = candidates ? `Ambiguous link to ${id} on pages ${[...candidates.keys()].join(', ')}.`
        : `No whole section for ${id}.`
      throw invalid(message, { file, module: mod.id, field: `modules.${mod.id}.links.${i}` })
    }
  }
}
