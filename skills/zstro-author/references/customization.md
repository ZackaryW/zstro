# Customizing a module

Start with the existing template. Built-in sections include `std/hero`, `std/article` and `std/contact`. Collections can use `std/gallery` or `std/carousel`. Use `std/modal` for a disclosure that opens as a dialog with JavaScript.

Choose `std/code` for selectable source. For one block, declare `installation: std/code` under `modules` and put the example in `src/installation/data.yaml`. A single image with nonblank `alt` opens at full size from the standard code view. Match a collection image to its record by filename. For several blocks, declare `snippets: std/code`, add records under `src/[snippets]/` and list `snippets[]` on the guide page. Each example requires a string `code`. Use a YAML `|-` block to preserve line breaks without a trailing newline. Add `title`, `description`, a `language` label or a link with `href` and `label` as needed. Check that copying a later block returns just its source and that readers can select text without scripting.

For styling, check `styling_global/` and `styling_<id>/` inside the declared sources. In module CSS use `:scope` to target the section. The `<id>_mobile/` folder is reserved. Use CSS media queries for responsive layouts.

For markup or behavior, check the module's `overrides` across all sources. Override only the needed part in `mod_<id>/`.

| File | Responsibility |
| --- | --- |
| `index.astro` | Collection heading and controls. Read `items` and render the supplied cards with `<slot />`. |
| `card.astro` | Section content or item preview. Zstro wraps gallery previews in links and dialog previews in summaries. Avoid nested controls. |
| `body.astro` | Expanded item details or dialog content. Preserve framework navigation around the body. |

Views receive `module`, localized `data`, and `images` through `Astro.props`. Item previews and bodies also have `item`, and linked previews have `href`. Check for an absent image before using the first one. A fully local module uses `template: local` and requires `card.astro`.

To reuse records in an automatic view, read `Astro.props.itemsFor('gallery')`. Treat the returned records as read-only. Each keeps its source module's localized data, image URLs and order. Link to a body with `hrefFor('gallery', item.id)`. Empty modules return an empty list. Unknown modules fail at build time. A host with its own routes can read `plans[lang].modules.gallery.items` and choose its own URLs.

Inspecting a site reads filenames without executing components. Build and exercise any changed view, including keyboard navigation for controls and dismissal of dialogs.

## Render a record as a section

Check `pages` in the inspection report. In the default Waterfront walks build, home features `stops[harbor]@default`, tour expands `stops[]@default` and guide uses the whole `stops` gallery. On automatic pages with explicit lists, read `Astro.props.placement` to identify the page, source selector, module and selected item. A whole module has `placement.item === null`. A tree-based site omits `placement`.

For a selected record the card receives its data, images and warnings on `module`. Its module ID stays `stops`, `module.items` is empty and `Astro.props.item` is undefined. Use `itemsFor('stops')` for the full inventory. Keep the outer section’s `placement.anchor` unique. Derive control IDs from `Astro.props.id`, for example `id + '-details'`. The source `placement.index` is shared by every record from the same expansion.

Automatic links include the active language and base. Choose a published target before editing a link.

- `hrefFor('stops')` links to the one whole gallery on guide.
- `hrefFor('stops', 'harbor', 'tour')` selects Harbor on tour. Its third argument is the destination page ID. Without it, the home, tour and guide copies make this link ambiguous.
- `hrefFor('contact', undefined, 'home')` selects the whole contact section on home.

With `routes: false`, read `plan.pages?.tour?.sections` or the matching localized plan. For each placement, use `plan.modules[placement.module]` and look up `placement.item` by exact ID when present. Pass the selected content and placement to `templates[placement.module].card`. The host chooses URLs and supplies `hrefFor(moduleId, itemId, pageId)` for named actions. Check the host build and its actual links. See the [Astro example](https://github.com/ZackaryW/zstro/blob/main/wiki/astro.md#render-a-tour-at-a-custom-url).

## Load images and sections independently

Read `loading` in `zstro.yaml`. The defaults are `images: auto` and `modules: eager`. In standard views, `auto` loads the first hero image eagerly and marks other images lazy. Use `lazy` or `eager` to set image hints explicitly. On automatic pages, `modules: lazy` defers a whole section. Each module overrides only the fields it sets.

```yaml
loading: { images: lazy, modules: lazy }
modules:
  welcome: { template: std/hero, loading: { modules: eager } }
  gallery: std/gallery
```

Here Welcome renders inline with lazy images. Gallery loads as the reader approaches. With `gallery[]`, each record loads independently. On localized sites, add `ui.retry` to the shared dictionary. Test a failed request and retry in the active language. Follow a deferred record’s native link without scripting and verify its return link reaches the same page and section.

Zstro reserves known image dimensions and preloads the first eager image of a leading inline standard hero. Test the loading colors under a slow connection. In custom views provide dimensions or an aspect ratio. Keep native images for automatic skeletons, use `data-zstro-skeleton="off"` for an exception, and set `--zstro-skeleton` and `--zstro-sheen` in site CSS. For host-owned routes include `zstro/AssetLoader.astro` once in the head. Limit its optional `preload` list to critical page assets and match responsive hints to the actual image.

In custom image views read `module.loading.images` and translate `auto` into a native hint for the image's role. Register interactive custom elements from an eager sibling's script. In `connectedCallback` query controls inside the instance and install handlers once. A one-time scan during page startup can miss a deferred section. Check the first visit, a direct item link and the no-script fallback.
