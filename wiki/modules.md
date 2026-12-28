# Modules and templates

[Wiki index](README.md) · [Declare the site](#declare-the-site) · [Customize a template](#customize-a-template)

## Declare the site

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

## Organize content

Use the folders below under a source such as `src/`. A bracketed folder groups items by filename. A numbered folder adds one item to the named module.

| Inside a source folder | Effect |
| --- | --- |
| `introduction/data.yaml` | Set fields such as `title`, `eyebrow`, `description` and `body`. Place images alongside. |
| `[plants]/data.yaml` | Title and description for the collection. |
| `[plants]/lettuce.yaml`, `[plants]/lettuce.svg` | One item with a cover. The card links to `#plants.lettuce`. |
| `[plants]/tomato/` inside `season` | Add an album to the tomato record. The matching cover comes first, followed by the images in filename order. |
| `notes_1/data.yaml`, `notes_2/data.yaml` | Explicit numbered items within notes, ordered numerically. |
| `mod_plants/index.astro`, `card.astro`, `body.astro` | The index filters crops by sunlight, the card previews each crop and the body shows planting advice. Remove one file to restore its standard view. |
| `styling_global/*.css` | Site-wide rules. |
| `styling_plants/*.css` | Rules scoped to the plants section. Use `:scope` for the section itself. |
| `plants_mobile/` | Reserved placeholder. Its contents have no effect in this release. |

## Customize a template

Use `std/hero`, `std/article` or `std/contact` for scrolling sections. Use `std/gallery` or `std/carousel` for collections. A collection renders an index of cards and the corresponding bodies. A `std/modal` card opens a dialog and falls back to a native disclosure without JavaScript. Contact fields include `email` and `phone`.

To change just the plant cards, edit [`mod_plants/card.astro`](../examples/gallery/src/mod_plants/card.astro). Remove that file to use the built-in card while keeping the custom filter and planting advice.

A local `index.astro`, `card.astro` or `body.astro` in `mod_<id>/` overrides the matching part. The index receives `items` and renders the cards through `<slot />`. Views receive `module`, `data`, `images` and, for items, `item`. Linked items also receive `href`. Use `template: local` to supply your own `card.astro`.

### Link from a custom view

Automatic pages also pass `hrefFor` to custom views. Use the module ID to find a section. Add an item ID to find a non-modal body. The result includes the deployment base and current language. Unknown destinations fail the build. For example, a [City walks](../examples/walks) view can link to the harbor item.

```astro
---
const { hrefFor } = Astro.props
---
<a href={hrefFor('gallery', 'harbor')}>The harbor</a>
```

For built-in actions, [set the destination in YAML](navigation.md#link-to-a-section-or-an-item). If your Astro project owns its routes, [supply the destination in the host page](astro.md#resolve-an-action-in-a-host-page).
