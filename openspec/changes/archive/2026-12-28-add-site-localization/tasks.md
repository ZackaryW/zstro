# Tasks

For each group, draft the README example first. Verify the focused tests fail for the intended reason, commit the tests, then implement and commit the passing behavior. Verify the example before the documentation commit. Use zmem checks and keep the active change out of every commit.

## 1. Declare locales and discover dictionaries

- [x] 1.1 Draft the two-language example and add loader tests for opt-in configuration, normalized tags, labels, invalid defaults and legacy `lang` behavior. Confirm the new declaration fails on the old loader.
- [x] 1.2 Extend site configuration and discovery to read the root dictionary and one optional module dictionary. Run unit tests for ordinary, bracketed, numbered and multi-source inputs, conflicting files, unsafe paths and the legacy `locale.yaml` item.
- [x] 1.3 Document file placement and the reserved filename migration. Check both the new sample and the unchanged single-language garden with the CLI.

## 2. Resolve phrases and report incomplete translations

- [x] 2.1 Draft the shared phrase and module override example. Add unit tests for recursive terms, escaped braces, nested data, isolation by module and locale, cycles and repeated keys. Confirm the tests expose unresolved references.
- [x] 2.2 Resolve text without mutating the structural plan. Test requested module, requested global, default module and default global precedence, including the language used for nested fallback phrases. Verify plain text stays escaped and item identities and media stay stable.
- [x] 2.3 Integrate diagnostics into check, development and build. Exercise a missing nested term, verify the fallback text and warning chain per affected field, and confirm a cycle or missing default value returns an error.
- [x] 2.4 Document lookup and warning behavior. Run the README sample with complete, incomplete and invalid dictionaries and compare output and exit codes.

## 3. Publish localized pages and support Astro hosts

- [x] 3.1 Draft the localized route and host examples. Add packed integration tests for two languages, a regional tag, nested child routes under a base path, and an explicitly single-language site. Confirm the expected localized pages are initially missing.
- [x] 3.2 Bind the plans and media, expose the default and locale-keyed plans, and watch both dictionary locations. Verify a host with automatic routing disabled can render localized cards on a custom URL without an injected header, redirects or extra files.
- [x] 3.3 Generate locale-prefixed routes and the entry page. Test browser preferences, the default, direct links, script-free entry, localized document metadata, navigation, shared assets and stable anchors.
- [x] 3.4 Verify the documented routes and host access from the installed tarball. Record URL migration guidance and check the original garden and host tests still pass.

## 4. Add the fixed language control

- [x] 4.1 Draft the selector example and browser tests. Confirm the missing fixed bar, language selection and translated accessible names are observable before implementation.
- [x] 4.2 Integrate one built-in bar with responsive navigation and localized controls. Check active state, language labels, Escape and focus return, touch, long labels and unobscured anchors on desktop and narrow screens.
- [x] 4.3 Verify real links switch to the equivalent page with scripts disabled. With scripting, test query and valid fragment preservation, Unicode anchors and repeated switches. Exercise host-provided alternate URLs and confirm a single language shows no selector.
- [x] 4.4 Document the component and required shared UI labels. Verify the example's language control, modal label and host opt-in in Chrome.

## 5. Show fallback warnings during authoring

- [x] 5.1 Draft the diagnostic example and add failing browser checks for automatic development highlighting and a static debug build. Include a fallback inside a shared phrase, an image description, a dialog label and a custom view.
- [x] 5.2 Preserve per-field diagnostics separately from values and add red highlighting plus a warning marker. Test hover, focus, tap, Escape, relative source information and interaction with links or dialogs. Check fixes to either dictionary clear stale markers on reload.
- [x] 5.3 Verify `zstro build --debug` and the integration debug option against the same fixture. Rebuild normally and check the output retains fallback wording and build warnings with no debug markers, popovers, diagnostic data, file paths or debug-only assets.
- [x] 5.4 Document developer and production behavior. Run the documented checks and verify the sample warning identifies the missing key, language pair and source field.

## 6. Verify the package as a whole

- [x] 6.1 Run `npm test` and `npm run test:integration` in a clean checkout. Inspect `npm pack` and confirm all examples and fixtures are self-contained, published files are expected and existing sites remain compatible.
- [x] 6.2 Run `openspec validate --all --strict` and check the Git index to confirm that active planning files remain untracked.
