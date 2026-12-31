import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { chrome, project, run, serve } from '../support.mjs'

// Use the checkout's CLI and dependencies, with each site's writes confined to its own copy.
export function copyExamples(t, name = 'homepage') {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const temp = mkdtempSync(join(work, name + '-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  // The project homepage reads the other examples' illustrations and tour declarations.
  const sites = name === 'homepage' ? [name, 'gallery', 'walks', 'pages'] : [name]
  for (const site of sites) {
    cpSync(join(project, 'examples', site), join(temp, site), {
      recursive: true,
      filter: path => !['dist', 'node_modules', '.astro'].includes(basename(path)),
    })
  }
  return temp
}

export async function preview(t, name, edit, variant) {
  const root = join(copyExamples(t, name), name)
  edit?.(root)
  const cli = (...args) => run(root, process.execPath, [join(project, 'dist/cli.js'), ...args])
  const args = variant ? ['--variant', variant] : []
  const report = JSON.parse(cli('inspect', '--json', ...args))
  cli('build', ...args)
  const server = await serve(join(root, 'dist'))
  t.after(server.close)
  const browser = await chrome()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 780 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  return { page, url: server.url, report, root, browser, cli }
}
