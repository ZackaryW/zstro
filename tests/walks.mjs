import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { stringify } from 'yaml'
import { install, run } from './support.mjs'

const messages = {
  en: {
    siteTitle: 'City walks', heading: 'Visit {venue}', venue: 'the museum',
    harbor: 'The harbor', photo: 'Blue boats', map: 'Map', notes: 'Tips',
    'ui.languageMenu': 'Choose language', 'ui.close': 'Close',
  },
  fr: {
    siteTitle: 'Balades en ville', heading: 'Visiter {venue}', venue: 'le musée',
    harbor: 'Le port', photo: 'Bateaux bleus', map: 'Plan', notes: 'Conseils',
    'ui.languageMenu': 'Choisir la langue', 'ui.close': 'Fermer',
  },
  'pt-BR': {
    siteTitle: 'Passeios pela cidade', heading: 'Visite {venue}', venue: 'o museu',
    harbor: 'O porto', photo: 'Barcos azuis', map: 'Mapa', notes: 'Dicas',
    'ui.languageMenu': 'Escolher idioma', 'ui.close': 'Fechar',
  },
}

export function walks(t, { languages = ['en', 'fr'], frenchLabel = 'Français' } = {}) {
  const root = install('walks')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function write(file, value) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, typeof value === 'string' ? value : stringify(value))
  }

  const select = choices => Object.fromEntries(languages.map(tag => [tag, choices[tag]]))
  const locales = select({
    en: { label: 'English', shortLabel: 'EN' },
    fr: { label: frenchLabel, shortLabel: 'FR' },
    'pt-BR': { label: 'Português', shortLabel: 'PT' },
  })
  write('zstro.yaml', {
    version: 1,
    title: '{siteTitle}',
    sources: ['src'],
    localization: { default: languages[0], locales },
    modules: {
      welcome: 'std/hero',
      gallery: { template: 'std/gallery', parent: 'welcome' },
      map: { template: 'std/article', parent: 'gallery' },
      notes: 'std/modal',
    },
  })
  write('locale.yaml', select(messages))
  write('src/welcome/data.yaml', 'title: "{heading}"')
  write('src/[gallery]/data.yaml', 'title: "{heading}"')
  write('src/[gallery]/locale.yaml', select({
    en: { venue: 'the waterfront' }, fr: { venue: 'les quais' }, 'pt-BR': { venue: 'a orla' },
  }))
  write('src/[gallery]/harbor.yaml', 'title: "{harbor}"\nalt: "{photo}"')
  write('src/[gallery]/harbor.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="16"><path d="M0 0h32l-8 16H8Z" fill="blue"/></svg>')
  write('src/[gallery]/港.yaml', 'title: 港')
  write('src/map/data.yaml', 'title: "{map}"')
  write('src/notes/data.yaml', 'title: "{notes}"')

  // Mount the static build under the same subdirectory Astro uses for links.
  write('astro.config.mjs', `import zstro from 'zstro'
export default { base: '/guide/', outDir: './dist/guide/', integrations: [zstro()] }`)
  return {
    root, write,
    cli: join(root, 'node_modules/zstro/dist/cli.js'),
    build: () => run(root, process.execPath, ['node_modules/astro/bin/astro.mjs', 'build']),
  }
}
