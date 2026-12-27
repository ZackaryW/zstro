# Proposal

## Why

A site currently declares one document language and supplies one set of strings. Publishing the same site in several languages should let authors reuse the module tree, item identifiers, media and templates while visitors keep their place when switching languages.

## What Changes

- Opt in through `zstro.yaml`. Declare the default language, published languages and selector labels once. Preserve existing `lang` sites and their URLs.
- Resolve quoted `{key}` references at build time using a shared `locale.yaml` and optional module dictionaries. Let a module override shared wording for its own content, including collection entries.
- Fall back to the default language with a warning when a translation is missing. Flag affected content in red with an explanatory popover during development and debug builds. Keep production pages free of debugging details.
- Reject cycles and keys unresolved even in the default language.
- Generate static localized pages and a fixed, framework-owned top bar with a language selector. Keep ordinary links usable without scripting.
- Expose localized plans to Astro hosts that manage their own routes, with no automatic layout changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-composition` gains locale declarations, scoped dictionaries, placeholder resolution and a reserved metadata filename for localized collections.
- `static-rendering` gains localized pages, navigation, a fixed language selector and opt-in host access to localized plans.

## Impact

The change affects the site loader and check command, Astro bindings and development reloads, standard views and styles, package tests and README examples. It needs no translation service or additional runtime dependency. Existing single-language sites require no migration.
