# Tasks

For each implementation group, draft the user-facing example first. Follow `zmem-author-commits` for separate local commits of the failing tests, passing implementation and finalized docs. Verify the intended failure before implementing. Keep active plans and generated output out of Git.

## 1. Resolve loading settings and image hints

- [x] 1.1 Draft the default, site and single-field override examples in `wiki/modules.md`. Check that each shows the expected image hints and section behavior.
- [x] 1.2 Add failing compiler, JSON and rendered-view tests for defaults, shorthand, independent overrides, invalid keys, values and mappings, custom view inputs and hero, card and body hints. Verify the current compiler rejects the valid fixture.
- [x] 1.3 Resolve the two policies during compilation and apply native hints in standard views. Run the focused tests and check that image-only changes add no module script, resource requests or routes.
- [x] 1.4 Finalize the reference and custom view example. Run both JSON commands and build the fixture to compare the documented hints with the emitted attributes.

## 2. Build whole sections and their fallback links

- [x] 2.1 Draft a multilingual guide with eager and lazy siblings in `wiki/navigation.md`. Identify the expected base-prefixed resource and a direct encoded item address.
- [x] 2.2 Add failing packed-build and dev tests for a gallery and an article, ordered fallback targets, standalone navigation, localized media, debug metadata and host-controlled output. Verify the current initial document still contains the full deferred bodies.
- [x] 2.3 Render complete static module resources and stable wrappers with native fallback links. Verify development reloads, base paths, no duplicated IDs, no public child routes and no additional resources for eager or host-owned output.
- [x] 2.4 Finalize the fallback walkthrough. Disable JavaScript and follow the last item, a module action and the return link. Verify a later sibling remains accessible by keyboard.

## 3. Load on approach or direct navigation

- [x] 3.1 Draft scrolling, history, retry and localized control guidance. Verify it covers direct entry, no-script access and sites with no deferred modules.
- [x] 3.2 Add failing browser tests for direct item and section entry, simultaneous triggers, opposite scroll directions, slow earlier siblings, malformed or wrong-language responses, retry and Back or Forward. Confirm a deferred target currently stays unmounted.
- [x] 3.3 Load nearby sections, prioritize explicit targets and preserve position, focus and history. Run the browser cases at wide and narrow widths and verify request counts, query strings, header clearance, language switching and the short last section.
- [x] 3.4 Finalize navigation and localization guidance. Repeat the documented slow and failed request paths and verify localized recovery without forced jumps or repeated requests.

## 4. Preserve interactive views

- [x] 4.1 Draft a custom view example that handles late insertion in the wiki and packaged authoring guidance. Check how the page registers its behavior before the section arrives.
- [x] 4.2 Add failing browser tests for deferred modal focus, debug indicators, scoped styling and locally overridden controls in copies of both demos. Verify a one-time document scan misses the late content.
- [x] 4.3 Initialize built-in behavior once per subtree and adapt the two disposable demo copies to the documented pattern for late controls. Verify each click acts once, Escape restores focus, late warnings work in debug and production omits diagnostic data.
- [x] 4.4 Finalize the authoring example. Build from the packed package and follow it in a clean site without referencing framework source paths.

## 5. Integration checks

- [x] 5.1 Compare identical eager and lazy builds with a large gallery. Record initial HTML size, later bytes and requests through a full scroll. Verify a distant module is absent from the first transfer while inspection and build-time collection reads remain complete.
- [x] 5.2 Run `npm test`, `npm run test:integration` and `openspec validate add-incremental-static-loading --strict`. Check the unchanged default demos, mixed loading and ingestion settings when available, host-owned output and Git exclusions.
