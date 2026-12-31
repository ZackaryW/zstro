import { join, resolve } from 'node:path'
import { readPolicy } from '../ingest/policy.js'
import { checkActions, checkCode, discover, type Origins } from './discover.js'
import { composePages, parsePages } from './pages.js'
import { readVariants } from './variants.js'
import { checkKeys, mapping, readData, sourceDirectories } from './files.js'
import { readCatalogs } from './locales.js'
import { localize, type LocaleOptions } from './resolve.js'
import { at, invalid, type Diagnostic } from './diagnostics.js'
import type { SiteModule, SitePlan } from './index.js'

const templates = new Set([
  'std/hero', 'std/article', 'std/gallery', 'std/carousel', 'std/contact', 'std/modal', 'std/code', 'local',
])

type Loading = SiteModule['loading']

function loading(raw: unknown, inherited: Loading, module?: string): Loading {
  if (raw === undefined) return { ...inherited }
  const field = module ? `modules.${module}.loading` : 'loading'
  const atField = { file: 'zstro.yaml', module, field }
  return at(atField, () => {
    const settings = mapping(raw, field)
    checkKeys(settings, ['images', 'modules'], field, field + '.')
    const { images = inherited.images, modules = inherited.modules } = settings
    if (images !== 'auto' && images !== 'lazy' && images !== 'eager') {
      throw invalid(`${field}.images must be auto, lazy or eager.`, { field: field + '.images' })
    }
    if (modules !== 'lazy' && modules !== 'eager') {
      throw invalid(`${field}.modules must be lazy or eager.`, { field: field + '.modules' })
    }
    return { images, modules }
  })
}

function declaration(id: string, raw: unknown, defaults: Loading, explicit: boolean): SiteModule {
  if (!/^[a-zA-Z][\w-]*$/.test(id) || /^(mod_|styling_)|_(mobile|\d+)$/.test(id)) {
    throw invalid('Invalid or reserved module ID.', { file: 'zstro.yaml', field: 'modules' },
      `Invalid or reserved module ID: ${id}`)
  }
  const location = { file: 'zstro.yaml', module: id, field: 'modules.' + id }
  const config = typeof raw === 'string' ? { template: raw } : at(location, () => mapping(raw, id))
  at(location, () => checkKeys(config, ['template', 'parent', 'entry', 'links', 'loading'], id, location.field + '.'))
  for (const key of ['parent', 'entry']) {
    if (explicit && Object.hasOwn(config, key)) {
      throw invalid(`Remove ${key} when declaring pages.`, { ...location, field: location.field + '.' + key })
    }
  }
  const { template, parent = null } = config
  if (typeof template !== 'string' || !templates.has(template)) {
    throw invalid('Unknown template.', { ...location, field: location.field + '.template' },
      `${id}: unknown template ${template}`)
  }
  if (parent !== null && typeof parent !== 'string') {
    throw invalid('Expected a parent ID or null.', { ...location, field: location.field + '.parent' },
      `${id}: invalid parent`)
  }
  const { entry, links = [] } = config
  if (entry !== undefined && typeof entry !== 'string') {
    throw invalid('Expected a direct child ID.', { ...location, field: location.field + '.entry' })
  }
  if (!Array.isArray(links)) {
    throw invalid('Expected an ordered list of module IDs.', { ...location, field: location.field + '.links' })
  }
  return {
    loading: loading(config.loading, defaults, id),
    navigation: { section: '', open: null, entry: entry ?? null, links },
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
        throw invalid(`Parent cycle: ${[...chain, current.id].join(' -> ')}`,
          { file: 'zstro.yaml', module: current.id, field: `modules.${current.id}.parent` })
      }
      chain.add(current.id)
      if (!Object.hasOwn(modules, current.parent)) {
        throw invalid('Unknown parent module.',
          { file: 'zstro.yaml', module: current.id, field: `modules.${current.id}.parent` },
          `${current.id}: unknown parent ${current.parent}`)
      }
      current = modules[current.parent]
    }
    for (const id of chain) resolved.add(id)
    if (mod.parent === null) roots.push(mod.id)
    else modules[mod.parent].children.push(mod.id)
  }
  return roots
}

// Each document lists exactly one sibling group, starting with the roots.
function compose(modules: SitePlan['modules'], roots: string[]) {
  const documents: SitePlan['documents'] = [{ path: '/', parent: null, sections: roots }]
  const paths = new Set<string>()
  for (const doc of documents) {
    for (const id of doc.sections) {
      const { children, navigation } = modules[id]
      const { entry } = navigation
      const location = (key: string) => ({ file: 'zstro.yaml', module: id, field: 'modules.' + id + '.' + key })
      if (entry !== null && !children.includes(entry)) {
        throw invalid(`${id}: entry must name a direct child.`, location('entry'))
      }
      navigation.section = doc.path + '#' + id
      if (!children.length) continue
      const path = doc.path + id + '/'
      if (paths.has(path.toLowerCase())) {
        throw invalid(`Conflicting document path: ${path}`, { file: 'zstro.yaml', module: id, field: 'modules.' + id })
      }
      paths.add(path.toLowerCase())
      navigation.open = path + (entry ? '#' + entry : '')
      documents.push({ path, parent: id, sections: children })
    }
  }
  return documents
}

export function compile(
  root: string, options: LocaleOptions, report?: (warning: Diagnostic) => void, origins?: Origins,
) {
  const dir = resolve(root)
  const read = (path: string) => readData(path, !!report)
  const config = read(join(dir, 'zstro.yaml'))
  const file = 'zstro.yaml'
  at({ file }, () => checkKeys(config, ['version', 'title', 'lang', 'localization', 'sources', 'modules', 'pages', 'variants', 'loading', 'ingest'], file))
  const { title = 'Zstro', lang = 'en' } = config
  if (config.version !== 1) throw invalid('zstro.yaml requires version: 1', { file, field: 'version' })
  if (typeof title !== 'string' || typeof lang !== 'string') {
    throw invalid('zstro.yaml title and lang must be strings', { file, field: typeof title !== 'string' ? 'title' : 'lang' })
  }
  const sources = at({ file, field: 'sources' }, () => sourceDirectories(dir, config.sources))
  const declarations = at({ file, field: 'modules' }, () => Object.entries(mapping(config.modules, 'zstro.yaml modules')))
  if (!declarations.length) throw invalid('zstro.yaml requires at least one module', { file, field: 'modules' })
  const defaults = loading(config.loading, { images: 'auto', modules: 'eager' })
  const explicit = Object.hasOwn(config, 'pages')
  const modules = Object.fromEntries(declarations.map(([id, raw]) => [id, declaration(id, raw, defaults, explicit)]))
  for (const { id, navigation } of Object.values(modules)) {
    const seen = new Set<string>()
    for (const [i, target] of navigation.links.entries()) {
      const location = { file, module: id, field: `modules.${id}.links.${i}` }
      if (typeof target !== 'string' || !Object.hasOwn(modules, target)) {
        throw invalid(`${id}: unknown module at links[${i}].`, location)
      }
      if (seen.has(target)) throw invalid(`${id}: duplicate link to ${target}.`, location)
      seen.add(target)
    }
  }
  const roots = explicit ? [] : connect(modules)
  const documents = explicit ? [] : compose(modules, roots)
  const plan: SitePlan = { title, lang, sources, modules, roots, documents, styles: [] }
  const catalogs = readCatalogs(dir, config, read)
  if (catalogs) {
    plan.localization = catalogs.config
    plan.lang = catalogs.config.default
  }
  const builds = readVariants(config.variants, plan, options.variant)
  const variants = builds && [...builds.keys()]
  const paths = discover(plan, read, catalogs, origins)
  const pages = explicit ? parsePages(plan, config.pages, variants) : undefined
  const policy = at({ file, field: 'ingest' }, () => readPolicy(config, plan))

  function resolveBuild(site: SitePlan) {
    if (pages) composePages(site, pages)
    checkCode(site, paths)
    checkActions(site, paths)
    if (!catalogs) return { plan: site, plans: { [site.lang]: site }, policy }
    // Validate every source language, then expose only the published plans in author order.
    const all = new Map(Object.keys(catalogs.config.locales).map(tag =>
      [tag, localize(dir, site, catalogs, tag, options, report)]))
    const plans = Object.fromEntries(Object.keys(site.localization!.locales).map(tag => [tag, all.get(tag)!]))
    return { plan: plans[site.lang], plans, policy }
  }
  if (!builds) return resolveBuild(plan)

  // Shared translations are validated for each build, but reported once per field.
  const seen = new Set<string>()
  function once<T>(write: (warning: T) => void) {
    return (warning: T) => {
      const key = JSON.stringify(warning)
      if (!seen.has(key)) write(warning)
      seen.add(key)
    }
  }
  if (report) report = once(report)
  else options = { ...options, onWarning: once<string>(options.onWarning ?? console.warn) }

  let selected: ReturnType<typeof resolveBuild> | undefined
  for (const [variant, localization] of builds) {
    // Navigation is filled in during composition. Keep record identity and file
    // origins while giving each build independent module and destination objects.
    const scoped = Object.fromEntries(Object.values(modules).map(mod => {
      const copy = { ...mod, navigation: { ...mod.navigation } }
      const path = paths.get(mod)
      if (path) paths.set(copy, path)
      return [mod.id, copy]
    }))
    const site = {
      ...plan, variant, variants, modules: scoped, documents: [...documents],
      ...(localization && { localization, lang: localization.default }),
    }
    const result = at({ variant }, () => resolveBuild(site))
    if (variant === (options.variant ?? 'default')) selected = result
    for (const mod of Object.values(scoped)) paths.delete(mod)
  }
  return selected!
}
