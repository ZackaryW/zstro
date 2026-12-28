# Proposal

## Why

City walks lists a stop once in the gallery and again in the route map. A fifth gallery item can pass validation while the map still has four pins. A view needs a direct way to read the same ordered records in the visitor's language.

## What Changes

- Give automatic custom views a build-time `itemsFor(moduleId)` lookup alongside `hrefFor`. It returns the target module's complete, localized collection in site order.
- Let the City walks map read the gallery and keep coordinates, time and any distinct map label on each stop. Remove the duplicate stop list.
- Preserve the difference between the gallery title “The harbor” and map label “Pilot Pier”. Keep map copy, translated totals and directions editable.
- Replace the authoring requirement to maintain a second list. Update the wiki, packaged skill and multilingual walkthrough.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `static-rendering` gives custom views access to another module's localized items.
- `site-authoring` teaches agents to update one record and verify its derived appearances.

## Impact

Apply after `add-collection-ordering` for the worked example. The lookup consumes the existing plan. It introduces no query language, additional data store or map template. The City walks migration affects the example's records, custom view and tests. No other site must adopt the example's metadata.
