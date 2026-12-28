import { isAbsolute, relative, sep, win32 } from 'node:path'
import { compile } from './compile.js'
import { SiteError, type Diagnostic } from './diagnostics.js'

function sitePath(root: string, file: string) {
  const name = isAbsolute(file) ? relative(root, file) : file
  if (win32.isAbsolute(name) || name.split(/[\\/]/).includes('..')) return undefined
  return name.split(sep).join('/') || '.'
}

function failure(root: string, error: unknown): Diagnostic {
  if (error instanceof SiteError) {
    const { file, ...details } = error.diagnostic
    return { ...details, file: file && sitePath(root, file) }
  }
  // Filesystem errors may include absolute paths and implementation details.
  const path = (error as NodeJS.ErrnoException)?.path
  return { code: 'invalid_site', message: 'Unable to load site inputs.', file: path && sitePath(root, path) }
}

export function reportSite(root: string) {
  const warnings: Diagnostic[] = []
  const report = { schemaVersion: 1, warnings }
  try {
    compile(root, {}, warning => warnings.push(warning))
    return { ...report, valid: true, errors: [] }
  } catch (error) {
    return { ...report, valid: false, errors: [failure(root, error)] }
  }
}
