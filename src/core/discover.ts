import { extname, join } from 'node:path'
import { entries, readData } from './files.js'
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
    if (!part) throw new Error(`${dir}: unknown override ${file.name}`)
    if (mod.overrides[part]) throw new Error(`${mod.id}: duplicate ${part} override in ${dir}`)
    mod.overrides[part] = join(dir, file.name)
  }
}

function collection(dir: string, files: ReturnType<typeof entries>, catalogs?: Catalogs) {
  const items = new Map<string, Item>()
  function item(id: string) {
    if (!/^[\p{L}\p{N}_][\p{L}\p{N}\p{M} ._-]*$/u.test(id)) {
      throw new Error(`${dir}: invalid item ID ${id}`)
    }
    if (!items.has(id)) items.set(id, { id, data: {}, images: [] })
    return items.get(id)!
  }
  for (const file of files) {
    if (!file.isFile() || file.name === 'data.yaml') continue
    const path = join(dir, file.name)
    const stem = file.name.slice(0, -extname(file.name).length)
    if (file.name.endsWith('.yaml')) {
      if (catalogs && file.name === 'locale.yaml') continue
      const record = item(stem)
      record.data = readData(path)
      catalogs?.paths.set(record, path)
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
  const numericA = /^\d+$/.test(a.id)
  const numericB = /^\d+$/.test(b.id)
  if (numericA && numericB) {
    const diff = BigInt(a.id) - BigInt(b.id)
    if (diff !== 0n) return diff < 0n ? -1 : 1
  }
  if (numericA !== numericB) return numericA ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function discover(plan: SitePlan, catalogs?: Catalogs) {
  const loaded = new Set<string>()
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
        throw new Error(`${dir}: unknown module ${id}`)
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
      let target: Item = mod
      if (extension) {
        target = { id: String(BigInt(extension[2])), data: {}, images: [] }
        mod.items.push(target)
      }
      const files = entries(dir)
      if (catalogs && files.some(file => file.name === 'locale.yaml')) {
        if (extension) throw new Error(`${dir}: put locale.yaml in ${id}/ instead`)
        if (catalogs.modules.has(id)) throw new Error(`${id}: duplicate locale.yaml in ${dir}`)
        catalogs.modules.set(id, dictionary(join(dir, 'locale.yaml'), catalogs.config))
      }
      if (files.some(file => file.name === 'data.yaml')) {
        if (target === mod) {
          if (loaded.has(id)) throw new Error(`${id}: duplicate module data in ${dir}`)
          loaded.add(id)
        }
        const path = join(dir, 'data.yaml')
        target.data = readData(path)
        catalogs?.paths.set(target, path)
      }
      if (bracket) {
        mod.items.push(...collection(dir, files, catalogs))
      } else {
        for (const file of files) {
          if (file.isFile() && image.test(file.name)) target.images.push(join(dir, file.name))
        }
      }
    }
  }
  for (const mod of Object.values(plan.modules)) {
    if (mod.template === 'local' && !mod.overrides.card) {
      throw new Error(`${mod.id}: missing mod_${mod.id}/card.astro for local template`)
    }
    mod.items.sort(order)
    const seen = new Set<string>()
    for (const item of mod.items) {
      if (seen.has(item.id)) throw new Error(`${mod.id}: duplicate item ${item.id}`)
      seen.add(item.id)
    }
  }
}
