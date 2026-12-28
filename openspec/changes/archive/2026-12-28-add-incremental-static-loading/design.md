# Design

## Context

`Page.astro` renders siblings together. `Module.astro` renders every index, card and body. Navigation keeps references to section elements and consults live item IDs. Moving the entire section into another file would break these lookups. The image hints in `Card.astro` and `Body.astro` are already native HTML.

## Goals / Non-Goals

- Reduce initial transfers for distant sections while preserving one continuous document per parent, native addresses and localized static hosting.
- Keep eager sites unchanged. Avoid pagination, gallery batches, hidden copies of deferred bodies, browser-side template rendering and a running content API.
- Allow a direct visit without JavaScript to reach deferred content through an extra native link. Authors who require a complete initial document can keep eager modules.

## Decisions

### 1. Resolve each loading choice once

```yaml
version: 1
sources: [src]
loading:
  images: auto
  modules: lazy
modules:
  welcome:
    template: std/hero
    loading: { images: eager, modules: eager }
  gallery: std/gallery
  technology:
    template: std/article
    loading: { images: lazy }
  contact: std/contact
```

Validate both mappings when compiling declarations. Overlay site settings on `{ images: auto, modules: eager }` and each module's settings on that result. A parent describes navigation only. Shorthand modules inherit the site settings. Keep the effective settings on the module so custom views can read `module.loading.images`. Standard cards and bodies use one rule for the native `loading` attribute. In auto mode only the first hero image is eager. An eager image inside a lazy module becomes eligible when its markup arrives.

### 2. Reuse one static rendering of the module

Resolve all languages, links, media and records before deciding what to inline. Keep `itemsFor`, inspection and ordered IDs independent of delivery. Only automatic pages with deferred sections need extra resources. CSS-only deferral would still transfer every body. Deferring previews alone would leave the largest part of many galleries inline.

Render a standalone-readable HTML resource per deferred module and locale under the configured base, for example `/tour/_zstro/modules/fr/gallery.html`. Scope resource URLs to the build so old documents cannot silently mix revisions. Use the same Astro views, CSS, language, media URLs and action resolver as an eager render. Serve the equivalent resource in development and invalidate it on content changes. Keep these files outside the public module routing tree. Host-owned routes retain complete plans and their own delivery.

Keep an ordered section wrapper in the parent with the real module ID, space for content, a short accessible label and a native link to the resource. Give each addressable item a compact fallback link carrying its real body ID and targeting that body in the resource. Modal entries have no body links. The resource includes a return link to the owning document. Resolve path-relative actions against the original document in both contexts. Keep same-document item links useful in the standalone resource.

Parse only the expected module from the matching site, build, locale and ID. Replace the wrapper's contents in one operation so tracking retains the wrapper and fallback IDs give way to the real IDs exactly once. Keep fallback-only controls outside the inserted markup. Do not evaluate scripts from downloaded HTML.

### 3. Prioritize a requested destination

Use the existing navigation rules for encoded IDs, base paths, language links and history. Before starting nearby loads, resolve a pending hash to its owning wrapper, including item links, and request it immediately. Wait for the real target before aligning below the fixed header. Suppress automatic fragment replacement until the target resolves, fails or the reader moves on. A newer navigation or intentional scroll cancels the old positioning request.

Observe approaching wrappers above and below the viewport, reserve space so blank sections do not trigger every request at once and share one in-flight request per wrapper. Keep mounted sections. Preserve the visible anchor when an earlier module expands. Do not snap back or move focus on background completion. While a fallback control has focus, preserve an equivalent target or wait for focus to leave before removing it.

A keyboard user can follow a header or content link to a deferred section. A hash navigation and a visibility callback for the same target share one fetch. Keep native links to the standalone resource available during loading and on error. An explicit localized retry shares the same request path. Never retry in a loop. Use the existing UI translation and fallback conventions for new controls on pages that need them. Without script support the links work on their own.

### 4. Make late content interactive

Initialize built-in modal and debug behavior on the inserted subtree exactly once. Keep styles and interactive entry points in the owning page's build. For custom interactive views document a mount-safe pattern such as a scoped custom element with a connected callback. A script that scans the page only at startup can miss a deferred view. Exercise the example controls with lazy loading in a disposable copy and keep the examples eager by default. Avoid a framework-wide plugin system.

## Risks / Trade-offs

- **Deferred sections can shift the viewport.** Verify a slow response above the reader, a short last section, resize, keyboard traversal and history on narrow and wide screens.
- **Static fallback links still add bytes.** Compare initial HTML, later bytes and actual requests on the same large site. Report both first load and the full traversal. A single large gallery still downloads as one unit.
- **Expired caches can serve mismatched HTML.** Publish pages and resources together, validate responses and keep a visible route to recovery.

## Migration Plan

Start with one below-the-fold section. Compare direct links, controls, language switching and no-script navigation in dev and a production build before applying a site default. Remove overrides and the root loading settings, then rebuild cleanly to restore the original behavior.
