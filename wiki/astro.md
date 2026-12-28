# Astro integration

[Wiki index](README.md) · [Explicit pages](#render-a-tour-at-a-custom-url) · [Named actions](#resolve-an-action-in-a-host-page) · [Language selection](#choose-a-language-in-a-host-page)

## Use inside Astro

Install the [Zstro package](getting-started.md#start-your-own-site) in your Astro project and [declare the site](modules.md#declare-the-site) at its root. Add the integration in `astro.config.mjs` to generate [pages](navigation.md) from explicit lists or a module tree.

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import { zstro } from 'zstro'

export default defineConfig({ integrations: [zstro()] })
```

For a host that already owns routing, use `zstro({ routes: false })`. Import `{ plan, templates }` from `virtual:zstro` in Astro frontmatter. For a tree, follow `plan.roots` and each module’s `children`. For explicit pages, follow `plan.pages`. The host supplies routes, navigation, markup and loading. Zstro injects no header, scroll tracking or deferred resources. For scripts outside Astro, `loadSite(root, { routes: false })` from `zstro/core` returns the same validated structure with filesystem paths.

## Render a tour at a custom URL

In [Waterfront walks](../examples/pages/zstro.yaml), `tour` lists `stops[]` followed by `contact`. To serve this list at `/itinerary/`, use the example’s declaration and sources in a host with automatic routes disabled. Save this as `src/pages/itinerary.astro`. The welcome card’s [Start at the harbor action](../examples/pages/src/welcome/data.yaml) uses the host URL.

```astro
---
import { plan, templates } from 'virtual:zstro'
const tour = plan.pages?.tour?.sections
if (!tour) throw new Error('Expected a tour page')
const welcome = plan.modules.welcome
const Welcome = templates.welcome.card
const hrefFor = (moduleId: string, itemId?: string, pageId?: string) => {
  const target = tour.find(p =>
    p.page === pageId && p.module === moduleId && p.item === (itemId ?? null))
  if (!target) throw new Error('Expected a section on tour')
  return '/itinerary/#' + encodeURIComponent(target.anchor)
}
---
<main>
  <Welcome module={welcome} data={welcome.data} images={welcome.images} {hrefFor} />
  {tour.map(placement => {
    const source = plan.modules[placement.module]
    const record = placement.item === null ? source : source.items.find(i => i.id === placement.item)!
    const mod = { ...source, data: record.data, images: record.images, warnings: record.warnings, items: [] }
    const Card = templates[source.id].card
    return (
      <section id={placement.anchor} data-zstro-module={source.id}>
        <Card id={placement.anchor} module={mod} data={mod.data} images={mod.images} {placement} {hrefFor} />
      </section>
    )
  })}
</main>
```

Open `/itinerary/` and follow **Start at the harbor** to `/itinerary/#stops.harbor`. The cards show Harbor, Market and Walk with us in order. This example handles the tour’s single sections and its page-qualified action. For a whole gallery like `guide`, the host also decides how to render the index and item bodies.

### Read a placement

`SitePlan.pages` is optional and has type `Record<string, SitePage>`. Each `SitePage` has a `path: string` and ordered `sections: Placement[]`. These types are exported by `zstro/core`. A placement references the localized record in `plan.modules` or `plans[lang].modules`.

| Placement field | Type | First section on tour |
| --- | --- | --- |
| `page` | `string` | `tour` |
| `index` | `number` | `0`, the zero-based source list position shared by every stop in this expansion |
| `selector` | `string` | `stops[]` |
| `module` | `string` | `stops` |
| `item` | `string \| null` | `harbor`. A whole module has `null`. |
| `anchor` | `string` | `stops.harbor`, the raw DOM ID |
| `location` | `string` | `/tour/#stops.harbor`, the encoded automatic destination before base and language prefixes |

### Customize an automatic section

With automatic routes enabled, views on explicit pages receive `Astro.props.placement`. For `stops[harbor]` and each record in `stops[]`, the card receives the selected data and images as a full section. Its `module.id` remains `stops`, `module.items` is empty and `item` is undefined. Read the complete ordered collection with `itemsFor('stops')`. In a whole gallery the usual preview and body views still receive `item`.

Zstro already puts `placement.anchor` on the outer section. Derive distinct control IDs from `Astro.props.id`, for example `id + '-details'`. Tree views have no placement. Use `hrefFor('stops', 'harbor', 'tour')` to choose the tour copy and `hrefFor('contact', undefined, 'home')` to choose a whole section. Automatic links include the current base and locale. A missing or ambiguous target fails the build.

## Resolve an action in a host page

With `zstro({ routes: false })`, pass `hrefFor` to a standard card or body that renders a named action. Suppose `welcome` uses `std/hero` with the [potting guide action](navigation.md#link-to-a-section-or-an-item) in `src/welcome/data.yaml`, and your Astro site publishes `care` at `/handbook/pots/`. Declare both modules in `zstro.yaml`. In `src/pages/index.astro`, give the card that destination.

```astro
---
import { plan, templates } from 'virtual:zstro'
const welcome = plan.modules.welcome
const Card = templates.welcome.card
function hrefFor(moduleId: string) {
  if (moduleId === 'care') return '/handbook/pots/'
  throw new Error('Unknown destination ' + moduleId)
}
---
<Card module={welcome} data={welcome.data} images={welcome.images} hrefFor={hrefFor} />
```

The host supplies the page at `/handbook/pots/`. Zstro passes the module ID, optional item ID and optional destination page ID to `hrefFor`. For example, `href: { page: tour, module: stops, item: harbor }` calls `hrefFor('stops', 'harbor', 'tour')`. Omitting the resolver for a named action in a standard body fails the build. Literal links work without a resolver.

## Choose a language in a host page

With `zstro({ routes: false })`, Zstro supplies the plans and views. Your host owns the URLs, layout and language selection. This separate example uses the [City walks](../examples/walks) data and [locale settings](localization.md). Its welcome card has no named action. Save this as `src/pages/visite.astro` to render the French welcome card at `/visite/`.

```astro
---
import { plans, templates } from 'virtual:zstro'
const site = plans.fr
const welcome = site.modules.welcome
const Card = templates.welcome.card
---
<html lang={site.lang}>
  <head><title>{site.title}</title></head>
  <body><Card module={welcome} data={welcome.data} images={welcome.images} /></body>
</html>
```

The existing `plan` export still selects the default language. Use canonical tags such as `plans['pt-BR']` to access other languages. Each plan uses the same templates and image URLs. Outside Astro, import `loadSitePlans` from `zstro/core` and call `const { plan, plans } = loadSitePlans(root, { routes: false })` to get the same languages with local media paths.

## Add the language selector

With `routes: false`, you can omit `ui.languageMenu` if the host supplies its own navigation. To use the built-in selector, include that key and place the component wherever you want it. Pass the active plan and a URL for every declared language. This example uses the same three languages as City walks and places the selector on the French page without adding a site header.

```astro
---
import { plans } from 'virtual:zstro'
import LanguageSelector from 'zstro/LanguageSelector.astro'

const urls = { en: '/walks/', fr: '/visite/', 'pt-BR': '/passeios/' }
---
<LanguageSelector plan={plans.fr} urls={urls} />
```
