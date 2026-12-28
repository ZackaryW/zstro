# Design

## Context

`src/astro/Module.astro` has the active site plan. Views receive their own data and `hrefFor`. The City walks map builds both its SVG pins and list from a second array in `src/map/data.yaml`. A new gallery record can therefore appear in the carousel without reaching either map control.

## Goals / Non-Goals

**Goals**

- Let a custom view consume a different module's final records, translations and media in one build-time call.
- Make the City walks carousel, pins, route line and list agree on which stops exist and in what order.

**Non-Goals**

- Configure joins in YAML, clone an item into a second module, render another view recursively or infer itinerary prose.
- Make Zstro validate map-specific geometry or give the browser an API for querying the site plan.

## Decisions

### 1. Read the active plan

Pass `itemsFor` alongside `hrefFor` in the existing view props on automatic pages. Bind the lookup to the current page's localized plan. Use a read-only collection type, keep record IDs and warning information, and preserve the resolved media URLs. Return the ordered array without copying, re-sorting or re-translating records. Document records as read-only to view authors. A declared module with no items returns an empty array. An unknown ID fails the build with that ID. Use own-key lookup.

```astro
---
const { itemsFor, hrefFor } = Astro.props
const stops = itemsFor('gallery')
---
{stops.map(stop => <a href={hrefFor('gallery', stop.id)}>{stop.data.title}</a>)}
```

A direct lookup gives a custom card, index or body the same results without exposing a new global registry. Reading raw YAML inside a view would bypass resolution, ordering and image processing. The lookup reads data only, so reciprocal references do not trigger rendering. Hosts using `routes: false` already have `plans[lang].modules[id].items` and keep ownership of their props and URLs.

### 2. Keep route geometry in the example

Move each stop's existing percentage coordinates to its gallery YAML under `map: { x: 16, y: 73 }` for Harbor and the equivalent pair for every other record. Use an optional `map.label` for the translated pier name when it differs from the title. Keep time in a single field shared by card and map. For example, Harbor's `eyebrow` can contain just `"{pier.time}"`. Remove hand-typed positional prefixes. Derive pin and list numbers from array position.

Validate both coordinates as finite numbers from 0 through 100 in the map view and report the stop ID on error. Use the same ordered array to draw the line, markers and list. Keep the map heading, description and diagram text in its own module. Resolve links with `hrefFor('gallery', id)`. Review counts, totals, direction text and diagram copy when the itinerary changes.

### 3. Keep checks honest

The read-only CLI cannot evaluate arbitrary view code. Unknown lookups and invalid map geometry therefore fail at build time. The inventory still identifies each record once. If incremental loading is enabled later, it limits visible cards only. A view reading the collection must see the full set.

## Risks / Trade-offs

- **A stop can be named differently on the map.** Assert that the first French card remains “Le port” and the map uses its separate localized pier label.
- **An existing authoring requirement explicitly requires two lists.** Revise that scenario in this change and preserve the package portability scenario.

## Migration Plan

Land after `add-collection-ordering`. Compare the four-stop localized outputs before removing the old list. Migrate the custom map and its input records together, then update the Clock Tower walkthrough. To revert, restore the example records, list, view and instructions as one unit.
