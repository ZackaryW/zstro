# Zstro

**An agent-first framework for multilingual static sites, built on Astro.**

Define your site once in `zstro.yaml`. You and your coding agent can then add items, images, and translations without editing page code. Group sections under a parent for a nested guide, or list them page by page to feature the same record in several places. Zstro builds the links for every language.

[Project homepage](examples/homepage) · [Try the demos](#try-it) · [Compare frameworks](#where-zstro-fits) · [Use the authoring skill](wiki/authoring.md) · [Browse the wiki](wiki/README.md) · [Changelog](CHANGELOG.md)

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

A complete Zstro gallery gives each item a card and a direct link to its details on the same page. You can also feature individual items as sections anywhere on the site.

## Try it

With Node.js 24 or newer, run these commands from the repository root.

```sh
npm ci
npm run preview:pages
```

Open the printed URL to explore [Zstro’s homepage](examples/homepage) and all five demo editions in one static preview. Choose **Variants** to compare the actual Waterfront builds, then follow the link to the selected edition. The comparison also works without JavaScript.

Open `/docs/` to compare [copyable YAML examples](wiki/modules.md#show-code-examples) with screenshots of the pages they build. The guide uses Zstro’s own `std/code` template. Compare the page list with the sections you just visited.

Use `npm run demo -- homepage` to edit the homepage and guide together. Its standalone cards open the example sources. Use `npm run build:pages` to produce the complete site in `.work/pages/`. See [the build and hosting guide](wiki/getting-started.md#project-homepage).

Run `npm run demo` for the original standalone garden. In [Kitchen garden](examples/gallery), follow **Plant guide** to `/introduction/#plants`. Set **Planting date** to estimate first picks. Select **Full sun** and open **Cherry tomato**. At `/introduction/#plants.tomato`, the album includes the flowers and first fruit. Follow **Potting guide** to `/introduction/plants/#care`.

For [City walks](examples/walks), run `npm run demo -- walks`. Change the departure time at `/en/welcome/#overview`. Open the waterfront carousel at `/en/welcome/#gallery` and select **The harbor**. Switch to French to reach `/fr/welcome/#gallery.harbor`. Open the route map and choose pin 1 to return to the same stop. In Brazilian Portuguese, the address starts with `/pt-br/`. Run `npm run demo -- walks --variant pocket` for the [French-only walk](examples/walks/README.md#take-the-french-pocket-walk) at `/welcome/#gallery`.

For [Waterfront walks](examples/pages), run `npm run demo -- pages`. **Start at the harbor** opens `/tour/#stops.harbor`. At the end of the walk, compare the numbered tour with **Full guide**. Return home through the site title and choose **Waterfront gallery** for the same stops as linked cards at `/guide/#stops`.

## Feature a stop on more than one page

These lists come from the [Waterfront walks declaration](examples/pages/zstro.yaml). An entry without a suffix appears in every build. A trailing `@name` includes that entry only in the named build. Try `npm run demo -- pages --variant short` to see Market on the homepage and a one-stop tour.

```yaml
variants:
  default: {}
  short: {}

pages:
  home:
    - welcome
    - stops[harbor]@default
    - stops[market]@short
    - contact@default
  tour:
    - stops[]@default
    - stops[harbor]@short
    - contact
  guide:
    - stops
```

| Selector | What appears |
| --- | --- |
| `stops[harbor]@default` | One complete Harbor section on the default homepage |
| `stops[]@default` | One section per record on the default tour, in collection order |
| `stops` | The full gallery with cards and linked details in the guide |

In the default build, Harbor appears on all three pages. The [welcome action](examples/pages/src/welcome/data.yaml) uses `href: { page: tour, module: stops, item: harbor }` to pick the tour. The gallery as a whole appears only once, so `links: [stops]` can point to it directly.

In a copy of the example, add `bridge.yaml` and `bridge.svg` to [`src/[stops]/`](examples/pages/src/%5Bstops%5D). Give the record a title, alt text and `order: 20`. Bridge now falls between Harbor (10) and Market (30) on the default tour and in both galleries. The short tour still features only Harbor. Neither homepage changes.

## Check the demos

After `npm ci`, run `npm run test:examples` from the repository root with Chrome installed. Run this first, before `npm test` and `npm run test:integration`. It builds the package, checks all four examples with the CLI and follows their links in Chrome at both the domain root and a project prefix. The browser checks use disposable copies, including both Waterfront tours with Bridge added and both language configurations for City walks.

For a quick check without a browser, use the built CLI to inspect and validate all four source directories.

```sh
npm run build
node --test tests/examples/reports.test.mjs
```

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
