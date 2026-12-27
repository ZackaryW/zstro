# Design

## Context

The loader builds one plan, accepts a single `lang` string and rejects unknown configuration fields. Collection discovery currently treats every YAML file except `data.yaml` as an item. The generated page uses one header, derives child paths from IDs and obtains media URLs from the Astro integration. Existing hosts import `plan` and `templates` and may disable automatic routes.

## Goals / Non-Goals

Keep one structure and one set of media per site. Let authors translate phrases and reuse terms without copying module directories or creating separate templates for each language. Fixed navigation belongs to the page layout.

The first version covers static text. Runtime arguments, plural rules, per-language templates or media, translated slugs, stored preferences and a translation service are outside this change.

## Decisions

### 1. Declare destinations once

Use the existing version of `zstro.yaml`. A localization block enables the feature. An ordered mapping keeps language identity and the labels used to choose it together. This avoids maintaining an extra list in the header.

```yaml
version: 1
title: "{siteTitle}"
sources: [src]
localization:
  default: en
  locales:
    en: { label: English, shortLabel: EN }
    fr: { label: Français, shortLabel: FR }
modules:
  welcome: std/hero
  gallery: { template: std/gallery, parent: welcome }
```

Canonicalize language tags for HTML and lookup. Derive lowercase URL segments and reject invalid or duplicate normalized tags, empty labels and an undeclared default. Use the full label when the short label is absent. A legacy `lang` on an enabled site must match the default. Without the block, retain the existing plan, routes, filenames and literal braces.

### 2. Give the module the last word

Put the shared `locale.yaml` next to `zstro.yaml`. Each language maps flat keys to plain strings. Full sentences let each language choose its own word order. A shared term can appear more than once.

```yaml
en:
  siteTitle: "City walks"
  venue: "the museum"
  heading: "Visit {venue}"
  harbor: "The harbor"
  ui.languageMenu: "Choose language"
  ui.close: "Close"
fr:
  siteTitle: "Balades en ville"
  venue: "le musée"
  heading: "Visiter {venue}"
  harbor: "Le port"
  ui.languageMenu: "Choisir la langue"
  ui.close: "Fermer"
```

Both `src/welcome/data.yaml` and `src/[gallery]/data.yaml` can use `title: "{heading}"`. The file `src/[gallery]/harbor.yaml` can use `title: "{harbor}"`. The gallery alone can give the shared sentence a different meaning with `src/[gallery]/locale.yaml`.

```yaml
en:
  venue: "the waterfront"
fr:
  venue: "les quais"
```

| Locale | Welcome | Gallery | Gallery item |
| --- | --- | --- | --- |
| en | Visit the museum | Visit the waterfront | The harbor |
| fr | Visiter le musée | Visiter les quais | Le port |

Read one optional local dictionary from `<id>/` or `[id]/` across declared sources. This also covers `<id>_N` records. If a module has only numbered records, use `<id>/locale.yaml` for shared wording. An item can select distinct text by referencing its own key. Separate item dictionaries would create another precedence rule and a file per item.

In localization mode, exclude `locale.yaml` from collection records before pairing filenames. Reject duplicates across sources, per-number dictionaries, invalid values and unexpected locales. Reuse the same path, symlink and YAML protections as module data. Template, styling and mobile directories keep their existing roles.

### 3. Resolve text before rendering

A reference is a single-braced key such as `{heading}` or `{tour.name}`. Keys are flat, case-sensitive names made from letters, digits, underscores, dots and hyphens. A dot is part of the name. Quote YAML values that start with a brace. A doubled pair like `{{heading}}` produces literal braces and is never expanded again.

Walk text values in the site title and module or item data, including nested lists and mappings. Keep object keys, non-string values, IDs, slugs, source paths, media bindings and template selections intact. Pass plain translated values through normal escaping. Never evaluate a message as HTML or a template expression.

For each reference, look up the requested language in the calling module first and then in the global dictionary. Repeat that rule for every nested term, including those in shared phrases. The site title and framework labels use only global scope. Never inherit a parent's dictionary. Resolve `ui.languageMenu` when the selector is used and `ui.close` for standard dialogs. Keeping these strings in the shared file avoids a fourth configuration source.

Track active keys to report cycles with their chain. Cache resolved phrases by locale, calling scope and key so one module's overrides cannot leak into a sibling. Repeated references in separate branches are valid. Bound expansion and diagnose excessive depth or output size.

A missing key tries the following scopes in order. Site-wide fields omit the module steps.

```text
requested module --> requested global --> default module --> default global
                                     |
                               warn on fallback
```

If the entire phrase falls back, expand its children in that fallback language. If only a nested term is missing, keep the surrounding translated phrase and substitute the default term. For example, removing the French `harbor` key above displays “The harbor” with a warning. Report the key chain at each affected field, including cached uses. A missing default after all eligible lookups or a cycle remains an error. Explicit literal text never triggers a warning.

### 4. Share the rendering path

Discover structure and media once, then materialize an independent plan for each language at build time. Retain the existing default `loadSite(root)` and `virtual:zstro` exports. Add a locale-keyed `plans` export for host pages, retaining `plan` as the default. Bind components and import each media file once across plans. This keeps standard views and local overrides on the same props and avoids shipping every dictionary to the browser.

Validate every published locale for check, dev and build. Add the shared file beside the configuration to development watching, since the existing source watcher only covers declared source directories. Rebuild the plans on add, edit or removal, and clear stale per-language caches.

### 5. Keep routes predictable

With multiple published languages, generate the same child paths beneath each locale prefix, including the default. Prefixing every language makes a copied link unambiguous. Carry the Astro base path through home, parent, child, alternate and fragment links. A localized site with a single language keeps the unprefixed routes. Preserve item anchors derived from the original module and item IDs.

The unprefixed entry page lists the localized homepages using ordinary links. With scripting, prefer an exact browser language, then a supported base language, then the configured default. Preserve any query and fragment during entry. Use this selection only at the entry URL. A direct language URL always wins.

### 6. Fix the selector to the page

For multilingual automatic pages, use a single fixed top bar containing the site identity, existing section navigation and language selector. It is a standard layout component outside the ordered modules. Keep the control visible when navigation collapses. Reserve space for the bar and offset scroll targets, including keyboard focus and deep links, at desktop and narrow widths.

Display the active short label. A native disclosure opens a list of real links in declaration order, showing each language's own name. Mark the current destination, set the appropriate language metadata and provide the localized accessible name. Keep keyboard navigation and touch usable. Enhance with Escape, focus return and dismissal on outside interaction.

Static links point to the equivalent page. A small enhancement preserves the current query and any fragment matching an existing section or item. Decode the fragment safely for lookup and retain its original encoding in the destination. Refresh from the original alternate URL after fragment changes. Switching from `/en/gallery/#gallery.harbor` therefore leads to `/fr/gallery/#gallery.harbor`. Without scripting, visitors still reach `/fr/gallery/`.

With `routes: false`, keep the layout and routing entirely host-owned. Provide an explicit language control with host-supplied alternate URLs for hosts that want it. A host can also render a localized plan on its own without adding a control.

### 7. Make incomplete translations visible while authoring

The check command, development server and build report fallback warnings. Deduplicate by locale, source field and key chain within each run. Keep resolved values as strings. Carry a separate record of affected fields for debugging so cached shared phrases, nested keys and repeated uses remain traceable without searching rendered HTML for matching words.

Enable visual diagnostics automatically for development and explicitly for a static debug build with `zstro build --debug` or `zstro({ debug: true })`. The ordinary build omits all diagnostic data and debug-only browser code. A host with automatic routing disabled gets diagnostic information through the integration in debug mode and controls its own markup.

Mark the affected text in red with a warning symbol. Show a keyboard-accessible popover on hover, focus or tap. For example, “Missing fr translation for harbor. Showing en. Field gallery / harbor / title in src/[gallery]/harbor.yaml.” Use a relative authoring path. Dismiss with Escape and restore focus. A warning trigger must not activate an underlying link, toggle or dialog. Keep diagnostic controls outside interactive ancestors.

Mark the nearest visible owner for attributes such as alt text and accessible labels. Use the visible site title for a document title and the relevant part boundary for custom views whose inner markup Zstro does not control. Standard views can identify the exact text field. Removing the fallback on reload must clear its warning. Never expose filesystem locations or diagnostic metadata in ordinary static output.

## Risks / Trade-offs

- A reserved dictionary name can collide with an existing collection item. Reserve it only after opt-in. Document renaming an item that already uses `locale.yaml` before enabling localization.
- The number of generated pages grows with the locale count. Reuse discovery, template bindings and media imports and emit only the selected language's text per page.
- A fixed header may cover anchors or overflow with long labels. Test keyboard use, wrapping, narrow screens and deep links with long translated text.

## Migration Plan

Existing sites need no edits. To opt in, check for reserved filenames, add the shared dictionary and locale declarations, introduce references and local overrides as needed, then run the check command before building. Switching to multiple languages changes child URLs. Sites with existing public links can retain their URL policy through host-controlled routing. To roll back, restore the previous literal content and configuration together.
