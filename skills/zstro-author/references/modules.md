# Modules and collections

Use `roots` and `modules` from inspection to choose the owning module. A null `file` means no YAML record exists. An empty `sources` array is possible for a module with only a custom view. The same module can draw content from multiple declared sources.

## Link sections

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

## Worked example

In City walks, use `clock-tower` with `order: 50` for Clock Tower after Tram. Add the record and a matching image under `src/[gallery]/`. Model the fields on Tram. Set `map.x` and `map.y` to the supplied percentages from 0 through 100. Use `map.label` only if a pin needs a different name, like Pilot Pier for Harbor. Put the name and time in the shared dictionary, and the stop description, body and image text in the gallery dictionary for each language. Use `eyebrow` for the localized time without a number. The map reads the gallery records directly. Review the overview counts, distances and route text for each language. Review `wayHome` in `src/directions/locale.yaml` for references to the previous last stop. After building, open `/en/welcome/#gallery`, follow the map link to `/en/welcome/gallery/#map`, and select the fifth pin. Verify the return to `/en/welcome/#gallery.clock-tower` and repeat under `fr` and `pt-br`.

To move Clock Tower to second place, change `order` to 15, recheck the inspection sequence and keep its ID. Check the carousel, pin numbers, route line and list against the same sequence. Review the written directions after any reorder.
