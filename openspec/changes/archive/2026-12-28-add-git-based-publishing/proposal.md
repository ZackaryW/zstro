# Proposal

## Why

A site owner should be able to accept a new multilingual record and its images from an authorized agent without running an upload service. The same input should work on a developer's machine and in a private GitHub repository.

## What Changes

- Add `npx zstro gitops-install` to install a reviewable GitHub Actions workflow in the current site. Keep activation, branch rules, credentials and deployment under the repository owner's control.
- Add `zstro ingest payload.json` to turn one approved submission into local collection files. Support ordinary data, optional item order, translations and an ordered list of images. Keep Git operations outside ingestion.
- Let each image select `embed`, `github-release` or `url` independently. Enforce the receiving site's `ingest` policy, validate the complete submission before installation and retain the image bytes locally so builds can run after temporary links expire.
- Let `gh workflow run` pass the same JSON to the installed workflow. Verify the proposed source changes, check and build the site, accept a versioned revision and hand its output to the site's deployment step. Distinguish acceptance, rejection and confirmed deployment.
- Cover the workflow with local fixtures, a disposable Git remote and a simulated deployment.

## Capabilities

### New Capabilities

- `site-publishing` defines site-controlled ingestion, image acquisition, explicit workflow installation and publication of a validated revision.

### Modified Capabilities

None.

## Impact

Extends the packaged CLI, configuration reader, workflow template, tests and authoring guidance. The public site stays static. Installing Zstro alone leaves downstream workflows untouched. The delivery example supports a private source repository and makes no assumption about the visibility of the deployed site. This plan builds on the item ordering rules for submissions with `data.order`. Run the joint loading and publishing fixture after the loading change lands.
