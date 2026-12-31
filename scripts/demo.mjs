import { spawnSync } from 'node:child_process'

const demos = ['gallery', 'walks', 'pages', 'homepage']
const usage = `Usage: npm run demo -- [${demos.join('|')}] [--variant <id>] [--port 4321] [--debug]
Use homepage for Zstro's project page. Use npm run preview:pages for the site with live examples.
Use pages --variant short for the one-stop tour or walks --variant pocket for French only.
Omit --variant to select default. A final @name includes a section only in that build.
A variant's locales list limits published languages. The collection and its assets stay shared.
Run build separately for each variant and save dist/ before the next build replaces it.
For custom URLs use zstro({ variant: 'short', routes: false }) in the host. See wiki/cli.md.`

export function demoArgs(args) {
  const named = args.length > 0 && !args[0].startsWith('-')
  const name = named ? args[0] : 'gallery'
  if (!demos.includes(name)) throw Error(`Unknown demo "${name}". ${usage}`)
  return ['dev', 'examples/' + name, ...args.slice(named ? 1 : 0)]
}

if (process.argv[1] === import.meta.filename) {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    console.log(usage)
  } else {
    try {
      const result = spawnSync(process.execPath, ['dist/cli.js', ...demoArgs(args)], { stdio: 'inherit' })
      if (result.error) throw result.error
      process.exitCode = result.status ?? 1
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
}
