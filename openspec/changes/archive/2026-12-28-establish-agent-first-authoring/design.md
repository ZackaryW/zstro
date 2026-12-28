# Design

## Context

See [the proposal](proposal.md) and [site authoring requirements](specs/site-authoring/spec.md). The CLI currently checks a site by loading every locale and printing the default title and module count. It can do this before starting Astro. Discovery already knows the real files, but source tracking for YAML records currently depends on localization. The resolver formats warnings as strings. The npm package currently ships only `dist` as an explicit file entry.

## Goals / Non-Goals

**Goals**

- Let one invocation answer either “where should I edit?” or “what needs repair?” using the same validation pass.
- Keep inspection useful across checkout locations and across localized and single-language projects.
- Preserve the existing programmatic site plans, warning callbacks and production output.

**Non-Goals**

- No parallel site parser, public JS API expansion, AI service, agent installation hook or CLI generator for content.
- No attempt to infer arbitrary relationships inside custom components. A successful check still needs a build and a review of the affected pages.

## Decisions

### 1. One JSON contract for the two CLI operations

Handle `--json` in `src/cli.ts` before loading Astro. Require the flag for `inspect` in this release. Keep plain `check`, help, development and build behavior intact, and reject unsupported JSON combinations as usage errors. Accept the same optional directory and default root as `check`. Usage errors are distinct from validation of a selected site.

Both JSON operations return one newline-terminated object. Use stdout exclusively for the document, including invalid-site results. Capture validation warnings in the document once. A separate human summary or a stream of individual events would require additional parsing.

```json
{
  "schemaVersion": 1,
  "valid": true,
  "warnings": [],
  "errors": []
}
```

Only successful inspection adds inventory fields at the top level. Keep the check result compact for repeated use. Additive fields can stay in version 1. Consumers should ignore unknown fields.

### 2. Report source files as discovery finds them

Use a private input tracker during inspection. Keep `loadSite` and `loadSitePlans` as the public entry points for existing callers. Share their compilation path with the CLI report builder. Pass the tracker into `src/core/discover.ts` and record paths when directories, dictionaries and data files are accepted. Associate item origins by module and final item ID so they survive localized plan cloning and sorting. Existing validation rejects ambiguous identities.

A second filesystem scan would duplicate discovery rules. Serializing the site plan directly would expose content, absolute paths and internal state, and it would miss the origin of records on sites without localization. Keep collected origins outside the objects that `src/astro/bindings.ts` serializes.

The inventory has the default plan's `title`, `defaultLanguage`, ordered `languages`, shared dictionary path `translations`, `roots` and a `modules` object keyed by ID. Without localization, use the existing site language and null dictionary paths. Here is a module example with one item.

```json
{
  "template": "std/carousel",
  "parent": "welcome",
  "children": ["map"],
  "sources": ["src/[gallery]"],
  "file": "src/[gallery]/data.yaml",
  "translations": "src/[gallery]/locale.yaml",
  "overrides": { "index": "src/mod_gallery/index.astro" },
  "items": [
    { "id": "harbor", "file": "src/[gallery]/harbor.yaml", "images": ["src/[gallery]/harbor.svg"] }
  ]
}
```

Use an array for `sources` even for a single directory. Kitchen garden combines `src/[plants]` and `season/[plants]`. List ordinary, bracketed and numbered content folders once, excluding style, view and mobile folders. Use null for absent data files and empty arrays or objects for empty collections. Report only actual overrides. Keep image order, numeric item order and declared locale order. Convert file locations to site-relative paths with forward slashes when constructing the report.

### 3. Collect structured diagnostics at the point of failure

Build a diagnostic with `code`, `message` and known context before rendering text. Keep the current text formatter and `onWarning(string)` behavior for normal callers. In `src/core/resolve.ts`, preserve the key chain during expansion, then attach the current field location to each use, including cached phrases. Parsing English warning messages would break when wording changes.

```json
{
  "code": "missing_translation",
  "message": "French uses the English value for harbor.",
  "locale": "fr",
  "fallback": "en",
  "module": "gallery",
  "item": "harbor",
  "file": "src/[gallery]/harbor.yaml",
  "field": "title",
  "key": "harbor",
  "chain": ["harbor"]
}
```

The file identifies the use of the reference. Inspection locates the dictionaries to edit. Omit inapplicable fields, such as item and module on global labels. The key is the last element of the ordered chain. Include `fallback` only when a value was supplied.

Use `missing_translation` for recoverable fallback. Use `unresolved_translation` and `translation_cycle` for fatal lookup errors. Keep a small set of other codes for `invalid_yaml`, `duplicate_item` and `invalid_site`. Carry known file and identifier context from input reading, declaration checks and discovery. Format site-relative diagnostics without stacks, absolute paths or raw parser dumps. If no safe location is available, omit it.

Preserve the existing first-failure behavior. Keep earlier warnings, return the first error in `errors` and set exit code 1. Attempting to continue after an invalid parent or ambiguous input could produce a misleading inventory.

### 4. Package the authoring workflow with Zstro

Add `skills/zstro-author` to the npm files list. Ship `skills/zstro-author/SKILL.md` with skill metadata and relative links to `references/modules.md`, `references/localization.md` and `references/customization.md`. The entry point covers inspection, scoped file edits, checking, building and verifying the result. Load detailed examples only when needed. A repository-only skill would be unavailable to installed consumers.

Use a disposable copy of City walks to demonstrate adding Clock Tower. Use a local image and fictional map coordinates in the test fixture. Update the separate stop list and translated overview counts as well as the gallery. The custom map reads `src/map/data.yaml` and the counts are authored phrases in `locale.yaml`. The skill should request missing facts from the author when necessary. Document opt-in use of the packaged skill in `GUIDE.md` and keep the README link short.

## Risks / Trade-offs

- [Source tracking changes rendering] → Check public plan shapes and production output, including sites with no dictionaries.
- [Diagnostic output drifts] → Assert parsed fields, stdout, stderr and exit codes in CLI tests, alongside existing text and debug tests.
- [A valid site can contain stale custom content] → Exercise the map links and translated counts in the worked example after building.

## Migration Plan

Existing sites need no migration. Consumers opt in with `--json` and can load the packaged skill separately. A rollback can use the previous package and text commands without changing site data.
