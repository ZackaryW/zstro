import { compile } from './compile.js'
import type { LocaleOptions, Warnings } from './resolve.js'
import type { Localization } from './locales.js'

export type { LocaleOptions, Warnings } from './resolve.js'

export type { Localization } from './locales.js'

export interface Item {
  warnings?: Warnings
  id: string
  data: Record<string, unknown>
  images: string[]
}

export interface SiteModule extends Item {
  loading: { images: 'auto' | 'lazy' | 'eager'; modules: 'lazy' | 'eager' }
  template: string
  parent: string | null
  children: string[]
  navigation: {
    section: string
    open: string | null
    entry: string | null
    links: string[]
  }
  items: Item[]
  overrides: Partial<Record<'index' | 'card' | 'body', string>>
  styles: string[]
  mobile: boolean
}

/** One authored entry may produce several sections, all sharing its source index. */
export interface Placement {
  page: string
  index: number
  selector: string
  module: string
  item: string | null
  anchor: string
  location: string
}

export interface SitePage {
  path: string
  sections: Placement[]
}

export interface SitePlan {
  /** Active build and declared IDs, omitted on sites without named builds. */
  variant?: string
  variants?: string[]
  title: string
  lang: string
  localization?: Localization
  ui?: {
    languageMenu?: string
    close?: string
    retry?: string
    copyCode?: string
    copied?: string
    copyFallback?: string
  }
  warnings?: Warnings
  roots: string[]
  pages?: Record<string, SitePage>
  documents: { path: string; parent: string | null; sections: string[]; page?: string }[]
  modules: Record<string, SiteModule>
  styles: string[]
  sources: string[]
}

/** Compile the entire site without importing the project's Astro components. */
export function loadSite(root: string, options?: LocaleOptions): SitePlan {
  return loadSitePlans(root, options).plan
}

export function loadSitePlans(root: string, options: LocaleOptions = {}): {
  plan: SitePlan
  plans: Record<string, SitePlan>
} {
  return compile(root, options)
}
