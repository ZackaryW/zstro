import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { loadSitePlans } from '../core/index.js'
import { bindings } from './bindings.js'

export interface ZstroOptions {
  /** Disable automatic routes in hosts that supply their own pages. */
  routes?: boolean
}

const virtual = 'virtual:zstro'
const resolved = '\0' + virtual

export function zstro({ routes = true }: ZstroOptions = {}): AstroIntegration {
  return {
    name: 'zstro',
    hooks: {
      'astro:config:done'({ injectTypes }) {
        injectTypes({
          filename: 'zstro.d.ts',
          content: `declare module 'virtual:zstro' {
            export const plan: import('zstro/core').SitePlan
            export const plans: Record<string, typeof plan>
            type Component = import('astro').AstroGlobal['self']
            export const templates: Record<string, Record<'index' | 'card' | 'body', Component>>
          }`,
        })
      },
      'astro:config:setup'({ config, injectRoute, updateConfig, addWatchFile }) {
        const root = fileURLToPath(config.root)
        const initial = loadSitePlans(root, { routes })
        const { sources, localization } = initial.plan
        const dictionary = localization && join(root, 'locale.yaml')
        const scope = new Map<string, string>()
        function compile(site: typeof initial) {
          scope.clear()
          for (const mod of Object.values(site.plan.modules)) {
            for (const path of mod.styles) scope.set(path.replaceAll('\\', '/'), mod.id)
          }
          return bindings(site)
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
                    source = compile(loadSitePlans(root, { routes }))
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
