# Design

## Context

`src/core/discover.ts` merges all sources and sorts items by numeric ID first, followed by named IDs. That array feeds localized plans, inspection and rendering. Today a name chosen for sort order also becomes part of a public fragment.

## Goals / Non-Goals

**Goals**

- Make moving a card a one-field edit. Preserve the item ID, album, action targets and language-independent sequence.
- Keep sites without ranks in exactly the same order.

**Non-Goals**

- Introduce a site-wide order list, date-based sorting, drag-and-drop tools or automatic renumbering of authored text.
- Change the declaration order of modules, the order of media within a record or the map's data model.

## Decisions

### 1. Keep the rank with the record

Use `order: 50` in a named YAML record or a numbered extension's `data.yaml`. A rank is a signed safe integer, including zero. Missing means unranked. Reject null, quoted numbers, fractions, out-of-range values and translation tokens before localization. Module-level data and nested fields called `order` keep their existing meaning. Image-only items stay unranked until a record is added.

Renaming files would break existing fragments. A separate ordered manifest would repeat IDs and make a simple addition depend on editing a second file.

### 2. Sort the merged collection once

In discovery use the existing item-to-file map to validate ranks and report the declaring file, module, item and field. Compare explicit ranks ascending, then put missing ranks last. Reuse the existing numeric-then-named ID comparison for ties and the unranked tail. Never use source traversal order or translated titles to break ties. Preserve duplicate ID rejection across all sources.

Keep the raw value in record data. In `src/core/authoring.ts`, add the optional numeric `order` only on ranked item entries. Consumers can read the effective sequence directly from `items`. An array position alone cannot tell an agent which gap to use.

### 3. Exercise the public itinerary

Give Harbor, Market, Observatory and Tram ranks 10, 20, 30 and 40. Keep their current display order. In a disposable site add `clock-tower.yaml` and its matching image with rank 50. Change only that rank to 15 and verify the second card, second body and stable `#gallery.clock-tower` in all languages. The move checks collection order, not the correctness of a separately authored itinerary.

Until `add-shared-collection-data` lands, the public walkthrough must still maintain the map list, visible ordinal text and translated totals explicitly. Do not claim those fields follow a sort.

## Risks / Trade-offs

- **Existing custom numeric metadata uses this key.** Reserve only item-level `order` and document migration of unrelated data to a nested field.
- **Equal ranks are easy to create.** Show the ID tie-break and use gaps of ten in examples.

## Migration Plan

Update the example, wiki and packaged skill together. Retain the existing filenames for all published stops. For rollback, restore the previous package and example guidance together. The four original items already sort in their original ID order.
