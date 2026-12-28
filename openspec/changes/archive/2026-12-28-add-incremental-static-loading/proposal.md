# Proposal

## Why

Today every section, card and item body ships in the first HTML document, even for readers who open a link near the end of a long page. Authors need independent control of image loading and whole-section downloads while retaining static hosting, deep links and free scrolling.

## What Changes

- Support `loading.images` (`auto`, `lazy`, `eager`) and `loading.modules` (`eager`, `lazy`) in `zstro.yaml`. Resolve each setting separately, first on the module, then on the site. Keep current image behavior and eager modules as the defaults.
- Apply the image policy to standard views and expose the resolved choice to custom views. Image configuration alone needs no loader.
- Let automatic pages defer a whole module, including its index, cards and bodies. Produce localized HTML at build time, keep native links in the parent document and fetch the section as the reader approaches it.
- Prioritize direct section and item links. Keep navigation usable during failed requests and without JavaScript. Preserve language switching, focus, history and the reader's position.
- Keep the complete collection available to authors and views. This replaces the proposed gallery-only batching feature.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-composition` defines loading defaults, independent overrides and declaration diagnostics.
- `static-rendering` covers native image hints, opt-in module resources, navigation and fallback behavior.

## Impact

Affects declaration validation, standard and custom view inputs, automatic Astro builds and development, navigation, accessibility, examples and authoring guidance. Existing sites retain their output behavior. Hosts that supply their own routes keep control of delivery. No backend or new public child routes are required.
