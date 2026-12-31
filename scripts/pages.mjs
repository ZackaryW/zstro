import { join, resolve } from 'node:path'
import { build, preview } from 'astro'
import { zstro } from '../dist/index.js'

const repo = resolve(import.meta.dirname, '..')
const sites = [
  ['homepage'],
  ['gallery'],
  ['walks'],
  ['walks', 'pocket'],
  ['pages'],
  ['pages', 'short'],
]

export function pagesBase(path = '') {
  if (!path || path === '/') return '/'
  if (!/^\/[\w.-]+(?:\/[\w.-]+)*\/?$/.test(path) || path.split('/').some(part => /^\.{1,2}$/.test(part)))
    throw Error('Expected a Pages base path such as /project/')
  return path.replace(/\/?$/, '/')
}

export async function buildPages(examples, output, base) {
  // Astro empties each outDir, so build parents before their nested editions.
  for (const [name, variant] of sites) {
    const suffix = name === 'homepage' ? '' : 'examples/' + name + '/' + (variant ? variant + '/' : '')
    await build({
      root: join(examples, name), configFile: false, logLevel: 'warn',
      base: base + suffix, outDir: join(output, suffix),
      integrations: [zstro({ variant })],
      vite: { define: { 'process.env.ZSTRO_SHOWCASE': JSON.stringify('1') } },
    })
  }
}

if (process.argv[1] === import.meta.filename) {
  const base = pagesBase(process.env.PAGES_BASE_PATH)
  const outDir = join(repo, '.work', 'pages')
  await buildPages(join(repo, 'examples'), outDir, base)
  console.log('Built the Zstro homepage and five demo editions in .work/pages for ' + base)
  if (process.argv.includes('--preview')) {
    await preview({
      root: join(repo, 'examples/homepage'), configFile: false,
      base, outDir, integrations: [zstro()],
    })
  }
}
