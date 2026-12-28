export interface Location {
  variant?: string
  file?: string
  field?: string
  module?: string
  item?: string
  locale?: string
  key?: string
}

export interface Diagnostic extends Location {
  code: 'missing_translation' | 'unresolved_translation' | 'translation_cycle' |
    'invalid_yaml' | 'duplicate_item' | 'invalid_site'
  message: string
  fallback?: string
  chain?: string[]
}

// Text callers retain the original error. The CLI serializes only the diagnostic.
export class SiteError extends Error {
  constructor(readonly diagnostic: Diagnostic, message = diagnostic.message) {
    super(message)
  }
}

export function invalid(message: string, location: Location, legacyMessage?: string) {
  return new SiteError({ code: 'invalid_site', message, ...location }, legacyMessage)
}

// Outer readers know the owning module. Inner readers know the precise field.
export function at<T>(location: Location, action: () => T): T {
  try {
    return action()
  } catch (error) {
    if (error instanceof SiteError) {
      throw new SiteError({ ...location, ...error.diagnostic }, error.message)
    }
    throw invalid('Check the input at the indicated location.', location, (error as Error).message)
  }
}
