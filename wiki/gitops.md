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
