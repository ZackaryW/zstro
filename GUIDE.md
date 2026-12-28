# Zstro guide

[Run a demo](README.md#try-it) · [Build a site](#build-a-static-site) · [Organize content](#declare-the-site) · [Use Astro](#use-inside-astro) · [Translate a site](#publish-in-more-than-one-language) · [Debug translations](#inspect-missing-translations)

## Build a static site

From the repository root, use Node.js 24 or newer and run `npm ci` once. Build the package, check the garden’s configuration, then generate its pages.

```sh
npm run build
node dist/cli.js check examples/gallery
node dist/cli.js build examples/gallery
```

The static site lands in `examples/gallery/dist/`. Replace `examples/gallery` with `examples/walks` to build the multilingual example.

### Start your own site

1. Copy `zstro.yaml`, `src/`, and `season/` from [Kitchen garden](examples/gallery) into an empty directory. Change the homepage title in `src/introduction/data.yaml`.
2. Run `npm pack` in the Zstro checkout. In your new site directory, install the resulting package with `npm install /path/to/zstro-0.1.0.tgz`, using the path to the tarball you just built.
3. Run `npx zstro dev` in your site directory. Open the URL in the terminal and check your new title.

| Command | What it does |
| --- | --- |
| `npx zstro check` | Validate the site and its translations. |
| `npx zstro dev` | Start a local preview. Add `--port 4322` to choose a port. |
| `npx zstro build` | Write the static site to `dist/`. |

Each command accepts an optional site directory, for example `npx zstro check ./my-site`.

## Check a site as JSON

Run `npx zstro check --json` from the site root, or pass a directory before `--json`. In this checkout, use `node dist/cli.js check examples/walks --json` after `npm run build`.

Read the single JSON object on stdout even when the command fails. Check `valid` and diagnostic `code` values. Message wording can change. Files are relative to the site root.

A complete site exits 0.

```json
{"schemaVersion":1,"valid":true,"warnings":[],"errors":[]}
```

In a copy of City walks, remove the French `harbor` entry from `locale.yaml`. English supplies the missing title, so the check still exits 0.

```json
{
  "schemaVersion": 1,
  "valid": true,
  "warnings": [{
    "code": "missing_translation",
    "message": "Missing fr translation for harbor. Showing en. Field gallery / harbor / title in src/[gallery]/harbor.yaml.",
    "locale": "fr", "fallback": "en", "key": "harbor", "chain": ["harbor"],
    "module": "gallery", "item": "harbor",
    "file": "src/[gallery]/harbor.yaml", "field": "title"
  }],
  "errors": []
}
```

The file points to the use of the key. Restore `harbor: Le port` under `fr` in the shared dictionary and run the check again to clear the warning.

For a failure example, change only the French value to `harbor: "{harbor}"`. This creates a cycle. The command exits 1.

```json
{
  "schemaVersion": 1,
  "valid": false,
  "warnings": [],
  "errors": [{
    "code": "translation_cycle",
    "message": "fr gallery / harbor / title in src/[gallery]/harbor.yaml: translation cycle harbor -> harbor",
    "locale": "fr", "key": "harbor", "chain": ["harbor", "harbor"],
    "module": "gallery", "item": "harbor",
    "file": "src/[gallery]/harbor.yaml", "field": "title"
  }]
}
```

Fix the first error and rerun the check. Earlier warnings stay in the report. Other error codes include `unresolved_translation`, `invalid_yaml`, `duplicate_item`, and `invalid_site`.

## Inspect a site before editing

Run `npx zstro inspect --json` in an installed project. In this checkout, run `node dist/cli.js inspect examples/walks --json`. Inspection validates the site without rendering it. An invalid site returns the same diagnostics as a JSON check and no partial inventory.

On success, look at `roots` for homepage order and `modules` for editable files. City walks lists `en`, `fr`, and `pt-BR` in `languages`, with `en` as `defaultLanguage`. The shared dictionary is `locale.yaml`. This excerpt from `modules.gallery` shows the first item.

```json
{
  "template": "std/carousel",
  "parent": "welcome",
  "children": ["map"],
  "navigation": { "section": "/welcome/#gallery", "open": "/welcome/gallery/#map", "entry": "map", "links": [] },
  "sources": ["src/[gallery]"],
  "file": "src/[gallery]/data.yaml",
  "translations": "src/[gallery]/locale.yaml",
  "overrides": { "index": "src/mod_gallery/index.astro" },
  "items": [
    { "id": "harbor", "file": "src/[gallery]/harbor.yaml", "images": ["src/[gallery]/harbor.svg"] }
  ]
}
```

Try `node dist/cli.js inspect examples/gallery --json` to see how multiple sources work. The plant guide draws from `src/[plants]` and `season/[plants]`. The tomato record lives in `season/[plants]/tomato.yaml`. Follow each item's `file` and ordered `images` paths. An image-only item has a null `file`. A null `translations` means that scope has no dictionary.

## Author with a coding agent

The npm package includes [zstro-author](skills/zstro-author/SKILL.md). To opt in, point your agent at `node_modules/zstro/skills/zstro-author/SKILL.md` or copy that entire skill folder to a location your agent supports. The references travel with it. Installing Zstro leaves agent settings alone.

### Add Clock Tower to City walks

Try this in a copy of [City walks](examples/walks) with Zstro installed. Provide a local picture and the new stop's coordinates, distance, and time. Give the agent this request.

> Use zstro-author to add Clock Tower as the fifth stop in all three languages. Update the route and verify the map and language switcher.

1. Run `npx zstro inspect --json`. Follow `modules.gallery` to the collection, its dictionary, and its child map.
2. Add `waterfront-clock.yaml` and a matching image in `src/[gallery]/`. This ID sorts after `tram`. Follow the existing stop fields, including the numbered eyebrow and image description.
3. Put the shared name and time in `locale.yaml`. Add gallery copy in `src/[gallery]/locale.yaml`. Update the three `overview` strings with the new counts and totals.
4. Add the stop to `src/map/data.yaml` using the same ID. Review the arrival and departure instructions in the map, welcome, overview and directions dictionaries. In particular, `wayHome` in `src/directions/locale.yaml` describes the return from the last stop.
5. Run `npx zstro check --json`, resolve any missing translations, then run `npx zstro build`. Open `/en/welcome/gallery/#map` in the built site, select the fifth pin and switch languages. Verify that the title changes, the URL keeps `#gallery.waterfront-clock`, and the itinerary shows five stops in every language.

## Explore the demos

Run `npm run demo` for the garden or `npm run demo -- walks` for City walks. Pass options after the name, as in `npm run demo -- walks --port 4322`.

**Kitchen garden** · Follow the arrow under **Grow a little green.** to `/introduction/#plants`, filter six crops by light and choose **Cherry tomato**. Compare the flower and fruit in its album, then open the care guide at `/introduction/plants/#care`. Back on the homepage, open any of the three questions at the potting bench.

- The [site declaration](examples/gallery/zstro.yaml) combines two sources. The [seasonal crops](examples/gallery/season) join the [main collection](examples/gallery/src/%5Bplants%5D). Try changing `sources` to `[src]` in a copy. The guide drops from six crops to four. The filters and counts come from the remaining items.
- [Plant views](examples/gallery/src/mod_plants) customize the index, card and body independently. [Scoped styles](examples/gallery/src/styling_plants) belong to the guide. Remove those two folders in a copy to try the standard gallery with the same records.

**City walks** · Follow the arrow under **Visit the museum** to `/en/welcome/#gallery`. Scroll up for the meeting point or down through four stops in the fictional town of Bellavista. Select **The harbor**, switch to French and check that `#gallery.harbor` stays in the address. Follow the route map to another stop and open the travel tips on the homepage.

- [Shared translations](examples/walks/locale.yaml) and the [gallery dictionary](examples/walks/src/%5Bgallery%5D/locale.yaml) reuse a sentence with different destinations.
- The [map view](examples/walks/src/mod_map) draws a route through the coordinates in [map data](examples/walks/src/map/data.yaml). Open `/pt-br/welcome/gallery/#map` and select a pin to visit its stop. Try editing `market.time` under `pt-BR` in the shared dictionary. The map and carousel both use that value.

## Declare the site

The garden declares its page structure in `zstro.yaml`. Zstro discovers content in both listed folders. The same declaration works with just YAML and images.

```yaml
version: 1
title: The kitchen garden
lang: en
sources: [src, season]
modules:
  introduction: { template: std/hero, entry: plants }
  plants: { template: std/gallery, parent: introduction, entry: care }
  care: { template: std/article, parent: plants }
  notes: std/modal
  contact: std/contact
```

A module with a missing or null parent is a section on the homepage. Declaration order controls section order. Introduction opens `/introduction/` with Plants as its only section. Plants opens `/introduction/plants/` with Care as its only section. Module names are independent of templates.

| Inside a source folder | Effect |
| --- | --- |
| `introduction/data.yaml` | Set fields such as `title`, `eyebrow`, `description` and `body`. Place images alongside. |
| `[plants]/data.yaml` | Title and description for the collection. |
| `[plants]/lettuce.yaml`, `[plants]/lettuce.svg` | One item with a cover. The card links to `#plants.lettuce`. |
| `[plants]/tomato/` inside `season` | Add an album to the tomato record. The matching cover comes first, followed by the images in filename order. |
| `notes_1/data.yaml`, `notes_2/data.yaml` | Explicit numbered items within notes, ordered numerically. |
| `mod_plants/index.astro`, `card.astro`, `body.astro` | The index filters crops by sunlight, the card previews each crop and the body shows planting advice. Remove one file to restore its standard view. |
| `styling_global/*.css` | Site-wide rules. |
| `styling_plants/*.css` | Rules scoped to the plants section. Use `:scope` for the section itself. |
| `plants_mobile/` | Reserved placeholder. Its contents have no effect in this release. |

### Open a guide in the middle

Each parent opens one scrolling document. Its direct children appear in declaration order. Try this `zstro.yaml` with an empty `src/` directory.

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
  map: { template: std/article, parent: stops }
  contact: { template: std/contact, links: [stops] }
```

| Document | Sections in order | Where a section opens its children |
| --- | --- | --- |
| `/` | welcome, guide, contact | Guide opens `/guide/#stops` |
| `/guide/` | overview, stops, tips | Stops opens `/guide/stops/` |
| `/guide/stops/` | map | Map has no children |

Set `entry` to one direct child. Leave it out to start at the top. The `links` list can point to any module by ID, even in another branch. For example, the link from Contact to Stops lands on `/guide/#stops`. Only the primary action on Stops opens the map document. Unknown targets, repeated links and an entry outside the direct children fail validation.

Inspect the site with `npx zstro inspect --json`. The `modules.guide.navigation` object describes its location and destinations before the deployment base and locale prefixes.

```json
{
  "section": "/#guide",
  "open": "/guide/#stops",
  "entry": "stops",
  "links": ["overview", "stops", "tips"]
}
```

Leaves have `open: null`. Modules without an entry or explicit links report `entry: null` and `links: []`.

### Link to a section or an item

Use `npx zstro inspect --json` to find the module ID and its `items[].id` values. In a module or item YAML file, pair the action label with a destination. For example, a garden note can link to the potting guide.

```yaml
label: Read the potting guide
href: { module: care }
```

To open a particular plant profile, add its item ID.

```yaml
label: View tomato
href: { module: plants, item: tomato }
```

Keep the IDs literal across languages. Quote numbered IDs such as `"2"`. You can link to a modal section like `notes`. Individual dialogs have no body anchor.

Run `npx zstro check --json` after editing. If you remove the tomato record and its images, the second example reports `invalid_site` at `href.item` in the file containing the action. Restore the item or update the ID, then run the check again.

Use a string for a literal URL such as `https://example.org/`. `check` validates named destinations only. Verify literal URLs separately in the built site. Zstro reserves the mapping form of a record’s top-level `href` for actions. Keep unrelated fields under a separate key such as `metadata`.

On automatic pages, Zstro includes the deployment base and current language. For a gallery under Welcome, `href: { module: gallery, item: "港 2" }` on a French page under `/tour/` becomes `/tour/fr/welcome/#gallery.%E6%B8%AF~2`. Supply the original ID and let Zstro encode it. The action is an ordinary link that works without JavaScript.

### Move the potting guide

Try this in a copy of Kitchen garden. In `src/notes_2/data.yaml`, **Compare crops** targets `plants`. In `src/notes_3/data.yaml`, **Read the potting guide** targets `care`. The action in `src/care/data.yaml` returns to `notes`.

1. In `zstro.yaml`, change `parent: plants` to `parent: introduction` under `care` and remove `entry: care` from `plants`. Care and Plants now share a parent. Leave all three actions unchanged.
2. Run `npx zstro check --json` and `npx zstro inspect --json` from the copy. Look for `modules.care.navigation.section` to change from `/introduction/plants/#care` to `/introduction/#care`.
3. Run `npx zstro build` with a clean output directory. Open **Which pot should I use?** on the homepage and follow **Read the potting guide**. Choose **More questions at the bench** to return to `/#notes`. In the second note, follow **Compare crops**, open **Cherry tomato** and use its profile link to reach the same guide.

### Scroll between sections

In City walks, compare three ways to open the itinerary.

- Open `/en/welcome/` directly to start at the top.
- Use the welcome module’s primary link to land at `/en/welcome/#gallery`.
- Follow `/en/welcome/#directions` to jump to the final section.

All three links work with JavaScript disabled. From the gallery, scroll up to **Before you set off** or down to **Back to the museum**.

With JavaScript enabled, the navigation marks the current section and updates the address as you scroll. Switch to French at **Back to the museum** and you’ll land at `/fr/welcome/#directions`. Scrolling adds no extra steps to Back. A direct item link such as `/en/welcome/#gallery.harbor` keeps its fragment while that item is visible.

### Update links after the routing change

Each parent now opens its own document. Children appear as sections, including an only child. Replace old links in content and custom views before publishing. Clean the output directory so old pages do not linger.

| Previous destination | Current destination |
| --- | --- |
| `/plants/` | `/introduction/#plants` |
| `/plants/care/` | `/introduction/plants/#care` |
| `/en/gallery/#gallery.harbor` | `/en/welcome/#gallery.harbor` |
| `/en/gallery/map/` | `/en/welcome/gallery/#map` |

An explicit link to a parent goes to its section. Its primary action opens its children. Use the back link to return to the parent section. These are ordinary links that work with JavaScript disabled.

### Customize a template

Use `std/hero`, `std/article` or `std/contact` for scrolling sections. Use `std/gallery` or `std/carousel` for collections. A collection renders an index of cards and the corresponding bodies. A `std/modal` card opens a dialog and falls back to a native disclosure without JavaScript. Contact fields include `email` and `phone`.

To change just the plant cards, edit [`mod_plants/card.astro`](examples/gallery/src/mod_plants/card.astro). Remove that file to use the built-in card while keeping the custom filter and planting advice.

A local `index.astro`, `card.astro` or `body.astro` in `mod_<id>/` overrides the matching part. The index receives `items` and renders the cards through `<slot />`. Views receive `module`, `data`, `images` and, for items, `item`. Linked items also receive `href`. Use `template: local` to supply your own `card.astro`.

Automatic pages also pass `hrefFor` to custom views. Use the module ID to find a section. Add an item ID to find a non-modal body. The result includes the deployment base and current language. Unknown destinations fail the build.

```astro
---
const { hrefFor } = Astro.props
---
<a href={hrefFor('gallery', 'harbor')}>The harbor</a>
```

## Use inside Astro

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import { zstro } from 'zstro'

export default defineConfig({ integrations: [zstro()] })
```

For a host that already owns routing, use `zstro({ routes: false })`. Import `{ plan, templates }` from `virtual:zstro` in Astro frontmatter. Use `plan.roots` and each module’s `children` to compose the layout. Render `templates[id].card` with the props your view expects. For scripts outside Astro, `loadSite(root)` from `zstro/core` returns the same validated structure with filesystem paths.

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

Put a shared `locale.yaml` beside `zstro.yaml`. Each language contains a flat mapping of keys to strings. An optional `src/[gallery]/locale.yaml` can override wording for every item in that collection. A regular module can use `src/welcome/locale.yaml`. For numbered records like `notes_1` and `notes_2`, put the dictionary in `notes/locale.yaml`. Use one dictionary per module across all sources.

Before enabling localization, rename any collection item called `locale.yaml` and its matching media. The name is reserved for the dictionary when localization is enabled. Existing sites can keep `lang` on its own. If both settings are present, `lang` must agree with the default.

```sh
npm run build
node dist/cli.js check examples/walks
```

### Reuse a phrase in two modules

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

Use `title: "{heading}"` in both modules’ `data.yaml` files and `title: "{harbor}"` in `src/[gallery]/harbor.yaml`. The gallery overrides the venue in `src/[gallery]/locale.yaml`. These are the relevant entries.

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

Remove French `harbor` from the sample and run `node dist/cli.js check examples/walks`. The check succeeds and reports where French will display “The harbor”. A missing term inside a French phrase replaces just that term. If a whole phrase falls back to English, its terms resolve in English too. Remove the English key as well and the command fails. Cycles also fail. Keep references within 64 levels and expanded fields within one million characters. Restore both keys before continuing.

### Publish localized pages

Publishing a second language adds a lowercase prefix to every page, including the default language. With Astro’s `base: '/guide/'`, the English and French galleries are at `/guide/en/welcome/` and `/guide/fr/welcome/`. Both use the same `#gallery.harbor` anchor. A regional tag such as `pt-BR` gives you `/guide/pt-br/` with `lang="pt-BR"`.

The entry page at `/guide/` links to each homepage. With JavaScript it keeps the query and fragment and chooses an exact browser language, then a matching base language, then the configured default. Direct localized links always win. A single language keeps the original unprefixed paths. When adding languages, redirect old child URLs to their prefixed equivalents or keep those URLs with your own Astro routes.

### Resolve an action in a host page

With `zstro({ routes: false })`, pass `hrefFor` to a standard card or body that renders a named action. Suppose `welcome` uses `std/hero` with the potting guide action above, and your Astro site publishes `care` at `/handbook/pots/`. In `src/pages/index.astro`, give the card that destination.

```astro
---
import { plan, templates } from 'virtual:zstro'
const welcome = plan.modules.welcome
const Card = templates.welcome.card
function hrefFor(moduleId: string) {
  if (moduleId === 'care') return '/handbook/pots/'
  throw new Error('Unknown destination ' + moduleId)
}
---
<Card module={welcome} data={welcome.data} images={welcome.images} hrefFor={hrefFor} />
```

The host supplies the page at `/handbook/pots/`. When an action names an item, `hrefFor` receives its ID as the second argument. Omitting the resolver for a named action in a standard body fails the build. Literal links work without a resolver.

### Choose a language in a host page

With `zstro({ routes: false })`, Zstro supplies the plans and views. Your host owns the URLs, layout and language selection. For example, render the French welcome card at `/visite/` by saving this page as `src/pages/visite.astro`.

```astro
---
import { plans, templates } from 'virtual:zstro'
const site = plans.fr
const welcome = site.modules.welcome
const Card = templates.welcome.card
---
<html lang={site.lang}>
  <head><title>{site.title}</title></head>
  <body><Card module={welcome} data={welcome.data} images={welcome.images} /></body>
</html>
```

The existing `plan` export still selects the default language. Use canonical tags such as `plans['pt-BR']` to access other languages. Each plan uses the same templates and image URLs. Outside Astro, import `loadSitePlans` from `zstro/core` and call `const { plan, plans } = loadSitePlans(root)` to get the same languages with local media paths.

### Switch languages

With two or more languages, automatic pages keep the site title, section links and current language in a fixed header. The selector shows the active `shortLabel` (or `label` when omitted). Open it to see the full labels in declaration order. Escape closes the list and returns focus to the control.

Supply `ui.languageMenu` in the shared `locale.yaml` for the selector's accessible name. Supply `ui.close` there for the close button on any `std/modal` dialog. For example, use `"Choisir la langue"` and `"Fermer"` in French.

From `/en/welcome/?view=grid#gallery.harbor`, choose **Français** to open `/fr/welcome/?view=grid#gallery.harbor`. The links work without JavaScript and lead to the same page in the chosen language. JavaScript carries over the query and matching section or item fragment. On small screens without scripts, the section links scroll horizontally within the bar.

With `routes: false`, you can omit `ui.languageMenu` if the host supplies its own navigation. To use the built-in selector, include that key and place the component wherever you want it. Pass the active plan and your own page URLs keyed by language tag. This French page offers an English version at `/walks/` without adding a site header.

```astro
---
import { plans } from 'virtual:zstro'
import LanguageSelector from 'zstro/LanguageSelector.astro'

const urls = { en: '/walks/', fr: '/balades/' }
---
<LanguageSelector plan={plans.fr} urls={urls} />
```

### Inspect missing translations

In this checkout, remove the French `harbor` entry from `examples/walks/locale.yaml` and run `npm run demo -- walks`. On `/fr/welcome/#gallery` the card displays **The harbor** in red. Hover over, focus or tap the warning symbol to see which translation is missing (`fr`), which language supplied it (`en`) and where it was used (`title` in `src/[gallery]/harbor.yaml`). Escape dismisses the explanation and keeps focus on the warning. Restore the translation and the warning disappears on reload.

The warning also shows the chain of keys for a missing term inside a phrase. For an image description or accessible label, look beside the image or control. A custom view gets a warning at the edge of the affected part.

For a static preview, run `node dist/cli.js build examples/walks --debug`. Installed projects can use `npx zstro build --debug` or `zstro({ debug: true })`. With `routes: false`, hosts can read `warnings` on the plan, module or item in development and debug builds. Each affected field maps to a list of messages.

Before publishing, rebuild without `--debug` or remove the integration’s `debug` option. For the sample, run `node dist/cli.js build examples/walks`. The normal build still reports missing translations and displays fallback text. It omits warning controls, diagnostic scripts, styles and source paths.

## Verify

- `npm test` builds the package and checks discovery, validation, translation and route helpers.
- `npm run test:integration` installs the tarball into temporary projects and runs local Chrome. It covers the garden, localized pages, language switching, debug warnings and host-controlled routes. The fixtures are self-contained.
