import { extname, join } from 'node:path'
import { destinationModule, destinationPath, destinations, namedAction } from './actions.js'
import { at, invalid, SiteError } from './diagnostics.js'
import { entries, type ReadData } from './files.js'
import { dictionary, type Catalogs } from './locales.js'
import type { Item, SiteModule, SitePlan } from './index.js'

const image = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i
const parts = ['card', 'index', 'body'] as const

function matchingFiles(dir: string, pattern: RegExp) {
  return entries(dir)
    .filter(file => file.isFile() && pattern.test(file.name))
    .map(file => join(dir, file.name))
}

function overrides(mod: SiteModule, dir: string) {
  for (const file of entries(dir)) {
    if (!file.isFile() || !file.name.endsWith('.astro')) continue
    const part = parts.find(name => file.name === `${name}.astro`)
    const location = { module: mod.id, file: join(dir, file.name) }
    if (!part) throw invalid('Unknown view override.', location, `${dir}: unknown override ${file.name}`)
    if (mod.overrides[part]) {
      throw invalid(`Duplicate ${part} override.`, location, `${mod.id}: duplicate ${part} override in ${dir}`)
    }
    mod.overrides[part] = join(dir, file.name)
  }
}

function collection(dir: string, files: ReturnType<typeof entries>, module: string,
  paths: Map<Item, string>, localized: boolean, read: ReadData) {
  const items = new Map<string, Item>()
  function item(id: string) {
    if (!/^[\p{L}\p{N}_][\p{L}\p{N}\p{M} ._-]*$/u.test(id)) {
      throw invalid('Invalid item ID.', { file: dir, module, item: id }, `${dir}: invalid item ID ${id}`)
    }
    if (!items.has(id)) items.set(id, { id, data: {}, images: [] })
    return items.get(id)!
  }
  for (const file of files) {
    if (!file.isFile() || file.name === 'data.yaml') continue
    const path = join(dir, file.name)
    const stem = file.name.slice(0, -extname(file.name).length)
    if (file.name.endsWith('.yaml')) {
      if (localized && file.name === 'locale.yaml') continue
      const record = item(stem)
      record.data = at({ module, item: stem }, () => read(path))
      paths.set(record, path)
    } else if (image.test(file.name)) item(stem).images.push(path)
  }
  // Prefer cover files beside the YAML, then append that item's album.
  for (const file of files) {
    if (!file.isDirectory()) continue
    const images = matchingFiles(join(dir, file.name), image)
    if (images.length) item(file.name).images.push(...images)
  }
  return items.values()
}

function order(a: Item, b: Item) {
  const left = a.data.order
  const right = b.data.order
  if (left !== right) {
    if (typeof left !== 'number') return 1
    if (typeof right !== 'number') return -1
    return left - right
  }

  const numericA = /^\d+$/.test(a.id)
  const numericB = /^\d+$/.test(b.id)
  if (numericA && numericB) {
    const diff = BigInt(a.id) - BigInt(b.id)
    if (diff !== 0n) return diff < 0n ? -1 : 1
  }
  if (numericA !== numericB) return numericA ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

// Kept outside SitePlan so paths never enter the generated Astro bindings.
export type Origins = Map<string, {
  sources: string[]
  file?: string
  translations?: string
  items: Map<string, string | undefined>
}>

export function discover(plan: SitePlan, read: ReadData, catalogs?: Catalogs, origins?: Origins) {
  if (origins) {
    for (const id of Object.keys(plan.modules)) origins.set(id, { sources: [], items: new Map() })
  }
  const paths = catalogs?.paths ?? new Map<Item, string>()
  for (const source of plan.sources) {
    for (const folder of entries(source)) {
      if (!folder.isDirectory()) continue
      const name = folder.name
      const dir = join(source, name)
      if (name === 'styling_global') {
        plan.styles.push(...matchingFiles(dir, /\.css$/))
        continue
      }
      const bracket = /^\[(.+)\]$/.exec(name)
      const extension = /^(.+)_(\d+)$/.exec(name)
      const id = bracket?.[1] ?? extension?.[1] ?? name.replace(/^(mod_|styling_)|_mobile$/, '')
      if (!Object.hasOwn(plan.modules, id)) {
        // An Astro source can also contain unrelated folders like pages or layouts.
        if (id === name) continue
        throw invalid('Unknown module.', { file: dir, module: id }, `${dir}: unknown module ${id}`)
      }
      const mod = plan.modules[id]
      if (name === `mod_${id}`) {
        overrides(mod, dir)
        continue
      }
      if (name === `styling_${id}`) {
        mod.styles.push(...matchingFiles(dir, /\.css$/))
        continue
      }
      if (name === `${id}_mobile`) {
        mod.mobile = true
        continue
      }

      // A numbered folder supplies its own record. Ordinary and bracketed
      // folders contribute to the same module, with one shared data.yaml.
      const origin = origins?.get(id)
      origin?.sources.push(dir)
      let target: Item = mod
      if (extension) {
        target = { id: String(BigInt(extension[2])), data: {}, images: [] }
        mod.items.push(target)
      }
      const files = entries(dir)
      if (catalogs && files.some(file => file.name === 'locale.yaml')) {
        const file = join(dir, 'locale.yaml')
        const location = { file, module: id }
        if (extension) throw invalid('Place the dictionary in the module directory.', location,
          `${dir}: put locale.yaml in ${id}/ instead`)
        if (catalogs.modules.has(id)) throw invalid('Duplicate module dictionary.', location,
          `${id}: duplicate locale.yaml in ${dir}`)
        catalogs.modules.set(id, dictionary(file, catalogs.config, read, id))
        if (origin) origin.translations = file
      }
      if (files.some(file => file.name === 'data.yaml')) {
        const path = join(dir, 'data.yaml')
        if (paths.has(target)) throw invalid('Duplicate module data.', { file: path, module: id },
          `${id}: duplicate module data in ${dir}`)
        target.data = at({ module: id, item: extension ? target.id : undefined }, () => read(path))
        paths.set(target, path)
      }
      if (bracket) {
        mod.items.push(...collection(dir, files, id, paths, !!catalogs, read))
      } else {
        for (const file of files) {
          if (file.isFile() && image.test(file.name)) target.images.push(join(dir, file.name))
        }
      }
    }
  }
  for (const mod of Object.values(plan.modules)) {
    if (mod.template === 'local' && !mod.overrides.card) {
      throw invalid(`${mod.id}: missing mod_${mod.id}/card.astro for local template`,
        { file: 'zstro.yaml', module: mod.id, field: `modules.${mod.id}.template` })
    }
    const origin = origins?.get(mod.id)
    if (origin) origin.file = paths.get(mod)
    const seen = new Set<string>()
    for (const item of mod.items) {
      if (seen.has(item.id)) {
        throw new SiteError({
          code: 'duplicate_item', message: `${mod.id}: duplicate item ${item.id}`,
          module: mod.id, item: item.id, file: paths.get(item) ?? item.images[0],
        })
      }
      if (Object.hasOwn(item.data, 'order') && !Number.isSafeInteger(item.data.order)) {
        throw invalid('Item order must be a safe integer.',
          { file: paths.get(item), module: mod.id, item: item.id, field: 'order' },
          `${paths.get(item)}: ${mod.id} item ${item.id} order must be a safe integer`)
      }
      seen.add(item.id)
      origin?.items.set(item.id, paths.get(item))
    }
    mod.items.sort(order)
  }
  return paths
}

export function checkCode(plan: SitePlan, paths: Map<Item, string>) {
  for (const mod of Object.values(plan.modules)) {
    if (mod.template !== 'std/code') continue
    // A collection's data.yaml describes the index. An empty [] produces no block.
    if (!mod.items.length && plan.pages && !destinations(plan).sources.get(mod.id)?.has(null)) continue
    for (const record of mod.items.length ? mod.items : [mod]) {
      if (typeof record.data.code === 'string') continue
      const item = record === mod ? undefined : record.id
      const file = paths.get(record) ?? record.images[0] ?? 'zstro.yaml'
      const name = item ? `${mod.id}[${item}]` : mod.id
      throw invalid(`${name} requires a string code field.`, { file, module: mod.id, item, field: 'code' })
    }
  }
}

// Targets may come from later sources or be selected on multiple pages.
export function checkActions(plan: SitePlan, paths: Map<Item, string>) {
  const sources = plan.variant && plan.pages ? destinations(plan).sources : undefined
  function checkAction(mod: SiteModule, record: Item, published: boolean) {
    if (record.data.href === undefined) return
    const location = { file: paths.get(record), module: mod.id, item: record === mod ? undefined : record.id, field: 'href' }
    at(location, () => {
      const target = namedAction(record.data.href, !!plan.pages)
      if (!target) return
      // Inactive sources must still name real modules, records and pages.
      const resolve = published ? destinationPath : destinationModule
      resolve(plan, target.module, target.item, target.page)
    })
  }
  for (const mod of Object.values(plan.modules)) {
    const selected = sources?.get(mod.id)
    const whole = !sources || selected?.has(null) === true
    checkAction(mod, mod, whole)
    for (const item of mod.items) checkAction(mod, item, whole || selected?.has(item.id) === true)
  }
}
