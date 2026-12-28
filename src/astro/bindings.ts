import { fileURLToPath } from 'node:url'
import type { loadSitePlans } from '../core/index.js'

const defaults = {
  card: fileURLToPath(new URL('../std/Card.astro', import.meta.url)),
  index: fileURLToPath(new URL('../std/Index.astro', import.meta.url)),
  body: fileURLToPath(new URL('../std/Body.astro', import.meta.url)),
}

/** Generate static imports so Vite bundles only the selected components and media. */
export function bindings({ plan, plans }: ReturnType<typeof loadSitePlans>) {
  const imports = new Map<string, string>()
  const styles = [...plan.styles]
  const templates = []
  const images = new Set<string>()
  function bind(file: string) {
    if (!imports.has(file)) imports.set(file, 'view' + imports.size)
    return imports.get(file)
  }
  for (const mod of Object.values(plan.modules)) {
    styles.push(...mod.styles)
    for (const entry of [mod, ...mod.items]) {
      for (const path of entry.images) images.add(path)
    }
    const parts = { ...defaults, ...mod.overrides }
    templates.push(JSON.stringify(mod.id) + ': {' +
      'card:' + bind(parts.card) + ',index:' + bind(parts.index) + ',body:' + bind(parts.body) + '}')
  }

  const files = [...images]
  const path = (file: string) => JSON.stringify(file.replaceAll('\\', '/'))
  // Keep media separate so the standard views can read sizes without importing themselves.
  const media = [
    ...files.map((file, i) => 'import url' + i + ' from ' + path(file + '?url&no-inline')),
    ...files.map((file, i) => 'import size' + i + ' from ' + path(file + '?zstro-size')),
    'export const media = new Map([' + files.map((file, i) => '[' + JSON.stringify(file) + ',url' + i + ']').join(',') + '])',
    'export const imageSizes = new Map([' + files.map((_, i) => '[url' + i + ',size' + i + ']').join(',') + '])',
  ].join('\n')
  // YAML values stay JSON data, even if a field name is "__proto__".
  const site = [
    ...styles.map(file => 'import ' + path(file)),
    ...Array.from(imports, ([file, name]) => 'import ' + name + ' from ' + path(file)),
    'import { media } from "virtual:zstro/media"',
    'export const templates = {' + templates.join(',') + '}',
    'export const plans = JSON.parse(' + JSON.stringify(JSON.stringify(plans)) + ')',
    'export const plan = plans[' + JSON.stringify(plan.lang) + ']',
    'for (const site of Object.values(plans)) {',
    '  for (const mod of Object.values(site.modules)) {',
    '    for (const item of [mod, ...mod.items]) item.images = item.images.map(file => media.get(file))',
    '  }',
    '}',
  ].join('\n')
  return { site, media }
}
