# Localization

[Wiki index](README.md) · [Phrases](#reuse-a-phrase-in-two-modules) · [Language selector](#switch-languages) · [Debug translations](#inspect-missing-translations)

## Publish in more than one language

Start with [City walks](../examples/walks). Keep a single module tree for all languages. In `zstro.yaml`, list the languages in display order and choose a default.

```yaml
version: 1
title: "{siteTitle}"
sources: [src]
localization:
  default: en
  locales:
    en: { label: English, shortLabel: EN }
    fr: { label: Français, shortLabel: FR }
    pt-BR: { label: Português (Brasil), shortLabel: PT }
modules:
  welcome:
    template: std/hero
    entry: gallery
    links: [overview, gallery, directions]
  overview: { template: std/article, parent: welcome }
  gallery: { template: std/carousel, parent: welcome, entry: map }
  directions: { template: std/article, parent: welcome, links: [map] }
  map: { template: local, parent: gallery }
  tips: std/modal
```

Put a shared `locale.yaml` beside `zstro.yaml`. Each language contains a flat mapping of keys to strings. An optional `src/[gallery]/locale.yaml` can override wording for every item in that collection. A regular module can use `src/welcome/locale.yaml`. For numbered records like `notes_1` and `notes_2`, put the dictionary in `src/notes/locale.yaml`. Use one dictionary per module across all sources.

Before enabling localization, rename any collection item called `locale.yaml` and its matching media. The name is reserved for the dictionary when localization is enabled. Existing sites can keep `lang` on its own. If both settings are present, `lang` must agree with the default.

Check the demo from the Zstro repository root.

```sh
npm run build
node dist/cli.js check examples/walks
```

## Reuse a phrase in two modules

A phrase can refer to another key. This excerpt from the shared `locale.yaml` shows two languages.

```yaml
en:
  siteTitle: City walks
  venue: the museum
  heading: "Visit {venue}"
  harbor: The harbor
  ui.languageMenu: Choose language
fr:
  siteTitle: Balades en ville
  venue: le musée
  heading: "Visiter {venue}"
  harbor: Le port
  ui.languageMenu: Choisir la langue
```

Use `title: "{heading}"` in the Welcome and Gallery `data.yaml` files and `title: "{harbor}"` in `src/[gallery]/harbor.yaml`. The gallery overrides the venue in `src/[gallery]/locale.yaml`. These are the relevant entries.

```yaml
en: { venue: the waterfront }
fr: { venue: les quais }
```

| Language | Welcome | Gallery | Gallery item |
| --- | --- | --- | --- |
| English | Visit the museum | Visit the waterfront | The harbor |
| French | Visiter le musée | Visiter les quais | Le port |

References work inside lists and mappings too. Use letters, digits, underscores, hyphens and dots in keys. Dots are literal. Write `{{heading}}` to display `{heading}`. Messages are plain text.

In a [`std/code` example](modules.md#show-code-examples), the top-level `code` string preserves both `{heading}` and `{{heading}}` exactly as written. Use references in its title and description to translate the explanation.

To translate the copy button, success message and manual copy instructions, add `ui.copyCode`, `ui.copied` and `ui.copyFallback` to the shared `locale.yaml` for each language. A key omitted in every language keeps its built-in English text.

Each reference checks the module, then the shared dictionary in the requested language. The same order applies in the default language if both miss. Child modules have their own scope. The site title and framework controls use only the shared file.

Remove French `harbor` from the sample and run `node dist/cli.js check examples/walks`. The check succeeds and reports where French will display “The harbor”. A missing term inside a French phrase replaces just that term. If a whole phrase falls back to English, its terms resolve in English too. Remove the English key as well and the command fails. Cycles also fail. Keep references within 64 levels and expanded fields within one million characters. Restore both keys before continuing.

## Publish a language subset

In [City walks](../examples/walks/zstro.yaml), the tree and translations stay shared. Add the following at the top level beside `localization`.

```yaml
variants:
  default: {}
  pocket:
    locales: [fr]
```

Try `npm run demo -- walks --variant pocket`. Open the French carousel at `/welcome/#gallery`. Pin 1 on the map returns to `/welcome/#gallery.harbor`. Publishing one language removes the entry redirect and language menu. Without the flag the same walk is available in English, French and Brazilian Portuguese.

Omit `locales` to publish every configured language. If present, the list must be nonempty, ordered and unique after normalization. For example, `pt-br` and `pt-BR` name the same language. A site without dictionaries can select only its `lang` (English when omitted).

The entry uses the configured default if included, otherwise the first published language. With `locales: [fr, pt-BR]` and English as the source default, a visitor whose language is unavailable lands on the French homepage. An untranslated French phrase can still fall back to English. Validation and submissions use the full source catalog. A language switch keeps the current build, the query and the section fragment.

## Publish localized pages

Publishing a second language adds a lowercase prefix to every page, including the default language. With Astro’s `base: '/guide/'`, the English and French galleries are at `/guide/en/welcome/` and `/guide/fr/welcome/`. Both use the same `#gallery.harbor` anchor. A regional tag such as `pt-BR` gives you `/guide/pt-br/` with `lang="pt-BR"`.

The entry page at `/guide/` links to each homepage. With JavaScript it keeps the query and fragment and chooses an exact browser language, then a matching base language, then the build’s default. Direct localized links always win. A single language keeps the original unprefixed paths. If old links must keep working after you add languages, configure redirects on your host or handle the old paths with [your own Astro routes](astro.md).

## Switch languages

With two or more languages, automatic pages keep the site title, section links and current language in a fixed header. The selector shows the active `shortLabel` (or `label` when omitted). Open it to see the full labels in declaration order. Escape closes the list and returns focus to the control.

Supply `ui.languageMenu` in the shared `locale.yaml` for the selector's accessible name. Supply `ui.close` there for the close button on any `std/modal` dialog. For example, use `"Choisir la langue"` and `"Fermer"` in French.

With explicit `pages`, automatic pages require `ui.close` and `ui.retry` only for sections they actually render. For example, an empty `notes[]` adds no dialog or retry button. Add the labels when you add the first lazy modal record.

From `/en/welcome/?view=grid#gallery.harbor`, choose **Français** to open `/fr/welcome/?view=grid#gallery.harbor`. The links work without JavaScript and lead to the same page in the chosen language. JavaScript carries over the query and matching section or item fragment. On small screens without scripts, the section links scroll horizontally within the bar.

For host-controlled routes, [supply the selector’s page URLs](astro.md#add-the-language-selector).

## Inspect missing translations

In this checkout, remove the French `harbor` entry from `examples/walks/locale.yaml` and run `npm run demo -- walks`. On `/fr/welcome/#gallery` the card displays **The harbor** in red. Hover over, focus or tap the warning symbol to see which translation is missing (`fr`), which language supplied it (`en`) and where it was used (`title` in `src/[gallery]/harbor.yaml`). Escape dismisses the explanation and keeps focus on the warning. Restore the translation and the warning disappears on reload.

The warning also shows the chain of keys for a missing term inside a phrase. For an image description or accessible label, look beside the image or control. A custom view gets a warning at the edge of the affected part.

For a static preview, run `node dist/cli.js build examples/walks --debug`. Installed projects can use `npx zstro build --debug` or `zstro({ debug: true })`. With `routes: false`, hosts can read `warnings` on the plan, module or item in development and debug builds. Each affected field maps to a list of messages.

Before publishing, rebuild without `--debug` or remove the integration’s `debug` option. For the sample, run `node dist/cli.js build examples/walks`. The normal build still reports missing translations and displays fallback text. It omits warning controls, diagnostic scripts, styles and source paths.

To find the same warning from a script or coding agent, see the [JSON diagnostic examples](cli.md#missing-translation).

## Retry a deferred section

For automatic pages with lazy modules, add `ui.retry` to your global dictionary. Use a short action such as `Retry` in English and `Réessayer` in French. The button appears when a section fails to load. Normal translation fallback rules apply. Sites that keep all sections inline need no new label. Sites without localization use `Retry`.
