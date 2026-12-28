# Design

## Context

See [the proposal](proposal.md) for the broken link in Kitchen garden. Zstro knows every section after composition and every indexed body after discovery. Only the rendering context knows the deployment base and active language. Today `src/std/Body.astro` accepts a literal URL and `src/std/site.ts` already resolves named targets for custom views.

## Goals / Non-Goals

**Goals**

- Catch a mistyped target during a read-only check and point to the record that needs editing.
- Use one destination rule across YAML actions and custom views. Keep the same source valid when a parent changes.

**Non-Goals**

- Crawl HTML, check the availability of literal URLs, parse links out of prose or add a second navigation syntax to `zstro.yaml`.
- Open a dialog by ID, add controls to collection indexes or generate routes for a host.

## Decisions

### 1. Give the existing action one structured destination

An author can write either of these records wherever the standard body already renders an action.

```yaml
label: Read the potting guide
href: { module: care }
```

```yaml
label: View tomato
href: { module: plants, item: tomato }
```

Reserve a mapping in a module or item record's top-level `href`. The only keys are `module` and optional `item`. Both identify exact strings from inspection. Quote a numbered ID such as `"2"`. A module always means its section, even if it also has a primary action. A module with a modal template has a section, but its individual dialogs lack addressable bodies.

A separate `target` sibling would need a precedence rule whenever both fields appeared. A special string prefix would compete with literal URLs. The YAML shape distinguishes the two cases without either convention. Leave custom nested fields alone.

### 2. Check identity once before translation

Validate at the end of discovery, after all sources and duplicate checks. Use the existing record-to-file map in `src/core/discover.ts`, which is available even when `check` omits the inspection inventory. Validate key names and types, then share the module ownership and addressable item checks with `linkResolver`. Keep the shared logic independent of Astro. Checking each file as it is read would reject forward references to later records.

Report the declaring file, module, optional source item and failing field through the existing `invalid_site` diagnostic. Identify the failing target in the message. Reject placeholder IDs before localization. Valid module and item IDs already exclude braces, so the normal translation pass can still process labels, nested text and string URLs without introducing localized identities.

### 3. Build the URL where the action renders

Keep the mapping in the site data. Resolve it through the existing `hrefFor(module, item?)` prop in the standard body. This covers plain cards, indexed bodies and modal contents. Preserve the current label fallback, warning metadata and literal URL filter. The card's own `href` prop still opens its indexed body. Rewriting that prop would change the card's job and could introduce nested anchors.

A custom view can render its own controls. A host using `routes: false` can supply its own `hrefFor` when rendering a standard body with a named action. If that body needs a resolver and none was supplied, fail with a message pointing to the missing prop. Computing URLs in the compiler would assume the host uses automatic routes and would bake in a base before Astro supplies it.

## Risks / Trade-offs

- **Existing custom data uses an object at top-level `href`.** Document the reserved shape. Put unrelated application metadata under a different field.
- **Literal internal URLs can still go stale.** Recommend IDs for site content and explain the limit of `check`. Use the garden move as the regression test.
- **Removed or renamed IDs invalidate references.** Include the source field in the error so an agent can repair the reference directly.

## Migration Plan

Convert the two numbered notes and Care's return action in Kitchen garden after the renderer supports named links. Their initial destinations must stay identical. In a temporary copy, move Care from Plants to Introduction, remove the obsolete `plants.entry` and rebuild cleanly. The unchanged note must now link to `/introduction/#care`, matching the custom profile link. Exercise the return to `/#notes` as well. If reverting, restore the three literal paths for the deployed tree alongside the previous package.
