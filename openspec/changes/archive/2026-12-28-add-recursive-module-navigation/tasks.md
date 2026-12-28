# Tasks

For each implementation group, draft the user example first. Use separate local commits for failing tests, working behavior and finalized documentation with `zmem-author-commits`. Keep active OpenSpec changes out of Git. Use the existing declaration format and one recursive rule throughout.

## 1. Composition and inspection

- [x] 1.1 Draft the guide example for guide, stops and map. Check every document, section and primary action against the table in the design, including the single-child branch.
- [x] 1.2 Add failing unit tests for ordered siblings, multiple depths, forward and reciprocal links, direct-child entries and missing, duplicate or malformed targets. Run `npm test` and confirm the new expectations fail for the intended reasons.
- [x] 1.3 Derive documents and locations from the module tree, validate declarations and expose the shared URL lookup. Run the core tests and verify adding a sibling preserves existing section locations and duplicate output paths fail.
- [x] 1.4 Add failing JSON tests for inspection fields, invalid target locations and the absence of partial inventories. Verify the CLI fails the new assertions before updating the reports.
- [x] 1.5 Report section, open, entry and links in inspection. Verify `npm test` passes and compare the guide's example to `node dist/cli.js inspect` output with `--json` from a temporary fixture. Check that inspection leaves inputs unchanged.
- [x] 1.6 Finalize the guide's declaration and inspection examples. Confirm all listed IDs resolve and the example passes `node dist/cli.js check` in the fixture.

## 2. Static documents and links

- [x] 2.1 Draft the breaking URL changes and native-link examples in the guide and authoring references. Inventory relative links in both demos and record the new destinations in the walkthrough.
- [x] 2.2 Update route and view tests for the new contract. Require exact output files, three siblings, one child, an item body, a deeper branch, base and locale prefixes, entry and explicit links, return links, missing custom targets and no-script navigation. Run the focused suites and confirm the old renderer fails.
- [x] 2.3 Generate the homepage and one document per parent. Render ordered sections, primary actions, explicit links and local section navigation with accessible labels. Verify the route tests pass without old child pages, aliases, redirects or a routing option.
- [x] 2.4 Supply the shared lookup to custom views. Test item fragment encoding, localized paths, invalid targets and independent modal controls. Verify a host with `routes: false` still emits only its own pages.
- [x] 2.5 Add failing public demo tests for the new middle entry in City walks, the map round trip, both garden note actions and the care link. Confirm the previous example links fail against the new routes.
- [x] 2.6 Update both demos including custom views and translations. Verify City walks has overview, gallery and directions in order and a reachable map in each language. Check the garden catalog, profiles and care link with keyboard and JavaScript disabled.
- [x] 2.7 Finalize README, guide and packaged skill navigation examples. Run the packaged authoring walkthrough and verify every example link reaches the documented section or item in a clean build.

## 3. Free scrolling and navigation state

- [x] 3.1 Draft the scrolling and language-switching behavior in the guide. Check it distinguishes a direct fragment, the default primary action and opening a bare URL.
- [x] 3.2 Add failing browser tests for entering the middle, scrolling both ways, active links, a short final section, late image layout, item anchors, Back and Forward, retained query and history state, and immediate language changes. Confirm failures in single-language and multilingual fixtures.
- [x] 3.3 Track the active location below the header, preserve explicit targets and replace the current history entry on reader movement. Refresh language links on location changes. Verify focused browser tests pass without changing focus or forcing scroll positions.
- [x] 3.4 Exercise wheel, keyboard and touch on both demos, including a narrow viewport. Verify the reader can leave the landing section in either direction, language changes retain the location, and Back returns in one action after passive scrolling.
- [x] 3.5 Finalize the walkthrough and skill guidance using the verified URLs. Check packaged examples cover direct links with scripting disabled and active tracking with scripting enabled.

## 4. Integration verification

- [x] 4.1 Run `npm test` and `npm run test:integration`. Check that automatic and host-controlled builds, localization diagnostics, modals and the packaged skill pass together.
- [x] 4.2 Run `inspect --json` and `check --json` on both demos. Compare inspection against clean builds for every locale, verify targets and return links, and confirm displaced routes are absent.
- [x] 4.3 Run `openspec validate add-recursive-module-navigation --strict` and review `git status` and local commit paths to confirm active planning files and generated output remain untracked by Git.
