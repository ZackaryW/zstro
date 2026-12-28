# Proposal

## Why

Moving the potting guide in Kitchen garden left a note linking to a missing page even though `check` and `build` succeeded. Authors should be able to name a module or item in a YAML action and let Zstro compute its current address, just as custom views already can.

## What Changes

- Accept `href: { module: care }` for a section and `href: { module: plants, item: tomato }` for an indexed body in module and item data.
- Validate named targets before rendering. Report the source record and field when an ID is missing or the destination has no addressable body.
- Render a native link using the active language, deployment base and current module tree. Keep labels translatable and target IDs stable.
- Keep string URLs available for literal destinations. Only named actions follow the module tree.
- Convert the three internal YAML actions in Kitchen garden and document how to check a link after the tree changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-composition` defines the target shape and how module and item IDs identify destinations.
- `static-rendering` resolves named actions in standard bodies using the same rules as custom views.
- `site-authoring` reports invalid references in read-only checks and guides authors through moving a target.

## Impact

The change affects content validation, standard body rendering, the garden demo, the guide and the packaged authoring skill. A mapping at the top-level `href` of a record becomes a reserved action declaration. Custom views still control their markup and Astro hosts still own their routes. No new dependency, browser script, routing mode or JSON inventory field is needed.
