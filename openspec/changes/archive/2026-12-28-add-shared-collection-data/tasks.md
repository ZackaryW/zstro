# Tasks

Start each implementation group with a draft example. Use `zmem-author-commits` for separate local commits of the failing tests, passing implementation and finalized docs. Confirm each failure is meaningful before implementing. Keep active OpenSpec files and generated output out of Git.

Use the ranked City walks example from `add-collection-ordering` as the starting point.

## 1. Expose the active collection to views

- [x] 1.1 Draft a minimal `itemsFor('gallery')` and `hrefFor` example in `wiki/modules.md`. Check that it uses the existing item fields and a known public destination.
- [x] 1.2 Add failing view and packed-site tests covering index, card and body views, empty and unknown modules, inherited names, cross-scope translations, resolved media and a complete sequence from multiple sources. Verify the current views lack the lookup.
- [x] 1.3 Supply a typed lookup through the automatic view props using the localized plan. Verify the focused tests pass, reading another module does not render it and `routes: false` hosts retain their own output.
- [x] 1.4 Finalize the view and customization references. Build the documented example from a package install and confirm French labels, media and links under a deployment base.

## 2. Derive the map from the gallery

- [x] 2.1 Draft the single-record edit in `wiki/authoring.md`. Inventory the four original map points and distinct labels. Verify the draft preserves the pier name and translated time without a second stop list.
- [x] 2.2 Add failing tests that add, reorder and remove a stop in a disposable gallery without editing the map. Check for the original disagreement between gallery, pins and list. Add missing and invalid coordinate cases with identifiable build failures.
- [x] 2.3 Migrate records and map view together. Move coordinates and optional labels to the gallery, reuse localized times, remove positional prefixes and replace the stop array with one ordered lookup for the line, numbered pins and list. Run the regression tests and verify the original labels, points, times and destinations in all three locales.
- [x] 2.4 Exercise the updated map from a clean static build without JavaScript. Verify five then four stops, both links per stop and the matching item fragments. Check that a missing point fails at build time with a stop ID while read-only inspection never executes map code.
- [x] 2.5 Finalize the wiki, demo references and packaged skill. Follow the Clock Tower walkthrough from a fresh package. Confirm that it covers editorial totals and route text and contains no remaining instruction to maintain a duplicate list.

## 3. Integration checks

- [x] 3.1 Run `npm test`, `npm run test:integration` and `openspec validate add-shared-collection-data --strict`. Confirm the updated authoring scenario preserves the existing portability scenario and the commit paths exclude active plans and build output.
