# Author with a coding agent

[Wiki index](README.md) · [Inspect a site](cli.md#inspect-a-site-before-editing) · [Check an edit](cli.md#check-a-site-as-json)

The npm package includes [zstro-author](../skills/zstro-author/SKILL.md). To opt in, point your agent at `node_modules/zstro/skills/zstro-author/SKILL.md` or copy that entire skill folder to a location your agent supports. The references travel with it. Installing Zstro leaves agent settings alone.

## Start with an existing site

1. From the [installed site](getting-started.md#start-your-own-site), ask the agent to run `npx zstro inspect --json`. Use the module and item IDs to find the files to edit.
2. Change the source records, images and translations. For an internal action, [link by ID](navigation.md#link-to-a-section-or-an-item) so the target can move.
3. Run `npx zstro check --json`. Fix any errors and review warnings, then run `npx zstro build` and test the affected links.

For [deferred sections](modules.md#choose-when-to-load-images-and-sections) and [JSON submissions](publishing.md), read the site’s `loading` and `ingest` settings in `zstro.yaml`. Inspection shows the complete collection even when sections load later. [GitHub automation](gitops.md) is optional.

## Add Clock Tower to City walks

Try this in a copy of [City walks](../examples/walks) with Zstro installed. Provide a local picture and the new stop's coordinates, distance, and time. Give the agent this request.

> Use zstro-author to add Clock Tower as the fifth stop in all three languages. Update the route and verify the map and language switcher.

The agent should make and verify the following changes.

1. Run `npx zstro inspect --json`. Follow `modules.gallery` to the collection, its [dictionary](localization.md#reuse-a-phrase-in-two-modules), and its child map.
2. Add `clock-tower.yaml` and a matching image in `src/[gallery]/`. Use `order: 50` to follow Tram at 40. Set `map: { x: 58, y: 64 }` using the supplied percentage coordinates. Set `eyebrow: "{clock.time}"` and include the image description.
3. Use `title: "{clock}"` and put `clock` and `clock.time` in `locale.yaml` for all three languages. Add gallery copy in `src/[gallery]/locale.yaml`. Update the three `overview` strings with the new counts and totals.
4. The [map view](../examples/walks/src/mod_map/card.astro) reads the gallery. It uses the title unless `map.label` gives a separate name, as Pilot Pier does for Harbor. Review the arrival and departure instructions in the map, welcome, overview and directions dictionaries. In particular, `wayHome` in `src/directions/locale.yaml` describes the return from the last stop.
5. Run `npx zstro check --json`, resolve any missing translations, then run `npx zstro build`. Open `/en/welcome/gallery/#map` in the built site, select the fifth pin and switch languages. Verify that the title changes, the URL keeps `#gallery.clock-tower`, and the itinerary shows five stops in every language.

To move Clock Tower to second place, set `order: 15` and inspect again. The link stays the same. Confirm both pin and list entry move to position two. Review totals, the diagram description and directions for the new route.
