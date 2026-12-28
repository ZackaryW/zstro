# Customizing a module

Start with the existing template. Built-in sections include `std/hero`, `std/article` and `std/contact`. Collections can use `std/gallery` or `std/carousel`. Use `std/modal` for a disclosure that opens as a dialog with JavaScript.

For styling, check `styling_global/` and `styling_<id>/` inside the declared sources. In module CSS use `:scope` to target the section. The `<id>_mobile/` folder is reserved. Use CSS media queries for responsive layouts.

For markup or behavior, check the module's `overrides` across all sources. Override only the needed part in `mod_<id>/`.

| File | Responsibility |
| --- | --- |
| `index.astro` | Collection heading and controls. Read `items` and render the supplied cards with `<slot />`. |
| `card.astro` | Section content or item preview. Zstro wraps gallery previews in links and dialog previews in summaries. Avoid nested controls. |
| `body.astro` | Expanded item details or dialog content. Preserve framework navigation around the body. |

Views receive `module`, localized `data`, and `images` through `Astro.props`. Item views also have `item`, and linked items have `href`. On automatic pages, use `Astro.props.hrefFor('gallery')` for a section or `Astro.props.hrefFor('gallery', 'harbor')` for a body. These include the current locale and site base. Check for an absent image before using the first one. A fully local module uses `template: local` and requires `card.astro`.

To reuse records in an automatic view, read `Astro.props.itemsFor('gallery')`. Treat the returned records as read-only. Each keeps its source module's localized data, image URLs and order. Link to a body with `hrefFor('gallery', item.id)`. Empty modules return an empty list. Unknown modules fail at build time. A host with its own routes can read `plans[lang].modules.gallery.items` and choose its own URLs.

Inspecting a site reads filenames without executing components. Build and exercise any changed view, including keyboard navigation for controls and dismissal of dialogs.

## Load images and sections independently

Read `loading` in `zstro.yaml`. The defaults are `images: auto` and `modules: eager`. In standard views, `auto` loads the first hero image eagerly and marks other images lazy. Use `lazy` or `eager` to set image hints explicitly. On automatic pages, `modules: lazy` defers a whole section. Each module overrides only the fields it sets.

```yaml
loading: { images: lazy, modules: lazy }
modules:
  welcome: { template: std/hero, loading: { modules: eager } }
  gallery: std/gallery
```

Here Welcome renders inline with lazy images. Gallery loads as the reader approaches. On localized sites, add `ui.retry` to the shared dictionary. Test a failed request and retry in the active language.

In custom image views read `module.loading.images` and translate `auto` into a native hint for the image's role. Register interactive custom elements from an eager sibling's script. In `connectedCallback` query controls inside the instance and install handlers once. A one-time scan during page startup can miss a deferred section. Check the first visit, a direct item link and the no-script fallback.
