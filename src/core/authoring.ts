import { isAbsolute, relative, sep, win32 } from 'node:path'
import { compile } from './compile.js'
import { SiteError, type Diagnostic } from './diagnostics.js'
import type { Origins } from './discover.js'
import type { LocaleOptions, SitePlan } from './index.js'

function sitePath(root: string, file: string) {
  const name = isAbsolute(file) ? relative(root, file) : file
  if (win32.isAbsolute(name) || name.split(/[\\/]/).includes('..')) return undefined
  return name.split(sep).join('/') || '.'
}

function failure(root: string, error: unknown): Diagnostic {
  if (error instanceof SiteError) {
    const { file, ...details } = error.diagnostic
    return { ...details, file: file && sitePath(root, file) }
  }
  // Filesystem errors may include absolute paths and implementation details.
  const path = (error as NodeJS.ErrnoException)?.path
  return { code: 'invalid_site', message: 'Unable to load site inputs.', file: path && sitePath(root, path) }
}

function inventory(root: string, plan: SitePlan, origins: Origins) {
  const path = (file?: string) => file ? sitePath(root, file) ?? null : null
  const modules = Object.values(plan.modules).map(mod => {
    const inputs = origins.get(mod.id)!
    return [mod.id, {
      template: mod.template, parent: mod.parent, children: mod.children,
      navigation: { ...mod.navigation, section: mod.navigation.section || null },
      sources: inputs.sources.map(path), file: path(inputs.file), translations: path(inputs.translations),
      overrides: Object.fromEntries(Object.entries(mod.overrides).map(([part, file]) => [part, path(file)])),
      items: mod.items.map(item => ({
        id: item.id, ...(item.data.order === undefined ? {} : { order: item.data.order }),
        file: path(inputs.items.get(item.id)), images: item.images.map(path),
      })),
    }]
  })
  return {
    title: plan.title, defaultLanguage: plan.lang,
    languages: plan.localization ? Object.keys(plan.localization.locales) : [plan.lang],
    translations: plan.localization ? 'locale.yaml' : null,
    roots: plan.roots, modules: Object.fromEntries(modules),
    ...(plan.variant && { variant: plan.variant, variants: plan.variants }),
    ...(plan.pages && { pages: plan.pages }),
  }
}

export function reportSite(root: string, inspect: boolean, options: Pick<LocaleOptions, 'variant'> = {}) {
  const warnings: Diagnostic[] = []
  const report = { schemaVersion: 1, warnings }
  try {
    const origins: Origins | undefined = inspect ? new Map() : undefined
    const { plan } = compile(root, options, warning => warnings.push(warning), origins)
    const site = origins && inventory(root, plan, origins)
    return { ...report, valid: true, errors: [], ...site }
  } catch (error) {
    return { ...report, valid: false, errors: [failure(root, error)] }
  }
}
