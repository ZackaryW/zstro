# Receive submissions with GitHub Actions

[Wiki](README.md) · [CLI](cli.md)

A site owner can accept the same JSON used by `zstro ingest payload.json` through a private repository. The deployed site stays static. Its visibility depends on your hosting provider.

## Install in the site repository

Start in the root of a standalone site with `zstro.yaml`, a locked Zstro dependency and an [ingestion policy](publishing.md). Keep `dist/`, `.astro/` and `node_modules/` out of Git.

```sh
npx zstro gitops-install
```

Review `.github/workflows/zstro-ingest.yml` and commit it with the policy and package lock on your default branch. The workflow trusts that branch only. Installing the package alone changes no workflows. Running the installer again preserves an identical file and refuses to replace a different one. Review an upgrade in a fresh checkout before integrating it with your own changes.

Enable Actions and allow the acceptance job to update that branch subject to your repository rules. Keep release credentials in a protected deployment environment that you control. The ingest step uses a read-only repository token for private release assets.

## Submit from an authorized account

With [GitHub CLI](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) authenticated for the private repository, supply a local payload from any working directory. Replace `owner/site` with the destination. Use an account with write access or a fine-grained token with Actions write permission on that repository.

```sh
gh workflow run zstro-ingest.yml --repo owner/site -F payload=@payload.json
gh run list --repo owner/site --workflow zstro-ingest.yml --limit 5
```

GitHub limits the [combined inputs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) to 65,535 characters. Use release asset IDs for large images. Treat input as visible to the workflow. Keep long-lived credentials out of the JSON. Only send a short-lived signed URL when you trust the entire receiving workflow.

A successful dispatch queues work. Check the run to see which revision, if any, the site accepted.

The runner reads `inputs.payload` from the event file, stores a temporary `payload.json` outside the checkout and calls the repository's installed CLI. It removes the temporary input even on failure. If the job rejects the submission, reproduce it with `npx zstro ingest payload.json` in a disposable copy of the site.

## Accept a revision and deploy it

The read-only preparation job installs locked dependencies, applies one submission and compares the changed files to both the CLI result and the collection inventory. It runs `inspect --json`, `check --json` and a clean production build. The job packages the source patch and static output together. Only the acceptance job has repository write permission. It verifies the candidate tree in a fresh checkout and uses a normal fast-forward push. An identical submission can reuse the current revision.

| Run status | Owner action |
| --- | --- |
| Dispatched | Check the preparation job. Dispatch alone carries no release guarantee. |
| Rejected | Correct the payload or fix the branch conflict and resubmit from the current default branch. Refresh expired image URLs. |
| Accepted, awaiting deployment | Read the revision in the run output. The owner can publish it using the existing site pipeline. |
| Deployment failed | Check the adapter. Keep serving the last successful release and retry the deploy job for the same revision. |
| Published | Verify the revision and the deployed page. |

To enable deployment, supply an executable `.github/zstro-deploy` in the trusted branch. It receives the built directory as its first argument and the accepted commit ID as its second. The adapter must activate the new version only after successful upload, keep the prior release on failure and exit zero only after confirming publication. The deployment job runs in the `production` environment. Configure approvals there and pass any required hosting credentials only to that final adapter step.

With no adapter, the workflow stops at accepted source. To recover from a failed deployment, [rerun the failed job](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) while the build artifact is available. The job uses the accepted revision and its static output, so a temporary image URL may already have expired. If the artifact has expired, rebuild from the accepted revision through your site's normal release process. A newer branch tip supersedes an old run. Publish the newer revision instead of retrying a stale one.

## Verify a release

Match the revision reported by the acceptance step to the default branch and its source diff. For example, replace `REVISION` below with the SHA from the run.

```sh
gh api repos/owner/site/commits/REVISION --jq '.files[].filename'
```

Check the new item's YAML, any translation changes and the local images. The deployment step reports `Published` only when the adapter confirms success. To disable ingestion, remove the workflow and the site's `ingest` settings. Already accepted files continue to build.
