# Zstro

**An agent-first framework for multilingual static sites, built on Astro.**

Define your site once in `zstro.yaml`. You and your coding agent can then add items, images, and translations without editing page code. Each parent opens a scrolling guide with its children in order. Zstro builds the links for every language. No backend required.

[Try the demos](#try-it) · [Compare frameworks](#where-zstro-fits) · [Use the authoring skill](wiki/authoring.md) · [Browse the wiki](wiki/README.md)

<a href="examples/gallery"><img src="examples/gallery.png" alt="Kitchen garden homepage with an illustrated windowsill garden and a link to the plant guide" width="49%"></a>
<a href="examples/walks"><img src="examples/walks.png" alt="City walks in French with a language selector and an illustrated harbor" width="49%"></a>

## Where Zstro fits

| Project | What you edit | Best fit |
| --- | --- | --- |
| **Zstro** | YAML records, images, and translations | Multilingual catalogs and visual guides |
| [Astro](https://docs.astro.build/en/guides/content-collections/) | Pages, components, and content collections | Custom routes and layouts for individual entries |
| [AstroWind](https://github.com/arthelokyo/astrowind) | Astro widgets and Tailwind styles | Marketing sites built from a starter template |
| [HugoBlox](https://hugoblox.com/docs/guide/building/landing-pages) | Page sections configured in YAML | Landing pages assembled from reusable blocks |
| [Starlight](https://starlight.astro.build/) | Markdown and MDX pages | Docs, tutorials, and API references |
| [Next.js](https://nextjs.org/docs) | React components and routes | Full-stack web applications |

Zstro gives each gallery item a card and a direct link to its details on the same page. If every item needs a separate page with its own metadata, consider plain Astro.

## Try it

With Node.js 24 or newer, run these commands from the repository root.

```sh
npm ci
npm run demo
```

Open the URL printed in your terminal. In [Kitchen garden](examples/gallery), filter the plant guide by sunlight and open the tomato photo album.

For [City walks](examples/walks), run `npm run demo -- walks`. Enter at the waterfront, scroll up for the starting point or down for the walk home. Open the harbor and switch to French or Brazilian Portuguese. You’ll stay at the same stop.

## From a folder to a gallery

In the [garden’s `zstro.yaml`](examples/gallery/zstro.yaml), `parent` places the gallery in the introduction’s document. `entry` opens it directly at `/introduction/#plants`.

```yaml
modules:
  introduction: { template: std/hero, entry: plants }
  plants: { template: std/gallery, parent: introduction }
```

In [`src/[plants]/`](examples/gallery/src/%5Bplants%5D), Zstro pairs `lettuce.yaml` with `lettuce.svg` and links the card to `/introduction/#plants.lettuce`. Add another pair to list a new plant. Edit the [card component](examples/gallery/src/mod_plants/card.astro) to redesign every card.

With the [CLI installed](wiki/getting-started.md#start-your-own-site), run `npx zstro check` and `npx zstro build` locally or in CI. Deploy `dist/` to a static host.

## Grow a site

- **Keep views in sync.** Give each stop an [optional order](wiki/modules.md#order-a-collection). City walks uses [one collection](wiki/modules.md#use-a-collection-in-another-module) for both the carousel and the map.
- **Load long pages in sections.** [Configure loading](wiki/modules.md#choose-when-to-load-images-and-sections) in `zstro.yaml` to defer images or entire sections until visitors scroll near them.
- **Accept new content.** Run [`npx zstro ingest payload.json`](wiki/publishing.md) to add a translated item with images. Use [`npx zstro gitops-install`](wiki/gitops.md) to set up the same submission process through GitHub Actions in a private repository.

[Build your own site](wiki/getting-started.md#start-your-own-site) · [Customize a template](wiki/modules.md#customize-a-template) · [Add languages](wiki/localization.md) · [Use Zstro inside Astro](wiki/astro.md)
