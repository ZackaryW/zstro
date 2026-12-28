---
name: zstro-author
description: Edit a Zstro site declared in zstro.yaml. Use for modules, ordered galleries, images, translations, custom Astro views, shared collections, lazy loading, JSON submissions, GitHub publishing and static build checks.
---

# Author a Zstro site

Work from the site directory containing `zstro.yaml`. The commands below use the site's installed Zstro CLI.

1. Run `npx zstro inspect --json`. Find the target module, its sources, parent, children, overrides and languages. Read `navigation.section` for its own position and `navigation.open` for its child document. File paths are relative to the site. An invalid site returns diagnostics without an inventory. Fix the reported input first when it is in scope.
2. Read a neighboring record and its views to learn the site's actual fields. Edit the source files directly for ordinary changes. For an approved JSON submission, follow the collection reference. Leave generated output and installed package files alone.
3. Check for related authored data. Views using `itemsFor` follow the collection. Review handwritten counts, directions and translated summaries separately. Follow the item's ID and shared keys. Use supplied assets and facts, and flag missing details that affect the requested result.
4. Run `npx zstro check --json`. Read stdout even on exit 1. Resolve the first error and rerun. Exit 0 can still carry fallback warnings. Explain any remaining warnings and distinguish them from new ones.
5. Run `npx zstro build` for standalone sites. For a host Astro app use its own build command to exercise the host's routes. Verify the changed pages, item links, images and relevant languages in the output.

Read the relevant reference as needed.

- [Modules and collections](references/modules.md) for site structure, item order, albums and JSON submissions.
- [Localization](references/localization.md) for keys, dictionaries and diagnostic fields.
- [Customization](references/customization.md) for view overrides, shared collections and loading settings.

## When the owner requests automated publishing

1. Run `npx zstro ingest payload.json` in a disposable copy of the site to verify the submission. For setup, run `npx zstro gitops-install` in the site root. Review `.github/workflows/zstro-ingest.yml` before it goes on the default branch. Installation is local.
2. Dispatch only with authorization to update the target repository and potentially deploy. Once the workflow is installed on the default branch, use `gh workflow run zstro-ingest.yml --repo owner/site -F payload=@payload.json` with the intended repository.
3. Check the run, accepted commit and deployment result separately. Without an executable `.github/zstro-deploy`, acceptance stops at the source update. If deployment fails and the revision is still current, retry the deploy job with the existing artifact. See [installation and recovery](https://github.com/ZackaryW/zstro/blob/main/wiki/gitops.md).
