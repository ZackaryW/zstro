import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'

function receive() {
  const { GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, RUNNER_TEMP } = process.env
  if (GITHUB_EVENT_NAME !== 'workflow_dispatch' || !GITHUB_EVENT_PATH || !RUNNER_TEMP) throw Error()
  const runner = realpathSync(RUNNER_TEMP)
  if (runner === process.cwd() || runner.startsWith(process.cwd() + sep)) throw Error()

  const payload = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8')).inputs?.payload
  if (typeof payload !== 'string') throw Error()
  const record = JSON.parse(payload)
  if (!record || Array.isArray(record) || typeof record !== 'object') throw Error()

  const dir = mkdtempSync(join(runner, 'zstro-'))
  try {
    const file = join(dir, 'payload.json')
    writeFileSync(file, payload, { mode: 0o600, flag: 'wx' })
    const result = execFileSync(process.execPath, ['node_modules/zstro/dist/cli.js', 'ingest', file], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    })
    const { files } = JSON.parse(result)
    if (!Array.isArray(files) || !files.every(name => typeof name === 'string')) throw Error()
    writeFileSync(join(runner, 'zstro-files.json'), JSON.stringify(files), { flag: 'wx', mode: 0o600 })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

try {
  receive()
} catch {
  // Parse and subprocess errors may include the raw payload or a signed URL.
  console.error('Submission rejected. Reproduce locally with zstro ingest payload.json.')
  process.exitCode = 1
}
