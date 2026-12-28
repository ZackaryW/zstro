# Modules and collections

Use `modules` from inspection to find the source files. A null `file` means no YAML record exists. An empty `sources` array is possible for a module with only a custom view. The same module can draw content from multiple declared sources.

## Compose explicit pages

Keep the site's existing routing model unless asked to change it. Use `pages` to choose sections independently on each page or reuse a record. Use [parent relationships](#link-sections-in-a-module-tree) when each module belongs in one place and can open a guide to its children. Remove `parent` and `entry` throughout before opting into `pages`.

The [Waterfront walks example](https://github.com/ZackaryWang/zstro/tree/main/examples/pages) uses these lists. Quote selectors with brackets in YAML flow lists.

```yaml
version: 1
sources: [src]
variants:
  default: {}
  short: {}
pages:
  home: [welcome, "stops[harbor]@default", "stops[market]@short", contact@default]
  tour: ["stops[]@default", "stops[harbor]@short", contact]
  guide: [stops]
modules:
  welcome: { template: std/hero, links: [stops] }
  stops: std/gallery
  contact: std/contact
```

Use a single trailing `@name` to include a selector only in that build. Shared entries have no suffix. Use the exact ID from `variants`. Zstro checks every build, so links from shared sources must resolve in each one.

- `home` is required and maps to `/`. By default it features `stops[harbor]@default` as one complete section at `/#stops.harbor`. Use the exact record ID from inspection.
- `stops[]@default` places one section per record on `/tour/` in collection order. An empty expansion contributes no sections.
- `stops` on `/guide/` renders the gallery once, with linked details. Keep the gallery and its individual sections on separate pages to avoid duplicate anchors.

Read `pages.tour.sections` in `npx zstro inspect --json`. Each stop points back to selector `stops[]@default` at index 0. Compare `npx zstro inspect --json --variant short`. Market is featured at home, and Harbor at index 1 is the only tour stop. Match the section's `item` to `modules.stops.items[].id`. In a selected record's view, derive control IDs from `placement.anchor` and read the full collection with `itemsFor('stops')`.

In a copy, add `src/[stops]/bridge.yaml` with `order: 20`, `title: Bridge` and alt text for a matching `bridge.svg`. Leave the page lists alone. Reinspect, run `npx zstro check --json` and build. Check Harbor, Bridge, Market in that order at `/tour/` and `/guide/#stops`. Open `/tour/#stops.bridge` and `/guide/#stops.bridge` and verify both images. The default homepage still features Harbor. Build short too and check that Bridge appears in the gallery and stays off the short tour.

In the default build, Harbor has three addresses. Follow `src/welcome/data.yaml` and qualify the action as `href: { page: tour, module: stops, item: harbor }` or use `hrefFor('stops', 'harbor', 'tour')` in a view. Confirm it opens `/tour/#stops.harbor`. If validation reports ambiguous targets, use the intended candidate page. Reserve `links` for unique whole sections such as `/guide/#stops`. For [host-controlled routes](https://github.com/ZackaryWang/zstro/blob/main/wiki/astro.md#render-a-tour-at-a-custom-url), check the host's resolver and build.

## Link sections in a module tree

Declare the module under `modules` in `zstro.yaml`. Match the ID to a folder under one of the site's `sources`. For example, with source `src` these declarations put a hero on the homepage and open a gallery at `/welcome/#places` before any language or base prefix.

```yaml
modules:
  welcome: { template: std/hero, entry: places, links: [food, places] }
  food: { template: std/article, parent: welcome }
  places: { template: std/gallery, parent: welcome }
```

Put the hero's text in `src/welcome/data.yaml` and collection-wide text in `src/[places]/data.yaml`. Roots share the homepage. Each parent opens one document of its children in declaration order. Set `entry` to a direct child to land there, or omit it for the top. Use `links` for an ordered list of shortcuts to any module. Check `navigation.section` and `navigation.open` separately in inspection. Replace old individual child URLs and verify the new links in the built HTML. Use a simple ID such as `places`. Suffixes like `_1` and `_mobile` have special meanings.

In the built site, disable JavaScript and check the primary link to `/welcome/#places`, the shortcut to `/welcome/#food` and the bare document at `/welcome/`. The bare document starts at the top. With JavaScript enabled, scroll between sections and check that the highlighted link and address follow you. Back should return to the previous page in one step. On a multilingual site, switch languages and check that the section stays selected.

## Link a content action

Use `npx zstro inspect --json` to choose the module and optional item IDs. Pair a translated `label` with `href: { module: care }` for a section or `href: { module: plants, item: tomato }` for an indexed body. Use literal IDs, quote numeric IDs and target a modal's section when linking to it. `check` validates the named targets. Test literal URL strings separately in the browser.

In a copy of Kitchen garden, inspect the actions in `src/notes_2/data.yaml` (Plants), `src/notes_3/data.yaml` (Care) and `src/care/data.yaml` (back to Notes). Set Care's parent to `introduction` and remove Plants' obsolete `entry: care` in `zstro.yaml`. Leave the three actions alone. Run `npx zstro check --json`, inspect again and verify Care moved from `/introduction/plants/#care` to `/introduction/#care`. Run `npx zstro build` with clean output. Follow the third note to Care, return to `/#notes`, then use **Compare crops** in the second note and open a plant profile to verify its link reaches the same guide.

## Add an item

- Match the existing convention. In a bracketed collection, pair `pier.yaml` and `pier.svg` by stem. For an album place additional images under `pier/`. The cover comes first, then album files in filename order.
- In a numbered collection use a sibling such as `tips_3/data.yaml` with its images alongside. The number identifies an item of `tips`. Only `tips` belongs in the module declarations.
- Keep IDs stable across translations. Check the ordered inventory before choosing a new ID. Optional signed safe integer `order` values sort first, lowest to highest. For ties and unranked items, numeric IDs sort first by number, then named IDs sort by identifier. Numbered folders normalize leading zeros. An eyebrow or date in a record does not control the sort.
- Avoid duplicate IDs across sources. Quote literal bracketed paths in shell commands. A record can include `title`, `description`, `body` and `alt`. Local views can consume extra fields.

## Submit one new item from JSON

Read `ingest.modules` in `zstro.yaml` for the permitted collection, source and fields. A missing policy disables submissions. Keep existing-item edits and nested fields such as City walks coordinates in the source files.

For a gallery that accepts `title` and `order` in English and French, save this as `payload.json` outside the content folders.

```json
{
  "module": "gallery",
  "id": "clock-tower",
  "data": { "order": 50 },
  "text": {
    "en": { "title": "Clock Tower" },
    "fr": { "title": "Tour de l’horloge" }
  }
}
```

Use the same literal text fields for every declared locale. Keep `data` empty or supply an integer `order`. Without localization, omit `text` and put strings directly in `data` alongside any rank.

Optional `images` are ordered, cover first. Check `ingest.assets` for permitted sources, formats and size. Each entry pairs `source` with exactly one value.

| `source` | Value |
| --- | --- |
| `embed` | `base64` containing the encoded image bytes |
| `github-release` | `assetId` as a positive number from the same repository |
| `url` | `url` as a direct HTTPS link on an allowed host |

Keep credentials out of the payload and temporary URLs out of Git and logs. Run `npx zstro ingest payload.json` from the site root. This writes source files. Compare the returned `files` list with the diff, inspect the new item, then check and build. An identical replay returns an empty list. A conflicting ID needs review.

## Worked example

In City walks, use `clock-tower` with `order: 50` for Clock Tower after Tram. Add the record and a matching image under `src/[gallery]/`. Model the fields on Tram. Set `map.x` and `map.y` to the supplied percentages from 0 through 100. Use `map.label` only if a pin needs a different name, like Pilot Pier for Harbor. Put the name and time in the shared dictionary, and the stop description, body and image text in the gallery dictionary for each language. Use `eyebrow` for the localized time without a number. The map reads the gallery records directly. Review the overview counts, distances and route text for each language. Review `wayHome` in `src/directions/locale.yaml` for references to the previous last stop. After building, open `/en/welcome/#gallery`, follow the map link to `/en/welcome/gallery/#map`, and select the fifth pin. Verify the return to `/en/welcome/#gallery.clock-tower` and repeat under `fr` and `pt-br`.

To move Clock Tower to second place, change `order` to 15, recheck the inspection sequence and keep its ID. Check the carousel, pin numbers, route line and list against the same sequence. Review the written directions after any reorder.
