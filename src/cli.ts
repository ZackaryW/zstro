#!/usr/bin/env node
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { reportSite } from './core/authoring.js'
import { SiteError } from './core/diagnostics.js'
import { loadSite, zstro } from './index.js'

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string' },
      variant: { type: 'string', multiple: true },
      debug: { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [command, directory = '.'] = positionals
  const usage = [
    'Usage: zstro check [directory] [--variant <id>] [--json]',
    '       zstro inspect [directory] --json [--variant <id>]',
    '       zstro ingest payload.json',
    '       zstro dev [directory] [--variant <id>] [--port 4321] [--debug]',
    '       zstro build [directory] [--variant <id>] [--debug]',
    '       zstro gitops-install',
    'Sites with variants use default when --variant is omitted.',
  ].join('\n')
  if (values.help) return console.log(usage)
  if (positionals.length > 2) throw Error(usage)
  const variant = values.variant?.[0]
  if (values.variant) {
    if (!['check', 'inspect', 'dev', 'build'].includes(command))
      throw Error('--variant is supported only by check, inspect, dev and build.')
    if (values.variant.length !== 1 || !variant?.trim())
      throw Error('Supply --variant once with a nonempty ID.')
  }

  if (command === 'gitops-install') {
    if (positionals.length !== 1 || Object.keys(values).length) throw Error(usage)
    const { installWorkflow } = await import('./gitops/install.js')
    return console.log(installWorkflow())
  }

  const root = resolve(directory)
  if (values.json) {
    if (!['inspect', 'check'].includes(command) || values.port !== undefined || values.debug) throw Error(usage)
    const report = reportSite(root, command === 'inspect', { variant })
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
    const plan = loadSite(root, { variant })
    console.log(plan.title + ' · ' + Object.keys(plan.modules).length + ' modules')
    return
  }
  if (command !== 'build' && command !== 'dev') throw Error(usage)
  // Reject bad selections before Astro starts a server or clears dist.
  // The integration emits warnings when it loads the plan for rendering.
  loadSite(root, { variant, onWarning: () => {} })
  const { build, dev } = await import('astro')
  const config = {
    root, configFile: false as const,
    integrations: [zstro({ variant, debug: values.debug })],
    devToolbar: { enabled: false },
  }
  if (command === 'build') return build(config)
  const port = Number(values.port ?? 4321)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid development port')
  await dev({ ...config, server: { host: '127.0.0.1', port } })
}

main().catch(error => {
  let message = error.message
  if (error instanceof SiteError && error.diagnostic.variant) {
    const { variant, file, field } = error.diagnostic
    const context = [file, field].filter(part => part && !message.includes(part))
    if (!message.split(/[^\w-]+/).includes(variant)) context.unshift(`variant "${variant}"`)
    if (context.length) message = context.join(' · ') + ': ' + message
  }
  console.error(message)
  process.exitCode = 1
})
