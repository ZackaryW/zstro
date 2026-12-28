# Tasks

For each implementation group, draft the usage example first. Keep local red, green and documentation commits separate, use `zmem-author-commits` and exclude active OpenSpec files and unrelated work from staging.

## 1. Structured site checks

- [x] 1.1 Draft the `check --json` section in `GUIDE.md`. Parse its clean, fallback and invalid example objects and compare their fields and exit statuses with the design.
- [x] 1.2 Add failing CLI tests for the optional directory, clean output, fallback in a non-default language, cached phrases at distinct fields, global UI labels, missing keys and cycles. Run `npm test` and confirm the new JSON assertions fail on the current CLI.
- [x] 1.3 Add failure cases for malformed YAML, duplicate items, missing files and invalid declarations. Check that tests require an actionable error, earlier warnings, safe relative locations and no stack traces. Confirm the original text-mode tests still pass.
- [x] 1.4 Capture diagnostic codes and context during input reading, discovery and translation. Preserve existing text callbacks. Run the phrase, locale and core tests and check that nested failures retain their full chain.
- [x] 1.5 Add the JSON check path and CLI help, keeping usage errors separate from site validation. Verify with `npm test` that stdout parses once, warnings stay in the report, exit statuses match, and unsupported JSON requests cannot start dev or build.
- [x] 1.6 Finalize the guide examples against `node dist/cli.js check examples/walks --json` and a disposable copy with a missing French term. Verify the documented fallback procedure clears the warning.

## 2. Site inspection

- [x] 2.1 Draft a short inspection example in `GUIDE.md` and compare its paths, locale order, hierarchy and override names with the two public demos.
- [x] 2.2 Add tests for both demos, image-only items, numbered folders, unlocalized `locale.yaml`, a component that throws on execution and invalid sites. Confirm the tests fail because `inspect --json` is unavailable.
- [x] 2.3 Track source directories and actual file paths during discovery. Test that the garden's tomato retains its seasonal path and album order, and that existing site plan equality tests still pass without authoring metadata.
- [x] 2.4 Implement the inventory and CLI dispatch with the same diagnostics as JSON check. Run `npm test` and compare reports across working directories. Assert no site writes, component execution, absolute paths, content bodies or partial results on failure.
- [x] 2.5 Finalize the documented inspection output. Run `node dist/cli.js inspect examples/gallery --json` and `node dist/cli.js inspect examples/walks --json` and verify the examples match the real files.

## 3. Packaged authoring skill

- [x] 3.1 Draft the opt-in instructions and Clock Tower walkthrough. Verify it identifies the gallery, shared and local dictionaries, map data and overview counts in City walks.
- [x] 3.2 Use the existing packed-install test helper to check for `skills/zstro-author/SKILL.md` and its three local references in a clean consumer. Confirm the new test fails on the package that ships only compiled files.
- [x] 3.3 Write the skill and references for modules, localization and customization. Include them in the npm package. Verify the installed files and links, the CLI commands they document and the absence of automatic agent configuration changes.
- [x] 3.4 Link the skill briefly from the README and explain opt-in use in `GUIDE.md`. Check the instructions against the installed tarball from outside the framework checkout.

## 4. Integrated authoring rehearsal

- [x] 4.1 Follow the installed skill in a disposable City walks copy. Use inspection to find the files, add Clock Tower with local media, translations and map coordinates, update the itinerary counts, exercise a French fallback and fix it. Verify a clean JSON check and five ordered gallery records.
- [x] 4.2 Build the edited copy and verify the fifth card, detail link, map pin, localized counts and language switching in English, French and Brazilian Portuguese. Confirm production pages contain no authoring diagnostics and the original examples are unchanged.
- [x] 4.3 Run `npm test`, `npm run test:integration` and `git diff --check`. Confirm the existing text CLI, debug diagnostics and host-controlled routing still pass alongside the new authoring tests.
