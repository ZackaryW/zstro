# Tasks

For each implementation group, draft the user example first. Run the new tests and confirm the intended failure before changing behavior. Use `zmem-author-commits` for separate local commits of failing tests, passing implementation and finalized documentation. Keep active OpenSpec files and generated output out of Git.

## 1. Validate action targets

- [x] 1.1 Draft the two action examples in `GUIDE.md`. Check the IDs for Care, Plants and tomato against `node dist/cli.js inspect examples/gallery --json` after `npm run build`.
- [x] 1.2 Add unit and JSON tests covering later sources, a parent with an entry, modal sections versus dialogs, malformed declarations, missing targets and nested application data. Run `npm test` and confirm invalid mappings currently pass unchecked.
- [x] 1.3 Validate records after discovery and share target checks with the custom view resolver. Run `npm test` and compare invalid `check --json` and `inspect --json` results for both a module and a numbered note. Verify the source field, absent partial inventory and stable target IDs across translations.
- [x] 1.4 Finalize the guide's target and error examples. Verify a deleted target fails in a temporary fixture, then restore it and confirm the documented check succeeds.

## 2. Render standard actions

- [x] 2.1 Draft the guide's automatic and host-controlled examples. Verify the example URLs against the current base, locale and item encoding rules for custom views.
- [x] 2.2 Add failing packed-site tests for an ordinary body, indexed body, modal action, host-provided and missing resolvers. Cover a translated label, encoded item, source card, literal links and disallowed URLs. Run the focused integration tests and confirm the named actions are missing.
- [x] 2.3 Resolve named actions through the existing body view's destination resolver. Rerun the focused tests with scripting disabled. Verify the French item URL under `/tour/`, label fallback, the host URL and the missing-resolver error. Confirm the host produces only its own pages.
- [x] 2.4 Finalize the rendering examples. Build the host example from the guide and verify its rendered anchor and published file list.

## 3. Prove the garden move

- [x] 3.1 Draft the garden walkthrough in the guide and packaged authoring reference. Verify it identifies both numbered notes, Care's return action and the obsolete entry to remove when moving Care.
- [x] 3.2 Update `tests/unit/examples.test.mjs` to expect three named actions. Add a packed-site regression in `tests/integration/site.test.mjs` that moves Care in a temporary copy. Run both tests and confirm the old literal note link misses the new section after a clean rebuild.
- [x] 3.3 Convert the three garden YAML actions. Verify initial destinations are unchanged, then move Care under Introduction and remove `plants.entry` in the fixture. Confirm the unchanged note and custom profile both reach `/introduction/#care` and the return action reaches `/#notes` without JavaScript.
- [x] 3.4 Finalize the guide and packaged skill. Follow the walkthrough from a fresh package install and verify inspection, valid checks and the built links before and after the move.

## 4. Integration verification

- [x] 4.1 Run `npm test` and `npm run test:integration`. Confirm the full suites pass, including custom views, modal controls, localization diagnostics and host routing.
- [x] 4.2 Run `openspec validate add-declarative-action-links --strict` and review Git status and commit paths. Verify the implementation history excludes the active change and generated files.
