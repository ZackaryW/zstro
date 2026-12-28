# Zstro

**An agent-first framework for multilingual static sites, built on Astro.**

Define your site once in `zstro.yaml`. You and your coding agent can then add items, images, and translations without editing page code. Zstro builds a vertically scrolling homepage, linked galleries, and navigation for each language. No backend required.

[Try the demos](#try-it) · [Compare frameworks](#where-zstro-fits) · [Use the authoring skill](GUIDE.md#author-with-a-coding-agent) · [Read the guide](GUIDE.md)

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

For [City walks](examples/walks), run `npm run demo -- walks`. Open the harbor and switch to French or Brazilian Portuguese. You’ll stay at the same stop.

## From a folder to a gallery

In the [garden’s `zstro.yaml`](examples/gallery/zstro.yaml), `parent` links the homepage introduction to the plant guide at `/plants/`.

```yaml
modules:
  introduction: std/hero
  plants: { template: std/gallery, parent: introduction }
```

In [`src/[plants]/`](examples/gallery/src/%5Bplants%5D), Zstro pairs `lettuce.yaml` with `lettuce.svg` and links the card to `/plants/#plants.lettuce`. Add another pair to list a new plant. Edit the [card component](examples/gallery/src/mod_plants/card.astro) to redesign every card.

With the [CLI installed](GUIDE.md#start-your-own-site), run `npx zstro check` and `npx zstro build` locally or in CI. Deploy `dist/` to a static host.

## Roadmap

- **Infinite scrolling** — Load more items from prebuilt static files as visitors reach the end of a long collection.
- **Automated publishing** — Let agents send content payloads to a configurable endpoint that triggers a Git provider workflow. A [GitHub Actions workflow](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#repository_dispatch), for example, could update the source files, validate the site, and deploy a new static build.

[Build your own site](GUIDE.md#start-your-own-site) · [Customize a template](GUIDE.md#customize-a-template) · [Add languages](GUIDE.md#publish-in-more-than-one-language) · [Use Zstro inside Astro](GUIDE.md#use-inside-astro)
