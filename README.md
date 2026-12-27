# Zstro

Build a static Astro site from a list of modules and folders of content. Zstro supplies the pages, cards, links and dialogs. A site can replace just one view, or own its entire layout.

## Try the garden

Use Node.js 24 or newer. From this checkout, run `npm ci` and `npm run demo`. Open the printed address, follow **Plant guide** and select a crop. [The example](examples/gallery) also contains a watering note that opens in a dialog.

```sh
npm run build
node dist/cli.js check examples/gallery
node dist/cli.js build examples/gallery
```

The static site lands in `examples/gallery/dist/`. To use the CLI in another project, run `npm pack` here and install the resulting tarball with `npm install /path/to/zstro-0.1.0.tgz` there. Use `npx zstro check`, `npx zstro dev` or `npx zstro build` from the site root. An optional directory selects another site.

## Declare the site

Start with `zstro.yaml` and a `src/` directory. This example works with just YAML and images.

```yaml
version: 1
title: The kitchen garden
sources: [src]
modules:
  introduction: std/hero
  plants:
    template: std/gallery
    parent: introduction
  notes: std/modal
  contact: std/contact
```

A module with a missing or null parent is a section on the homepage. Declaration order controls the sequence of sections and child links. The introduction links to `/plants/`. A child of plants named care would appear at `/plants/care/`. Module names are independent of templates.

| Inside a source folder | Effect |
| --- | --- |
| `introduction/data.yaml` | Set fields such as `title`, `eyebrow`, `description` and `body`. Place images alongside. |
| `[plants]/data.yaml` | Title and description for the collection. |
| `[plants]/lettuce.yaml`, `[plants]/lettuce.jpg` | One item with a cover. The card links to `#plants.lettuce`. Put more photos in `[plants]/lettuce/`. |
| `notes_1/data.yaml`, `notes_2/data.yaml` | Explicit numbered items within notes, ordered numerically. |
| `mod_plants/body.astro` | Replace the item body. The standard index and cards stay in use. |
| `styling_global/*.css` | Site-wide rules. |
| `styling_plants/*.css` | Rules scoped to the plants section. Use `:scope` for the section itself. |
| `plants_mobile/` | Reserved placeholder. Its contents have no effect in this release. |

Use `std/hero`, `std/article` or `std/contact` for scrolling sections. Use `std/gallery` or `std/carousel` for collections. A collection renders an index of cards and the corresponding bodies. A `std/modal` card opens a dialog and falls back to a native disclosure without JavaScript. Contact fields include `email` and `phone`.

A local `index.astro`, `card.astro` or `body.astro` in `mod_<id>/` overrides the matching part. The index receives `items` and renders the cards through `<slot />`. Views receive `module`, `data`, `images` and, for items, `item`. Linked items also receive `href`. Use `template: local` to supply your own `card.astro`.

## Use inside Astro

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import { zstro } from 'zstro'

export default defineConfig({ integrations: [zstro()] })
```

For a host that already owns routing, use `zstro({ routes: false })`. Import `{ plan, templates }` from `virtual:zstro` in Astro frontmatter. Use `plan.roots` and each module’s `children` to compose the layout. Render `templates[id].card` with the props your view expects. For scripts outside Astro, `loadSite(root)` from `zstro/core` returns the same validated structure with filesystem paths.

## Verify

- `npm test` builds the package and runs the discovery and validation tests.
- `npm run test:integration` installs the packed package into temporary projects. It checks the standalone garden in local Chrome and builds an Astro site that owns its routes. Both examples use only files in this repository.

## Publish in more than one language

Start with [City walks](examples/walks). Keep a single module tree for all languages. In `zstro.yaml`, list the languages in display order and choose a default.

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

Put a shared `locale.yaml` beside `zstro.yaml`. Each language contains a flat mapping of keys to strings. An optional `src/[gallery]/locale.yaml` can override wording for every item in that collection. A regular module can use `src/welcome/locale.yaml`. For numbered records like `notes_1` and `notes_2`, put the dictionary in `notes/locale.yaml`. Use one dictionary per module across all sources.

Before enabling localization, rename any collection item called `locale.yaml` and its matching media. The name is reserved for the dictionary when localization is enabled. Existing sites can keep `lang` on its own. If both settings are present, `lang` must agree with the default.

```sh
npm run build
node dist/cli.js check examples/walks
```

### Reuse a phrase in two modules

In the shared `locale.yaml`, a phrase can refer to another key.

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

Use `title: "{heading}"` in both modules’ `data.yaml` files and `title: "{harbor}"` in `src/[gallery]/harbor.yaml`. Override just the venue in `src/[gallery]/locale.yaml`.

```yaml
en: { venue: the waterfront }
fr: { venue: les quais }
```

| Language | Welcome | Gallery | Gallery item |
| --- | --- | --- | --- |
| English | Visit the museum | Visit the waterfront | The harbor |
| French | Visiter le musée | Visiter les quais | Le port |

References work inside lists and mappings too. Use letters, digits, underscores, hyphens and dots in keys. Dots are literal. Write `{{heading}}` to display `{heading}`. Messages are plain text.

Each reference checks the module, then the shared dictionary in the requested language. The same order applies in the default language if both miss. Child modules have their own scope. The site title and framework controls use only the shared file.

Remove French `harbor` from the sample and run `node dist/cli.js check examples/walks`. The check succeeds and reports where French will display “The harbor”. A missing term inside a French phrase replaces just that term. If a whole phrase falls back to English, its terms resolve in English too. Remove the English key as well and the command fails. Cycles also fail. Restore both keys before continuing.
