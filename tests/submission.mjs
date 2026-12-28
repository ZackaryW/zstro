import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { stringify } from 'yaml'

export const sample = { module: 'gallery', id: 'clock-tower', data: { title: 'Clock Tower', order: 50 } }
export const localized = {
  version: 1, module: 'gallery', id: 'clock-tower', data: { order: 50 },
  text: {
    en: { title: 'Clock Tower', body: 'Meet at {noon}.' },
    fr: { title: 'Tour de l’horloge', body: 'Rendez-vous à {{midi}}.' },
  },
}

export function site(t, { root, translated, assets } = {}) {
  if (!root) root = mkdtempSync(join(tmpdir(), 'zstro-ingest-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const path = file => join(root, file)
  function put(file, value) {
    mkdirSync(dirname(path(file)), { recursive: true })
    writeFileSync(path(file), typeof value === 'string' || Buffer.isBuffer(value) ? value : stringify(value))
  }
  const config = {
    version: 1, sources: ['src', 'second'], modules: { gallery: 'std/gallery', guide: 'std/article' },
    ingest: { modules: { gallery: { source: 'src', fields: ['title', 'body', 'alt', 'order'] } }, assets },
  }
  if (translated) {
    config.localization = { default: 'en', locales: { en: { label: 'English' }, fr: { label: 'Français' } } }
    put('locale.yaml', { en: { 'ui.languageMenu': 'Language' }, fr: { 'ui.languageMenu': 'Langue' } })
  }
  mkdirSync(path('src/[gallery]'), { recursive: true })
  mkdirSync(path('second/[gallery]'), { recursive: true })
  put('zstro.yaml', config)
  const files = () => readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort()
    .map(name => [name, readFileSync(name)])
  return { root, config, files, path, put }
}
