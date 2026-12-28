---
name: zstro-author
description: Edit a Zstro site declared in zstro.yaml. Use for modules, gallery records, images, translations and local Astro views, including checks and static builds.
---

# Author a Zstro site

Work from the site directory containing `zstro.yaml`. The commands below use the site's installed Zstro CLI.

1. Run `npx zstro inspect --json`. Find the target module, its sources, parent, children, overrides and languages. Read `navigation.section` for its own position and `navigation.open` for its child document. File paths are relative to the site. An invalid site returns diagnostics without an inventory. Fix the reported input first when it is in scope.
2. Read a neighboring record and its views to learn the site's actual fields. Edit the source files directly. Leave generated output and installed package files alone.
3. Check for related authored data. Views using `itemsFor` follow the collection. Review handwritten counts, directions and translated summaries separately. Follow the item's ID and shared keys. Use supplied assets and facts, and flag missing details that affect the requested result.
4. Run `npx zstro check --json`. Read stdout even on exit 1. Resolve the first error and rerun. Exit 0 can still carry fallback warnings. Explain any remaining warnings and distinguish them from new ones.
5. Run `npx zstro build` for standalone sites. For a host Astro app use its own build command to exercise the host's routes. Verify the changed pages, item links, images and relevant languages in the output.

Read the relevant reference as needed.

- [Modules and collections](references/modules.md) for site structure, new items, albums and ordering.
- [Localization](references/localization.md) for keys, dictionaries and diagnostic fields.
- [Customization](references/customization.md) for styling and choosing which view to override.

## When the owner requests automated publishing

Check the site's `ingest` policy and use `npx zstro ingest payload.json` in a disposable copy to verify one new collection item. `npx zstro gitops-install` writes a reviewable workflow locally. Dispatching it to GitHub can commit and deploy changes, so confirm that the requested work includes publication. Check the accepted revision and the deployment outcome separately. If deployment fails after acceptance, retry the deploy job for the same current revision. The build already contains the images. See [installation and recovery](https://github.com/ZackaryW/zstro/blob/main/wiki/gitops.md).
