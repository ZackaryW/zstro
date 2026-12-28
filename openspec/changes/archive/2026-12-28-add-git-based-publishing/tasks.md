# Tasks

Draft each group's user-facing example first. Follow `zmem-author-commits` for separate local commits of the failing tests, passing implementation and finalized docs. Confirm each failure is meaningful. Keep active OpenSpec files, generated outputs and fixtures containing credentials out of Git. Use synthetic events, local image fixtures, mock transports, a disposable bare Git remote and a recording deployer. No live dispatch, external push, secrets or deployment is required.

## 1. Ingest a named record locally

- [x] 1.1 Draft `wiki/publishing.md` and a CLI reference entry for `zstro ingest payload.json`. Parse the policy and both sample payloads. Check the localized example against the enabled languages and the numeric order against the collection contract.
- [x] 1.2 Add failing CLI, compiler and JSON tests for the working directory, approved module and fields, multiple roots, literal text, order, dictionaries, versions, unsafe paths, reserved names and conflicts. Verify the current CLI rejects the new operation and existing inspection remains read-only.
- [x] 1.3 Implement policy validation and single-item ingestion with staged changes, collision detection, cleanup and rollback. Run the focused tests. Verify identical replay leaves no diff, existing keys survive and a simulated write error leaves the original files intact.
- [x] 1.4 Finalize the local walkthrough. Run the packaged CLI in localized and unlocalized site copies and compare `inspect --json`, `check --json`, the source diff and built content with the examples.

## 2. Resolve ordered images

- [x] 2.1 Draft documentation for `ingest.assets`, three descriptors, cover and album naming and local provider credentials. Verify the example uses one permitted field per source and the expected paths match discovery order.
- [x] 2.2 Write failing tests for a mixed submission, malformed Base64, wrong or ambiguous types, image-only collisions, size and decode limits and denied sources. Verify prohibited descriptors fail before any provider request.
- [x] 2.3 Implement bounded decoding, common image validation and staging. Check the cover, padded album order, detected extensions and absence of raw input in generated files with real small image fixtures.
- [x] 2.4 Add failing transport tests for same-repository release IDs, provider redirects, credentials, expiring URLs, invalid hosts, private addresses, changed DNS, redirect attempts, timeouts and excessive streams. Verify the fixtures distinguish allowed and refused requests without external traffic.
- [x] 2.5 Implement both download paths. Run the transport and mixed-source cases. Confirm a failed last download leaves no record, dictionary change or temporary files, credentials stay scoped and an accepted album builds with retrieval disabled.
- [x] 2.6 Finalize the asset examples. Exercise a successful mixed submission and a failed one with the installed command. Check diagnostics, repository content and built output for a sentinel signed URL and credential.

## 3. Install and receive a GitHub workflow

- [x] 3.1 Draft the owner and sender instructions for `npx zstro gitops-install` and `gh workflow run`. Check the example identifies the default branch, private repository access, input budget, trusted ref, credentials and deployment ownership.
- [x] 3.2 Add failing packed-install tests for template inclusion, passive package installation, first and repeat setup, edited files and symlinked paths. Confirm the current package cannot install the workflow.
- [x] 3.3 Package the template and implement the explicit installer. Verify the target path and bytes in a clean downstream project. Check identical reruns, safe refusal and absence of automatic Git or network activity.
- [x] 3.4 Add a failing synthetic dispatch test for a required string input, quoting, command-like text, temporary file cleanup and local CLI parity. Confirm malformed events cannot invoke the writer.
- [x] 3.5 Connect the event file to the pinned ingest command. Lint the generated workflow and exercise its event handling locally. Compare the resulting source tree to a direct invocation and verify no input, credentials or temporary payload leak into logs or artifacts.
- [x] 3.6 Finalize the CLI and publishing guidance. Follow installation in a packed downstream project and verify the documented workflow name and input match the generated file.

## 4. Accept a revision and deploy it

- [x] 4.1 Draft the release and recovery example. Verify it distinguishes dispatch, rejection, accepted source, missing deployment adapter and confirmed release.
- [x] 4.2 Add failing local workflow tests for unapproved diffs, validation and build failures, protected or advanced branches, duplicate submissions, stale releases and failed deployments. Confirm invalid candidates cannot reach the deployment stub.
- [x] 4.3 Wire the allowlisted diff, inspection, check, clean build and fast-forward acceptance into the workflow. Verify the bare remote contains only the approved sources and all failure paths preserve existing remote work.
- [x] 4.4 Bind the output and deployment handoff to the accepted revision. Simulate an expired URL after a failed deployment and verify retry uses the accepted sources with no download, new commit or stale release.
- [x] 4.5 Finalize the recovery walkthrough and link it from the wiki and packaged authoring guidance. Compare each documented outcome with the local Git log and recorded deployment calls.

## 5. Integration checks

- [x] 5.1 Build the packed package and run a private-repository fixture end to end with simulated services, both `loading` and `ingest` configured, a ranked localized item and mixed images. Confirm ordered HTML, local media, static hosting and clean visitor output.
- [x] 5.2 Run `npm test`, `npm run test:integration` and `openspec validate add-git-based-publishing --strict`. Verify Zstro's own workflows remain untouched and no active plans or generated test outputs are staged.
