import { randomUUID } from 'node:crypto'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { loadSitePlans } from '../core/index.js'
import { bindings } from './bindings.js'

export interface ZstroOptions {
  /** Disable automatic routes in hosts that supply their own pages. */
  routes?: boolean
  /** Show field-level translation warnings in static previews. Always on in dev. */
  debug?: boolean
}

const virtual = 'virtual:zstro'
const resolved = '\0' + virtual

export function zstro({ routes = true, debug = false }: ZstroOptions = {}): AstroIntegration {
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
          }`,
        })
      },
      'astro:config:setup'({ config, command, injectRoute, updateConfig, addWatchFile }) {
        const root = fileURLToPath(config.root)
        const load = () => loadSitePlans(root, { routes, debug: command === 'dev' || debug })
        const initial = load()
        const { sources, localization } = initial.plan
        const dictionary = localization && join(root, 'locale.yaml')
        const scope = new Map<string, string>()
        function compile(site: typeof initial) {
          scope.clear()
          for (const mod of Object.values(site.plan.modules)) {
            for (const path of mod.styles) scope.set(path.replaceAll('\\', '/'), mod.id)
          }
          // A stable dev address allows hot reloads. Production HTML must not
          // accidentally load a different release's fragments after a deploy.
          const revision = command === 'dev' ? 'dev' : randomUUID()
          return `export const revision = "${revision}"\n` + bindings(site)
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
                if (id === virtual) return resolved
              },
              load(id) {
                if (id === resolved) return source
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
