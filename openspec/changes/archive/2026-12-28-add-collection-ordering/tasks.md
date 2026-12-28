# Tasks

Start each implementation group with a draft example. Use `zmem-author-commits` for separate local commits of the failing tests, passing implementation and finalized docs. Confirm each failure is meaningful before implementing. Keep active OpenSpec files and generated output out of Git.

## 1. Order records during discovery

- [x] 1.1 Draft the rank example in `wiki/modules.md`. Show ranks 10, 20, 30, 40 and 50 and confirm moving 50 to 15 preserves its filename and fragment.
- [x] 1.2 Add failing core tests for ranked and unranked items, zero, negative values, ties across sources, image-only records, numbered items and invalid types. Run `npm test` and confirm the current order or validation causes each new failure.
- [x] 1.3 Validate the item field and sort the merged records using the existing ID comparison as the fallback. Run the core and locale tests. Verify language-independent order, duplicate rejection, unchanged album order and unchanged output for unranked sites.
- [x] 1.4 Finalize the field guidance with an unranked example and reserved-key migration note. Compare the documented sequences to a temporary site's compiled records.

## 2. Inspect and repair order

- [x] 2.1 Draft the JSON example in `wiki/cli.md`. Add failing CLI tests for explicit and absent ranks, a malformed rank in a numbered record and matching errors from check and inspection. Confirm the rank is missing from the current successful inventory.
- [x] 2.2 Include explicit ranks in `src/core/authoring.ts`. Verify JSON has the same item order as the plan and exact source locations on failure, keeps the same schema version and excludes content bodies.
- [x] 2.3 Finalize the CLI example. Run `node dist/cli.js inspect` with `--json` against a disposable fixture and compare the ranked and unranked entries with the example.

## 3. Exercise City walks

- [x] 3.1 Draft the revised Clock Tower walkthrough in `wiki/authoring.md` and the packaged skill. Confirm it uses `clock-tower` and still covers manual map, numbering and count edits in this change.
- [x] 3.2 Add failing public example tests for the four published ranks and a packed-site move from fifth to second. Check the existing unranked demo fails for the expected reason.
- [x] 3.3 Rank the four source records, update the exact inspection expectations and verify in a temporary copy that changing only Clock Tower's rank reorders cards and bodies in English, French and Brazilian Portuguese. Visit the unchanged item URL in each language.
- [x] 3.4 Finalize the wiki and skill and verify the packed instructions against a fresh copy. Check the original four-stop itinerary and the example JSON still agree with the demo.

## 4. Integration checks

- [x] 4.1 Run `npm test`, `npm run test:integration` and `openspec validate add-collection-ordering --strict`. Review commit paths and confirm no active plan or generated output is staged or committed.
