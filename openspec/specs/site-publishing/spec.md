# site-publishing Specification

## Purpose

Let a site owner accept one authorized collection record with translations and images locally or through a private repository and publish a validated static revision.

## Requirements

### Requirement: Install GitHub automation on request
From a site root, `zstro gitops-install` SHALL create `.github/workflows/zstro-ingest.yml` from the installed package for review. It SHALL preserve existing work, require no network access and perform no Git or credential changes. Package installation and ordinary site commands SHALL leave repository automation untouched.

#### Scenario: Install and repeat
- **WHEN** an owner runs `npx zstro gitops-install` twice in a clean downstream project
- **THEN** one workflow with a `workflow_dispatch` payload input exists, the second run leaves identical bytes and neither run commits, pushes or triggers a deployment

#### Scenario: Protect work and paths
- **WHEN** the destination differs from the packaged workflow or its path crosses a symlink
- **THEN** installation fails with the affected path and preserves the existing files

### Requirement: Apply the receiving site's policy
The site owner SHALL control permitted modules, source roots, fields and image acquisition using `ingest` in `zstro.yaml`. A submission SHALL NOT select a filesystem path, repository, branch, command, credentials or deployment target. An unconfigured destination SHALL be closed to submissions. Ordinary validation SHALL check declarations offline without fetching assets.

#### Scenario: Reject an unapproved destination before retrieval
- **WHEN** a payload selects an unapproved module or field, supplies a path or includes an image source outside policy
- **THEN** ingestion fails before network access or source changes and identifies the offending field without exposing secrets

#### Scenario: Keep other sites unchanged
- **WHEN** a site without ingestion settings is inspected, checked or built
- **THEN** existing commands work as before, no ingestion request is made and an attempted submission to the site is rejected

### Requirement: Ingest one named item from JSON
From the site root, `zstro ingest payload.json` SHALL accept one approved `module`, `id`, `data`, optional localized `text` and optional ordered `images`. It SHALL produce one named item in the configured bracketed collection, preserving submitted literal text, numeric order and existing dictionary entries. Ingestion SHALL leave commits, pushes and deployment to the caller.

#### Scenario: Add an ordinary record
- **WHEN** an unlocalized gallery accepts ID `clock-tower` and data containing a title and `order: 50`
- **THEN** the new `clock-tower.yaml` contains the literal title and integer order and no dictionary is created

#### Scenario: Add a multilingual record
- **WHEN** the sender supplies matching authorized text fields for every declared locale and a common numeric order
- **THEN** one stable ID appears in all languages, literal braces remain literal, and only new keys are added at the module's existing dictionary location or in a new dictionary if absent

#### Scenario: Reject incomplete or ambiguous input
- **WHEN** a request has an unsupported version, malformed data, missing or extra locale, conflicting text fields, unsafe or reserved ID, ambiguous source or a conflicting record, image or translation key in any source
- **THEN** ingestion exits unsuccessfully without overwriting existing content or leaving partial files

### Requirement: Resolve ordered image sources into local files
Each image SHALL specify exactly one enabled source, `embed` with Base64, `github-release` with a same-repository release asset ID, or `url` with an approved HTTPS URL. Zstro SHALL preserve array order, determine formats from validated bytes and install local files in the existing cover and album layout. Text-only records SHALL remain valid.

#### Scenario: Mix three sources
- **WHEN** `clock-tower` supplies an embedded WebP, a JPEG from a private release and a PNG from a temporary URL, in that order
- **THEN** the collection contains `clock-tower.webp`, `clock-tower/01.jpg` and `clock-tower/02.png` alongside the YAML, in that discovery order regardless of transfer order

#### Scenario: Build after expiration
- **WHEN** a site rebuilds from accepted sources after its signed URL expires or its release asset disappears
- **THEN** the images render using the stored files with no request to the original providers

### Requirement: Bound image retrieval and protect temporary access
Ingestion SHALL enforce `ingest.assets.sources`, `allowedHosts` for URL retrieval, `maxSizeMB` per image and `formats`. It SHALL reject unsafe destinations, invalid images and oversized transfers. Provider credentials SHALL stay scoped to the intended provider. Generated files, diagnostics and workflow logs SHALL exclude credentials, signed URLs and raw payloads.

#### Scenario: Reject an unsafe fetch
- **WHEN** a URL points to an unapproved host, resolves to a private address or tries to redirect outside the allowed destination
- **THEN** the unsafe destination receives no request and the diagnostic identifies the image position without disclosing the URL

#### Scenario: Reject misleading image data
- **WHEN** a Base64 value is invalid, a response exceeds the configured byte limit or downloaded bytes do not decode to a permitted format
- **THEN** ingestion fails without installing files even when the filename or response headers suggest a supported format

### Requirement: Keep source changes together
Ingestion SHALL prepare the entire candidate before applying changes. On failure it SHALL leave the original site intact and clean temporary material. Replaying identical validated content SHALL be a no-op. Different content under an occupied ID SHALL be a conflict.

#### Scenario: Lose the last image
- **WHEN** the last download expires after earlier images succeeded
- **THEN** the new record, album and translation keys are absent, earlier downloads are discarded and a replacement submission can use the same ID

#### Scenario: Retry identical content
- **WHEN** the same item, text, order and images are supplied again with equivalent bytes
- **THEN** no duplicate record, dictionary keys, media or Git diff appears

### Requirement: Receive the same payload through GitHub Actions
The installed workflow SHALL accept a string input named `payload` through `workflow_dispatch` in an authorized repository, including a private repository. It SHALL pass the decoded input as a temporary JSON file to the packaged ingest command and treat it strictly as data. It SHALL keep credentials and submission code out of the generated website.

#### Scenario: Submit with GitHub CLI
- **WHEN** an authorized agent uses `gh workflow run zstro-ingest.yml --repo owner/site -F payload=@payload.json` on a configured site
- **THEN** the workflow processes the same JSON as local ingestion, cleans its temporary input and distinguishes a dispatched run from published content

#### Scenario: Handle untrusted text
- **WHEN** the payload includes shell syntax in a permitted title
- **THEN** it remains literal content and no input is evaluated as a command or workflow expression

### Requirement: Publish only validated revisions
The workflow SHALL verify the allowed source diff, inspect and check all languages and produce a clean build before updating the configured branch by fast-forward. It SHALL release only the matching accepted revision through the owner's deployment step. Status SHALL distinguish rejection, accepted source awaiting deployment and confirmed publication.

#### Scenario: Accept and deploy
- **WHEN** the approved files pass all checks and the remote accepts the revision
- **THEN** the recorded revision identifies the built content and publication is reported successful only after deployment confirmation

#### Scenario: Reject a failed candidate
- **WHEN** a check or build fails, another file changes or a concurrent writer advances the branch before acceptance
- **THEN** the workflow neither overwrites remote work nor deploys that candidate

#### Scenario: Retry a deployment after a signed URL expires
- **WHEN** source acceptance succeeded but deployment failed and the accepted revision is still current
- **THEN** the previous release remains live until the matching revision is deployed and a retry needs no ingestion, download from the submitter or new commit

#### Scenario: Prevent a stale deployment
- **WHEN** a newer revision has superseded the prepared revision before handoff
- **THEN** the older run cannot replace the newer release or report a successful publication
