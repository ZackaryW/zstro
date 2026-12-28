import { hash, randomUUID } from 'node:crypto'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { loadSitePlans } from '../core/index.js'
import { bindings } from './bindings.js'

export interface ZstroOptions {
  /** Select one declared build, defaulting to "default" on variant sites. */
  variant?: string
  /** Disable automatic routes in hosts that supply their own pages. */
  routes?: boolean
  /** Show field-level translation warnings in static previews. Always on in dev. */
  debug?: boolean
}

const virtual = 'virtual:zstro'
const resolved = '\0' + virtual
const sizeQuery = '?zstro-size'

async function imageSize(file: string) {
  try {
    const { default: sharp } = await import('sharp')
    const { autoOrient } = await sharp(file).metadata()
    return autoOrient
  } catch {
    // Keep serving the original URL even when we cannot read its dimensions.
    return undefined
  }
}

export function zstro({ routes = true, debug = false, variant }: ZstroOptions = {}): AstroIntegration {
  return {
    name: 'zstro',
    hooks: {
      'astro:config:done'({ injectTypes }) {
        injectTypes({
          filename: 'zstro.d.ts',
          content: `declare module 'virtual:zstro' {
            export const revision: string
            export const plan: import('zstro/core').SitePlan
            export const plans: Record<string, typeof plan>
            type Component = import('astro').AstroGlobal['self']
            export const templates: Record<string, Record<'index' | 'card' | 'body', Component>>
          }
          declare module 'virtual:zstro/media' {
            export const imageSizes: ReadonlyMap<string, { width: number; height: number } | undefined>
          }`,
        })
      },
      'astro:config:setup'({ config, command, injectRoute, updateConfig, addWatchFile }) {
        const root = fileURLToPath(config.root)
        const load = () => loadSitePlans(root, { routes, variant, debug: command === 'dev' || debug })
        const initial = load()
        const { sources, localization } = initial.plan
        const dictionary = localization && join(root, 'locale.yaml')
        const scope = new Map<string, string>()
        function compile(site: typeof initial) {
          scope.clear()
          for (const mod of Object.values(site.plan.modules)) {
            for (const path of mod.styles) scope.set(path.replaceAll('\\', '/'), mod.id)
          }
          // Keep dev addresses stable across edits but distinct across builds.
          const release = command === 'dev' ? 'dev' : randomUUID()
          const revision = site.plan.variant ? hash('sha256', release + ':' + site.plan.variant, 'base64url') : release
          const source = bindings(site)
          return { site: `export const revision = "${revision}"\n` + source.site, media: source.media }
        }
        let source = compile(initial)
        addWatchFile(join(root, 'zstro.yaml'))
        if (routes) {
          injectRoute({
            pattern: '/[...slug]',
            entrypoint: new URL('./Page.astro', import.meta.url),
            prerender: true,
          })
        }
        updateConfig({
          vite: {
            plugins: [{
              name: 'zstro:site',
              enforce: 'pre',
              resolveId(id) {
                if (id === virtual || id === virtual + '/media') return '\0' + id
              },
              async load(id) {
                if (id === resolved) return source.site
                if (id === resolved + '/media') return source.media
                if (id.endsWith(sizeQuery)) {
                  const size = await imageSize(id.slice(0, -sizeQuery.length))
                  return 'export default ' + JSON.stringify(size)
                }
              },
              transform(code, id) {
                const module = scope.get(id.split('?')[0])
                if (module) return '@scope ([data-zstro-module="' + module + '"]) {\n' + code + '\n}'
              },
              configureServer(server) {
                server.watcher.add(sources)
                if (dictionary) server.watcher.add(dictionary)
                server.watcher.on('all', (event, file) => {
                  if (event === 'change' && !file.endsWith('.yaml')) return
                  if (file !== dictionary && !sources.some(dir => file.startsWith(dir + sep))) return
                  try {
                    source = compile(load())
                    server.moduleGraph.invalidateAll()
                    server.ws.send({ type: 'full-reload' })
                  } catch (err) {
                    server.ws.send({ type: 'error', err: { message: String(err), stack: '' } })
                  }
                })
              },
            }],
          },
        })
      },
    },
  }
}
