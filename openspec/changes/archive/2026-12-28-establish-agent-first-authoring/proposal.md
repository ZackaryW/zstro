# Proposal

## Why

A coding agent adding a stop to City walks needs to locate the gallery, translations and local views before editing. Today `zstro check` prints a title and module count, and the agent has to interpret prose to locate a missing translation.

## What Changes

- Add read-only `zstro inspect [directory] --json` to describe the site's languages, module tree, source folders, ordered items, dictionaries and view overrides. Show which files actually contribute to a collection assembled from several sources.
- Add `zstro check [directory] --json` for errors and warnings that identify affected files, fields and language fallbacks. Both commands use the existing site validation rules. Existing human-readable commands keep their output and exit behavior.
- Ship a portable `zstro-author` skill with short references for modules, localization and customization. Teach the agent to inspect, edit ordinary files, check related content, validate and build.
- Keep edits under the author's control. Content-writing commands, automatic translation, hosted agents, MCP, publishing workflows and changes to scrolling are outside this change.

## Capabilities

### New Capabilities

- `site-authoring` — Inspect a site's editable inputs, validate changes through structured reports and use the packaged authoring workflow.

### Modified Capabilities

## Impact

The CLI, site discovery and translation diagnostics will expose information they already use during validation. The npm package will include the skill alongside the compiled framework. The guide and tests will cover both the installed CLI and sample sites. Existing site declarations, page generation, Astro integration and runtime dependencies stay unchanged.
