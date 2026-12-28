# Proposal

## Why

City walks currently calls its fifth stop `waterfront-clock` so it sorts after `tram`. An author should be able to call it `clock-tower` and move the stop without renaming files, changing links or editing each language.

## What Changes

- Accept an optional numeric `order` on an individual collection record. Lower numbers come first, followed by records without a value. Keep the existing ID order for ties and unranked records.
- Preserve IDs, filenames, fragments, media associations and module order. Use the same sequence for inspection, cards, item bodies and localized views.
- Show explicit order values in inspection and locate invalid values in the source record.
- Update the four City walks records, wiki and packaged skill. Demonstrate moving Clock Tower from fifth to second by changing one value.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-composition` defines record ordering across sources and languages.
- `site-authoring` exposes ordering to authors and agents and locates invalid fields.

## Impact

Collection discovery, JSON inspection, City walks and its authoring examples change. Existing numeric `order` fields in item records become meaningful. Invalid values in that reserved field will require correction. There is no new runtime or dependency. The later shared collection change will consume this order directly.
