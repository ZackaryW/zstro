# Proposal

## Why

The homepage already puts several modules in one scrolling document. Deeper in the tree, visitors must open a separate page for each sibling, and authors maintain relative URLs to get readers to the right place.

## What Changes

- Derive every document from the same `parent` relationship. Each parent opens a static document containing its immediate children in declaration order. The homepage follows the same rule for roots.
- Give a parent an optional `entry` for its primary link. Let any module offer several explicit `links` by module ID. A visitor can land in the middle and scroll either way.
- Generate real links, preserve item fragments, and keep the active section, address and language menu in sync as readers move. Keep browser scrolling and Back behavior intact.
- Show the resolved relationships in `inspect --json` and teach authors to migrate links in standard and custom views.
- **BREAKING** Replace individual child pages with anchored sections for all sites. Update demos, tests and guidance in place. Generate no legacy routes, aliases or compatibility redirects.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-composition` defines recursive grouping, entry targets and ordered cross-links.
- `static-rendering` defines generated documents, section links, scrolling and multilingual navigation.
- `site-authoring` exposes navigation to authors and agents and explains URL migration.

## Impact

The plan affects site compilation, automatic Astro routes, standard and custom views, browser navigation, CLI inspection and the packaged authoring guidance. It uses the existing module tree and static output. Hosts with automatic routes disabled keep control of their URLs. No new runtime dependency or backend is required.
