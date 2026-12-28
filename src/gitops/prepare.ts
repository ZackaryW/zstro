import { execFileSync } from 'node:child_process'
import { appendFileSync, closeSync, lstatSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

function run(command: string, ...args: string[]) {
  return execFileSync(command, args, { encoding: 'utf8', stdio: 'pipe', maxBuffer: 16 * 1024 * 1024 }).trimEnd()
}
const git = (...args: string[]) => run('git', ...args)
const cli = (...args: string[]) => run(process.execPath, 'node_modules/zstro/dist/cli.js', ...args)

function prepare() {
  const { RUNNER_TEMP, GITHUB_EVENT_PATH, GITHUB_SHA, GITHUB_OUTPUT } = process.env
  if (!RUNNER_TEMP || !GITHUB_EVENT_PATH || !GITHUB_OUTPUT || git('rev-parse', 'HEAD') !== GITHUB_SHA) throw Error()

  const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8'))
  const { module, id } = JSON.parse(event.inputs.payload)
  const files: string[] = JSON.parse(readFileSync(join(RUNNER_TEMP, 'zstro-files.json'), 'utf8'))
  const report = JSON.parse(cli('inspect', '--json'))
  if (!report.valid || !Object.hasOwn(report.modules, module)) throw Error()
  const collection = report.modules[module]
  const item = collection.items.find((entry: { id: string }) => entry.id === id)
  const allowed = new Set([item.file, ...item.images, collection.translations])
  if (files.some(file => !allowed.has(file) || !lstatSync(file).isFile())) throw Error()

  // Require the same exact set of staged files before and after running site code.
  if (files.length) git('--literal-pathspecs', 'add', '--', ...files)
  function tree() {
    const staged = git('diff', '--cached', '--no-renames', '--name-only', '-z', 'HEAD').split('\0').filter(Boolean)
    if (staged.length !== files.length || staged.some(file => !files.includes(file))) throw Error()
    if (git('ls-files', '--others', '--exclude-standard', '-z')) throw Error()
    git('diff', '--quiet')
    return git('write-tree')
  }
  const expected = tree()
  if (!JSON.parse(cli('check', '--json')).valid || git('ls-files', '--', 'dist')) throw Error()
  rmSync('dist', { recursive: true, force: true })
  cli('build')
  if (tree() !== expected || git('rev-parse', 'HEAD') !== GITHUB_SHA) throw Error()

  const dir = join(RUNNER_TEMP, 'candidate')
  mkdirSync(dir)
  const patch = openSync(join(dir, 'source.patch'), 'wx')
  try {
    execFileSync('git', ['diff', '--cached', '--binary', '--no-renames', 'HEAD'], { stdio: ['ignore', patch, 'pipe'] })
  } finally {
    closeSync(patch)
  }
  const archive = join(dir, 'site.tar.gz')
  run('tar', '-czf', archive, '-C', 'dist', '.')
  const digest = run('shasum', '-a', '256', archive).split(' ')[0]
  appendFileSync(GITHUB_OUTPUT, `tree=${expected}\ndigest=${digest}\n`)
}

try {
  prepare()
} catch {
  // Keep potentially sensitive diagnostics from site builds out of the workflow log.
  console.error('Rejected candidate. Check the source diff, inspection, validation and production build locally.')
  process.exitCode = 1
}
