# Modules and collections

Use `roots` and `modules` from inspection to choose the owning module. A null `file` means no YAML record exists. An empty `sources` array is possible for a module with only a custom view. The same module can draw content from multiple declared sources.

## Add a section or child page

Declare the module under `modules` in `zstro.yaml`. Match the ID to a folder under one of the site's `sources`. For example, with source `src` these declarations put a hero on the homepage and link it to a gallery at `/places/` before any language or base prefix.

```yaml
modules:
  welcome: std/hero
  places: { template: std/gallery, parent: welcome }
```

Put the hero's text in `src/welcome/data.yaml` and collection-wide text in `src/[places]/data.yaml`. Root sections and sibling links follow declaration order. Use a simple ID such as `places`. Suffixes like `_1` and `_mobile` have special meanings.

## Add an item

- Match the existing convention. In a bracketed collection, pair `pier.yaml` and `pier.svg` by stem. For an album place additional images under `pier/`. The cover comes first, then album files in filename order.
- In a numbered collection use a sibling such as `tips_3/data.yaml` with its images alongside. The number identifies an item of `tips`. Only `tips` belongs in the module declarations.
- Keep IDs stable across translations. Check the ordered inventory before choosing a new ID. Numeric IDs sort first by number, then named IDs sort by identifier. Numbered folders normalize leading zeros. An eyebrow or date in a record does not control the sort.
- Avoid duplicate IDs across sources. Quote literal bracketed paths in shell commands. A record can include `title`, `description`, `body` and `alt`. Local views can consume extra fields.

## Worked example

In City walks, use `waterfront-clock` for Clock Tower so it follows `tram`. Add the record and a matching image under `src/[gallery]/`. Model the fields on the tram. Put the name and time in the shared dictionary, and the stop description, body and image text in the gallery dictionary for each language. Update the translated overview counts and the stop list in `src/map/data.yaml` with the same ID and supplied coordinates. Review directions that refer to the previous last stop. After building, check the fifth pin leads to `#gallery.waterfront-clock` in each language.
