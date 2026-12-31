# Modules and templates

[Wiki index](README.md) · [Declare the site](#declare-the-site) · [Compose pages explicitly](#compose-pages-explicitly) · [Customize a template](#customize-a-template)

## Declare the site

Use `parent` when each module belongs in one place and can open a guide to its children. Use [`pages`](#compose-pages-explicitly) to choose each page's sections independently or feature the same record in several places.

[Kitchen garden](../examples/gallery) declares its page structure in [`zstro.yaml`](../examples/gallery/zstro.yaml). Zstro discovers content in both listed folders. The same declaration works with just YAML and images.

```yaml
version: 1
title: The kitchen garden
lang: en
sources: [src, season]
modules:
  introduction: { template: std/hero, entry: plants }
  plants: { template: std/gallery, parent: introduction, entry: care }
  care: { template: std/article, parent: plants }
  notes: std/modal
  contact: std/contact
```

A module with a missing or null parent is a section on the homepage. Declaration order controls section order. Introduction opens `/introduction/` with Plants as its only section. Plants opens `/introduction/plants/` with Care as its only section. Module names are independent of templates. See [navigation and actions](navigation.md) for sibling order, entry points and links.

## Compose pages explicitly

[Waterfront walks](../examples/pages/zstro.yaml) uses the same [records and images](../examples/pages/src/%5Bstops%5D) three ways.

```yaml
version: 1
title: Waterfront walks
sources: [src]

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

modules:
  welcome: { template: std/hero, links: [stops] }
  stops: std/gallery
  contact: std/contact
```

If you declare `variants`, include `default`. Zstro selects it when you omit the build choice. Append one exact `@name` to a selector to include it only in that build. Entries without a suffix appear in every build.

| Page | `default` | `short` |
| --- | --- | --- |
| `/` | Welcome, Harbor, Contact | Welcome, Market |
| `/tour/` | Harbor, Market, Contact | Harbor, Contact |
| `/guide/` | Full gallery | Full gallery |

`stops[harbor]` selects one complete section. `stops[]` expands to one section per stop in [collection order](#order-a-collection). The bare `stops` renders one gallery with links to details such as `/guide/#stops.harbor`. A page stays available even if every entry is excluded or expands to zero sections.

Declare `home` for `/`. Each other page ID gives a path such as `/tour/`. Start IDs with an ASCII letter and use letters, digits, underscores or hyphens. Avoid names that differ only in case. List sections in reading order. In a YAML flow list, quote bracketed selectors as in `tour: ["stops[]", contact]`. Select records by their exact ID, including any spaces.

With `pages`, omit `parent` and `entry` from every module. Only listed sections appear. You can reuse a record across pages. On one page, give each generated anchor a single owner. For example, placing `stops` beside `stops[harbor]` would create `#stops.harbor` twice.

### Add Bridge

In a copy of the example, save this as `src/[stops]/bridge.yaml` and put a matching illustration in `src/[stops]/bridge.svg`.

```yaml
order: 20
title: Bridge
alt: A stone arch crosses the canal.
```

For a quick test, use this illustration for `bridge.svg`.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60">
  <path fill="#58afa5" d="M0 0h90v60H0z"/>
  <path fill="#ffdfad" d="M0 7h90v36H74a29 29 0 0 0-58 0H0Z"/>
</svg>
```

Leave `zstro.yaml` unchanged. [Inspect and build](cli.md) each variant of the copy. In `default`, verify Harbor (10), Bridge (20) and Market (30) on the tour. Open `/tour/#stops.bridge` and check the illustration. The `short` tour still has only Harbor before Contact. Both galleries gain Bridge as the second card at `/guide/#stops.bridge`. The homepages keep their original featured stops.

## Organize content

Use the folders below under a source such as `src/`. A bracketed folder groups items by filename. A numbered folder adds one item to the named module.

| Inside a source folder | Effect |
| --- | --- |
| `introduction/data.yaml` | Set fields such as `title`, `eyebrow`, `description` and `body`. Place images alongside. |
| `[plants]/data.yaml` | Title and description for the collection. |
| `[plants]/lettuce.yaml`, `[plants]/lettuce.svg` | One item with a cover. The card links to `#plants.lettuce`. |
| `[plants]/tomato/` inside `season` | Add an album to the tomato record. The matching cover comes first, followed by the images in filename order. |
| `notes_1/data.yaml`, `notes_2/data.yaml` | Explicit numbered items within notes, ordered numerically by default. |
| `mod_plants/index.astro`, `card.astro`, `body.astro` | The index filters crops by sunlight, the card previews each crop and the body shows planting advice. Remove one file to restore its standard view. |
| `styling_global/*.css` | Site-wide rules. |
| `styling_plants/*.css` | Rules scoped to the plants section. Use `:scope` for the section itself. |
| `plants_mobile/` | Reserved placeholder. Its contents have no effect in this release. |

## Order a collection

In City walks, Harbor, Market, Observatory and Tram have `order` values of 10, 20, 30 and 40. Add a fifth stop in `src/[gallery]/clock-tower.yaml` with `order: 50`. Change just that field to `order: 15` to move it between Harbor and Market. Its filename, images and `#gallery.clock-tower` link stay the same in every language.

Use a signed safe integer at the top level of a named YAML record or a numbered folder's `data.yaml`. Smaller numbers come first. Equal ranks use numeric IDs first, then names. Items without a rank follow in the same ID order. For example, an image-only `arch.webp` follows the five ranked stops even though its name starts with A.

The item key `order` is reserved. Move unrelated values to a nested field such as `metadata.order`. An `order` value in the module's own `data.yaml` has no effect on item order.

## Show code examples

The [project guide](../examples/homepage/zstro.yaml) uses `installation: std/code` for one block and `snippets: std/code` for a collection. The `docs` page lists `snippets[]` followed by `installation`. Each record becomes a separate section in [collection order](#order-a-collection).

To show a result beside a code sample, add one image and describe the output in `alt`. In a collection, pair files by name, as in [pages.yaml](../examples/homepage/src/%5Bsnippets%5D/pages.yaml) and [pages.png](../examples/homepage/src/%5Bsnippets%5D/pages.png). With one image and a nonblank description, readers can open the full image without JavaScript.

To try it in a checkout, save this as `examples/homepage/src/[snippets]/check.yaml`.

```yaml
title: Check the homepage
description: Run these commands from the Zstro repository root.
language: sh
code: |-
  npm run build
  node dist/cli.js check examples/homepage
```

Run `npm run demo -- homepage` from the repository root and open `/docs/#snippets.check`. Copy the two lines or select them manually. Long lines scroll inside the block. The YAML indicator `|-` keeps line breaks and strips the final newline.

Each example needs a string `code`. The title, description and language label are optional. Add `href` and `label` to [link to a result](navigation.md#link-to-a-section-or-an-item). For a single block, put the same fields in the module’s `data.yaml`. Even on a localized site, braces and markup in `code` appear literally.

## Customize a template

Use `std/hero`, `std/article` or `std/contact` for scrolling sections. Use `std/gallery` or `std/carousel` for collections. A collection renders an index of cards and the corresponding bodies. A `std/modal` card opens a dialog and falls back to a native disclosure without JavaScript. Contact fields include `email` and `phone`.

To change just the plant cards, edit [`mod_plants/card.astro`](../examples/gallery/src/mod_plants/card.astro). Remove that file to use the built-in card while keeping the custom filter and planting advice.

A local `index.astro`, `card.astro` or `body.astro` in `mod_<id>/` overrides the matching part. The index receives `items` and renders the cards through `<slot />`. Views receive `module`, `data`, `images` and, for items, `item`. Linked items also receive `href`. Use `template: local` to supply your own `card.astro`.

Each selected record uses the module's single-section view with that record's `data` and `images`. Its `module.items` is empty and `item` is absent. A selected modal keeps its trigger and disclosure. Use `itemsFor` to access the full collection. See [how to customize a section and render the tour in an Astro host](astro.md#render-a-tour-at-a-custom-url).

### Use a collection in another module

On automatic pages a custom index, card or body can read another module's localized items at build time. For example, a City walks map can list the gallery stops in order.

```astro
---
const { itemsFor, hrefFor } = Astro.props
const stops = itemsFor('gallery')
---
{stops.map(stop => <a href={hrefFor('gallery', stop.id)}>{stop.data.title}</a>)}
```

Treat the result as read-only. Each item has its original `id`, resolved `data` and `images`, plus any translation warnings. The collection uses the source module's translations. An empty module gives `[]`. A misspelled module fails the build. Run a build after editing views because inspection reads only the declarations and files.

### Link from a custom view

Automatic pages also pass `hrefFor` to custom views. Use the module ID to find a section. Add an item ID to find a non-modal body. The result includes the deployment base and current language. Unknown destinations fail the build. For example, a [City walks](../examples/walks) view can link to the harbor item.

```astro
---
const { hrefFor } = Astro.props
---
<a href={hrefFor('gallery', 'harbor')}>The harbor</a>
```

For built-in actions, [set the destination in YAML](navigation.md#link-to-a-section-or-an-item). If your Astro project owns its routes, [supply the destination in the host page](astro.md#resolve-an-action-in-a-host-page).

## Choose when to load images and sections

By default a page includes every section. Standard views request the first hero image eagerly and mark other images lazy. Leave out `loading` to keep these defaults.

```yaml
version: 1
sources: [src]
loading: { images: lazy, modules: lazy }
modules:
  welcome: { template: std/hero, loading: { modules: eager } }
  gallery: std/gallery
  technology: { template: std/article, loading: { images: eager } }
```

Welcome is inline with lazy images. Gallery inherits both lazy settings. Technology downloads as a section and requests its images eagerly once mounted. Each field follows the module override, the site value, then the default. Parents organize navigation and pass no settings to children.

Use `images: auto` for the standard hero rule or `lazy` and `eager` for explicit native image hints. Use `modules: eager` for inline sections or `lazy` to defer a whole section. Browsers honor the image hints even with JavaScript disabled.

### Show progress while images arrive

Zstro reserves space for standard images using their intrinsic width and height, including camera orientation, when the source file provides them. If a page starts with an inline standard hero, Zstro preloads its first eager image at high priority. Deferred sections, custom hero cards, and heroes with lazy images get no automatic preload. This keeps the rest of a gallery from competing with the cover.

An automatic page shows a skeleton in each pending image slot and while fetching a deferred section. The original links and text remain usable. Images inserted later by custom views also participate. On load or failure the browser resumes the normal image styling. The brief highlight stays still for visitors who request reduced motion. With scripting off, browsers display the native images and fallback links.

Set the colors in your global or module CSS. [Waterfront walks](../examples/pages/src/styling_global/loading.css) uses the colors of the bay.

```css
.zstro {
  --zstro-skeleton: #d4e7e5;
  --zstro-sheen: #f2f6ed;
}
```

For custom images, set `width` and `height` or a CSS aspect ratio to reserve the right space. Add `data-zstro-skeleton="off"` on an individual `img` to keep its own loading treatment. For host-owned routes, [add the loader in the page head](astro.md#preload-assets-in-a-host-page).

Custom views receive the effective image choice on `module.loading.images`. For example, a custom thumbnail can default to lazy loading.

```astro
---
const { module: mod, images, data } = Astro.props
const loading = mod.loading.images === 'auto' ? 'lazy' : mod.loading.images
---
{images[0] && <img src={images[0]} alt={data.alt ?? ''} loading={loading} />}
```

### Register controls before a section arrives

An eager sibling can register a custom element in its Astro script. In `mod_overview/card.astro` put this script alongside the overview markup.

```astro
<script>
  customElements.define('route-step', class extends HTMLElement {
    connectedCallback() {
      const control = this.querySelector('button')
      if (control) control.onclick = () => this.toggleAttribute('data-active')
    }
  })
</script>
```

Use `<route-step><button type="button">Choose</button></route-step>` in the deferred view. Each instance connects when inserted. Keep links and disclosures usable without scripting. Scripts in a downloaded section are never replayed. Try the direct item address in a fresh tab and test the control again after scrolling away and back.
