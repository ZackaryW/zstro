import { at, invalid } from './diagnostics.js'
import { checkKeys, mapping } from './files.js'

const file = 'zstro.yaml'

export function readVariants(raw: unknown, requested?: string) {
  const location = { file, field: 'variants' }
  if (raw === undefined) {
    if (requested !== undefined) throw invalid(`Unknown variant "${requested}". This site declares no variants.`, location)
    return
  }
  const declared = at(location, () => mapping(raw, 'variants'))
  const names = Object.keys(declared)
  const seen = new Set<string>()
  for (const variant of names) {
    const field = 'variants.' + variant
    at({ file, variant, field }, () => {
      if (!/^[A-Za-z][\w-]*$/.test(variant)) throw invalid(`Invalid variant ID "${variant}".`, {})
      if (seen.has(variant.toLowerCase())) throw invalid(`Conflicting variant ID "${variant}".`, {})
      seen.add(variant.toLowerCase())
      const settings = mapping(declared[variant], field)
      checkKeys(settings, [], field, field + '.')
    })
  }
  if (!Object.hasOwn(declared, 'default')) {
    throw invalid('Declare a default variant.', { file, field: 'variants.default' })
  }
  if (requested !== undefined && !Object.hasOwn(declared, requested)) {
    throw invalid(`Unknown variant "${requested}". Available variants: ${names.join(', ')}.`, location)
  }
  return names
}
