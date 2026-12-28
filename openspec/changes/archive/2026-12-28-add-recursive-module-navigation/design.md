# Design

## Context

`src/core/compile.ts` already constructs ordered roots and ordered children. `Page.astro` renders all roots together but supplies a single module ID for each descendant route. `Module.astro` links to those routes, and `src/runtime/navigation.ts` copies recognized fragments into language links. The two public examples also contain handwritten relative links. See the proposal for the motivation.

## Goals / Non-Goals

**Goals**

- Use one rule at every depth. A page consists of the immediate children of one parent. The homepage contains the roots.
- Allow the same section to be reached by a default action, an explicit link, direct URL or ordinary scrolling.
- Keep navigation usable in static HTML, with optional browser enhancements.

**Non-Goals**

- A second page registry, a grouping template, a client-side router, infinite loading, scroll snapping or custom wheel and touch behavior.
- Changes to collection ordering, translations, modal lifecycles, hosting redirects or host-controlled routes.

## Decisions

### 1. Make the parent relationship sufficient

Replace the per-child routing rule everywhere. Keep `version: 1` as the input format and derive document membership solely from `parent`. Group siblings even when there is only one child so adding a second child preserves the first child's address. A separate stack template would add a redundant level to the tree. A compatibility switch would leave agents with two answers for the same hierarchy.

```yaml
version: 1
sources: [src]
modules:
  welcome: std/hero
  guide:
    template: std/article
    entry: stops
    links: [overview, stops, tips]
  overview: { template: std/article, parent: guide }
  stops: { template: std/gallery, parent: guide }
  tips: { template: std/modal, parent: guide }
  map: { template: local, parent: stops }
  contact: { template: std/contact, links: [stops] }
```

A visitor sees the guide teaser between Welcome and Contact. Its primary action lands at Stops. Overview remains above it and Tips below it. The map is one level deeper. A parent can use any existing template.

| Document | Sections in order | Example destination |
| --- | --- | --- |
| `/` | welcome, guide, contact | `/#guide` |
| `/guide/` | overview, stops, tips | `/guide/#stops.harbor` |
| `/guide/stops/` | map | `/guide/stops/#map` |

Compile the ordered documents from the validated tree. The path for a section contains all ancestor IDs from the root down, followed by its own ID as the fragment. A parent opens the same path with its ID appended as a path segment. Leaves generate no separate document. Keep the existing base and locale prefix policy and validate duplicate output paths before rendering.

### 2. Separate opening a branch from locating a module

A parent's primary action opens its child document. Append the optional `entry` as a fragment on this link only. An absent entry opens the top. Opening a bare document directly also starts at the top. A URL fragment always wins. A redirect to an entry would override direct links or browser history.

Explicit `links` are an ordered list of unique module IDs. Each resolves to the target's section, even if the target has children. Use the target's localized title with the existing ID fallback. Validate references after the whole tree is known. Links may cross branches or point back. Only parent edges determine ancestry. Reject unknown IDs, malformed lists and entries outside the direct children at the declaring field.

Use native anchors. Present a primary action labeled with the parent's localized title and an optional group of explicit links next to the module content. Keep indexed cards, modal triggers and existing `data.href` actions independent. Avoid wrapping interactive content in a link. Header links refer to the displayed sections. A return link takes the visitor to the parent section, such as `/guide/#stops` from the map document.

### 3. Share one resolver across the tools and templates

Derive locations once from module IDs. Apply the site base, lower-case locale prefix and existing item fragment encoding when rendering. Supply the same lookup to local views through an optional `hrefFor(moduleId, itemId?)` view prop on automatic pages. This lets a map link to a gallery record without counting parent directories. Keep `routes: false` under the host's control.

Expose a `navigation` object on each inspected module with its site-relative section URL, primary URL or null, entry ID or null and ordered link IDs. Use logical URLs before base and locale prefixes. Keep the JSON envelope at schema version 1, since these fields are additive. See the site-authoring delta for exact names.

### 4. Enhance native scrolling

Render the entire document and its anchors at build time. Keep fragment targets clear of the fixed bar. Load scroll tracking on both single-language and multilingual automatic documents, independently of the language selector. Use a shared active-section calculation for navigation and language links. The section crossing the reading line below the header is active. At the bottom of a scrollable document allow the last visible section to become active even when it is short.

Honor initial fragments, deliberate link clicks and history restoration before tracking subsequent reader scrolling. Preserve an item fragment while its body is in view. Once the reader leaves it, follow the active section. Avoid assigning `location.hash` during passive scrolling because it scrolls again and adds history entries. Replace only the current history entry on a meaningful destination change, retaining its state, path and query. Refresh selector links directly because `replaceState` emits no hash-change event. Use `aria-current="location"` for active section links. Keep focus where the visitor placed it.

## Risks / Trade-offs

- [A parent is visible in one document and opens another] → Test both URLs for the same ID, including a return from a grandchild.
- [Short sections or late-loading images can obscure an explicit target] → Exercise deep links near document boundaries and check layout changes without writing new history during page load.
- [Existing bookmarks may break] → State the breaking change in the guide, publish the new URLs, and verify the old routes are absent from a clean build.
- [Custom links can become stale] → Show a migration table and use the resolver in a public example. Arbitrary strings in custom Astro templates require author review.

## Migration Plan

1. Replace the placement rule in one change. Keep the current declaration format. Generate only the new documents. Do not add aliases, redirects, route flags or version branches.
2. Update City walks so Welcome opens its children Overview, Gallery and Directions in that order with Gallery as the entry. Keep Map under Gallery. The harbor moves from `/en/gallery/#gallery.harbor` to `/en/welcome/#gallery.harbor`. The map moves from `/en/gallery/map/` to `/en/welcome/gallery/#map`. Update the local views and all three translations together.
3. Update Kitchen garden, including the note actions and profile links. Its catalog moves from `/plants/` to `/introduction/#plants`, and care moves from `/plants/care/` to `/introduction/plants/#care`.
4. Audit internal references, docs, skill examples and browser assertions. Check clean static output, direct links, touch navigation, switching languages and return paths. Publish from a clean output directory to avoid leftover pages.
5. If the release needs reverting, restore the entire previous package and matching site sources, then redeploy their static build.
