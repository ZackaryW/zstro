#!/usr/bin/env node
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { reportSite } from './core/authoring.js'
import { loadSite, zstro } from './index.js'

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string' },
      debug: { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [command, directory = '.'] = positionals
  const usage = [
    'Usage: zstro check [directory] [--json]',
    '       zstro inspect [directory] --json',
    '       zstro ingest payload.json',
    '       zstro <dev|build> [directory] [--port 4321] [--debug]',
    '       zstro gitops-install',
  ].join('\n')
  if (values.help) return console.log(usage)
  if (positionals.length > 2) throw Error(usage)

  if (command === 'gitops-install') {
    if (positionals.length !== 1 || Object.keys(values).length) throw Error(usage)
    const { installWorkflow } = await import('./gitops/install.js')
    return console.log(installWorkflow())
  }

  const root = resolve(directory)
  if (values.json) {
    if (!['inspect', 'check'].includes(command) || values.port !== undefined || values.debug) throw Error(usage)
    const report = reportSite(root, command === 'inspect')
    console.log(JSON.stringify(report))
    if (!report.valid) process.exitCode = 1
    return
  }
  if (command === 'ingest') {
    if (positionals.length !== 2 || values.port !== undefined || values.debug) throw Error(usage)
    const { ingestFile } = await import('./ingest/index.js')
    console.log(JSON.stringify({ files: await ingestFile(process.cwd(), directory) }))
    return
  }
  if (command === 'check') {
    const plan = loadSite(root)
    console.log(plan.title + ' · ' + Object.keys(plan.modules).length + ' modules')
    return
  }
  if (command !== 'build' && command !== 'dev') throw Error(usage)
  const { build, dev } = await import('astro')
  const config = {
    root, configFile: false as const,
    integrations: [zstro({ debug: values.debug })],
    devToolbar: { enabled: false },
  }
  if (command === 'build') return build(config)
  const port = Number(values.port ?? 4321)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid development port')
  await dev({ ...config, server: { host: '127.0.0.1', port } })
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
