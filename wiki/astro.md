# Astro integration

[Wiki index](README.md) · [Named actions](#resolve-an-action-in-a-host-page) · [Language selection](#choose-a-language-in-a-host-page)

## Use inside Astro

Install the [Zstro package](getting-started.md#start-your-own-site) in your Astro project and [declare the site](modules.md#declare-the-site) at its root. Add the integration in `astro.config.mjs` to generate [pages from your module tree](navigation.md).

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import { zstro } from 'zstro'

export default defineConfig({ integrations: [zstro()] })
```

For a host that already owns routing, use `zstro({ routes: false })`. Import `{ plan, templates }` from `virtual:zstro` in Astro frontmatter. Use `plan.roots` and each module’s `children` to compose the layout. Render `templates[id].card` with the props your view expects. For scripts outside Astro, `loadSite(root)` from `zstro/core` returns the same validated structure with filesystem paths.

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

The host supplies the page at `/handbook/pots/`. When an action names an item, `hrefFor` receives its ID as the second argument. Omitting the resolver for a named action in a standard body fails the build. Literal links work without a resolver.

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

The existing `plan` export still selects the default language. Use canonical tags such as `plans['pt-BR']` to access other languages. Each plan uses the same templates and image URLs. Outside Astro, import `loadSitePlans` from `zstro/core` and call `const { plan, plans } = loadSitePlans(root)` to get the same languages with local media paths.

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
