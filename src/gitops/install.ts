import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const workflow = '.github/workflows/zstro-ingest.yml'

function inspect(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (stat?.isSymbolicLink()) throw Error(`Refusing to install through symlink ${path}`)
  return stat
}

export function installWorkflow() {
  if (!inspect('zstro.yaml')?.isFile()) throw Error('Run gitops-install in a site root containing zstro.yaml.')
  const contents = readFileSync(new URL('./zstro-ingest.yml', import.meta.url))
  for (const directory of ['.github', '.github/workflows']) {
    const existing = inspect(directory)
    if (!existing) mkdirSync(directory)
    else if (!existing.isDirectory()) throw Error(`Expected a directory at ${directory}`)
  }
  const existing = inspect(workflow)
  if (existing) {
    if (existing.isFile() && contents.equals(readFileSync(workflow))) return `Already installed ${workflow}`
    throw Error(`Refusing to overwrite ${workflow}. Review the existing workflow first.`)
  }
  writeFileSync(workflow, contents, { flag: 'wx' })
  return `Created ${workflow}. Review it before committing it to the default branch.`
}
