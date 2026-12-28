import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createServer as createProbe } from 'node:net'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

export const project = resolve(import.meta.dirname, '..')

export function run(cwd, command, args, env = {}) {
  // On Windows npm is a command script. Run its JS entry point without a shell.
  if (command === 'npm' && process.platform === 'win32') {
    const npm = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
    command = process.execPath
    args = [npm, ...args]
  }
  try {
    return execFileSync(command, args, {
      cwd, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', ...env }, encoding: 'utf8',
    }).trim()
  } catch (error) {
    throw new Error([error.message, error.stdout].filter(Boolean).join('\n'), { cause: error })
  }
}

// The consumer only declares the tarball. Seed npm's dependency resolution from
// the current lock so this uses the exact Astro and YAML versions tested here.
export function install(name) {
  const work = join(project, '.work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(join(work, name + '-'))
  const tar = run(project, 'npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', root])
  const lock = JSON.parse(readFileSync(join(project, 'package-lock.json'), 'utf8'))
  lock.name = name
  lock.packages[''] = { name, dependencies: lock.packages[''].dependencies }
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify(lock))
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name, private: true, type: 'module' }))
  run(root, 'npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', './' + tar])
  return root
}

export async function startDev(root, cli, args = []) {
  const probe = createProbe().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  probe.close()
  await once(probe, 'close')
  const child = spawn(process.execPath, [cli, 'dev', '--port', String(port), ...args], {
    cwd: root, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  })
  const url = 'http://127.0.0.1:' + port
  let log = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => log += data)
  // Several packed consumers can be starting Astro concurrently on a cold install.
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline && child.exitCode === null && child.signalCode === null) {
    const response = await fetch(url).catch(() => null)
    if (response?.ok) {
      await response.text()
      return { url, child }
    }
    if (response) log += (await response.text()).slice(0, 250)
    await delay(100)
  }
  const reason = child.exitCode ?? child.signalCode ?? 'startup timeout'
  child.kill()
  throw Error(`Could not start development server (${reason})\n` + log.slice(-1800))
}

export function chrome() {
  return chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--disable-gpu'] })
}

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json',
}

// Serve only the generated static output. Using the same origin for successive
// pages allows us to catch missing, incorrectly rooted and stale asset links.
export async function serve(directory) {
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
      const target = resolve(directory, '.' + path, path.endsWith('/') ? 'index.html' : '')
      if (!target.startsWith(directory + sep)) throw Error('Outside dist')
      const data = await readFile(target)
      response.writeHead(200, { 'content-type': mime[extname(target)] ?? 'application/octet-stream' })
      response.end(data)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done))
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    close: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}
