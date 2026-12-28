import {
  constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync,
  rmdirSync, rmSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { compile } from '../core/compile.js'
import type { Origins } from '../core/discover.js'
import type { SitePlan } from '../core/index.js'

export type Change = { path: string; content: string; previous?: string }
  | { path: string; file: string; previous?: never }

// The compiler reads only YAML. Empty markers preserve the identity of
// existing images and overrides without copying a site's full media library.
function preview(root: string, scratch: string, site: SitePlan, origins: Origins, changes: Change[]) {
  const staged = (path: string) => join(scratch, relative(root, path))
  const folder = (path: string) => mkdirSync(staged(path), { recursive: true })
  function copy(path?: string, marker = false) {
    if (!path) return
    folder(dirname(path))
    if (marker) writeFileSync(staged(path), '')
    else copyFileSync(path, staged(path))
  }
  copy(join(root, 'zstro.yaml'))
  if (site.localization) copy(join(root, 'locale.yaml'))
  site.sources.forEach(folder)
  for (const [id, source] of origins) {
    source.sources.forEach(folder)
    copy(source.file)
    copy(source.translations)
    for (const path of source.items.values()) copy(path)
    const mod = site.modules[id]
    for (const path of Object.values(mod.overrides)) copy(path, true)
    for (const item of mod.items) for (const image of item.images) copy(image, true)
  }
  for (const change of changes) {
    folder(dirname(change.path))
    if ('file' in change) copyFileSync(change.file, staged(change.path))
    else writeFileSync(staged(change.path), change.content)
  }
  compile(scratch, {}, () => {})
  return staged
}

// Create new files exclusively. The one existing dictionary is replaced last
// by a sibling rename, after a final comparison against the original bytes.
export function install(root: string, site: SitePlan, origins: Origins, changes: Change[]) {
  const scratch = mkdtempSync(join(tmpdir(), 'zstro-ingest-'))
  const created: string[] = []
  let album: string | undefined
  try {
    const staged = preview(root, scratch, site, origins, changes)
    for (const { path, previous } of changes) {
      const parent = dirname(path)
      if (!lstatSync(parent, { throwIfNoEntry: false })) {
        mkdirSync(parent)
        album = parent
      }
      if (previous === undefined) {
        copyFileSync(staged(path), path, constants.COPYFILE_EXCL)
        created.push(path)
      } else {
        const local = mkdtempSync(join(parent, '.zstro-'))
        try {
          const candidate = join(local, 'locale.yaml')
          copyFileSync(staged(path), candidate)
          if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== previous) {
            throw Error('Dictionary conflict during ingestion.')
          }
          renameSync(candidate, path)
        } finally {
          rmSync(local, { recursive: true, force: true })
        }
      }
    }
    return changes.map(({ path }) => relative(root, path).split(sep).join('/'))
  } catch (error) {
    for (const path of created.reverse()) unlinkSync(path)
    if (album) rmdirSync(album)
    throw error
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
