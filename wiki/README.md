# Zstro wiki

[Zstro](../README.md) builds static sites from YAML, images and optional Astro views. Start by [running the demos](getting-started.md) or [opening an existing site with a coding agent](authoring.md).

| Topic | What you can do |
| --- | --- |
| [Getting started](getting-started.md) | Preview Waterfront walks, Kitchen garden and City walks, start your own site and build `dist/`. |
| [Agent authoring](authoring.md) | Set up the packaged skill and add a fifth stop to a multilingual walk. |
| [Modules and templates](modules.md) | Declare a site, pair images with records and customize cards, indexes or bodies. |
| [Navigation and actions](navigation.md) | Open a guide in the middle, link to an item and move a section without rewriting links. |
| [Localization](localization.md) | Share phrases, override a translation and debug missing keys. |
| [Astro integration](astro.md) | Add Zstro to an Astro project or supply your own routes and language selector. |
| [Collection submissions](publishing.md) | Add an item with translations and images from a JSON file. |
| [GitHub Actions](gitops.md) | Accept submissions in a private repository and deploy the verified build. |
| [CLI reference](cli.md) | Inspect the source files behind a page, run checks and interpret JSON diagnostics. |

## Common tasks

- [Compose a page from a list of modules](modules.md#compose-pages-explicitly)
- [Feature a single record and expand a collection](../examples/pages/zstro.yaml)
- [Defer images or entire sections](modules.md#choose-when-to-load-images-and-sections)
- [Start from the garden example](getting-started.md#start-your-own-site)
- [Link a button to an item](navigation.md#link-to-a-section-or-an-item)
- [Update links after the routing change](navigation.md#update-links-after-the-routing-change)
- [Find the source of a translation warning](localization.md#inspect-missing-translations)
- [Run the framework tests](getting-started.md#verify)
