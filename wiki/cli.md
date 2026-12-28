# CLI reference

[Wiki index](README.md) · [Inspect a site](#inspect-a-site-before-editing) · [Check a site](#check-a-site-as-json)

Use `npx zstro` in an [installed site](getting-started.md#start-your-own-site). In the Zstro repository, run `npm run build` first and use `node dist/cli.js` with a demo directory.

| Command | Purpose |
| --- | --- |
| `npx zstro inspect [directory] --json` | Find source files, overrides, items and navigation targets. |
| `npx zstro check [directory] [--json]` | Validate site data, named actions and translations. |
| `npx zstro dev [directory] [--port 4321]` | Preview the site with live translation warnings. |
| `npx zstro build [directory] [--debug]` | Generate static pages. Use `--debug` to inspect [translation warnings](localization.md#inspect-missing-translations) in the output. |
| `npx zstro ingest payload.json` | [Add one item](#ingest-a-collection-item) to an approved collection. |
| `npx zstro gitops-install` | [Create a GitHub Actions workflow](#install-github-actions) for review. |

Omit the directory to use the current folder. `inspect` and `check` are read-only. They validate the inputs without executing custom views. Build the site to exercise those views.

## Build two variants

For a site with `variants`, add `--variant <id>` to `inspect`, `check`, `dev` or `build`. Omitting the flag selects the required `default` entry. Names are case-sensitive, start with an ASCII letter and can include letters, digits, underscores and hyphens. Two names cannot differ only in case. Sites without variants use the original commands and reject explicit selection.

In [Waterfront walks](../examples/pages/zstro.yaml), `contact@default` includes a whole section only on the default homepage. On the tour, `stops[]@default` expands the collection for the full walk and `stops[harbor]@short` selects one stop for the short walk. Unqualified entries appear in both. Each build keeps the same paths.

From a clean checkout after `npm ci` and `npm run build`, run these commands. Stop each preview with Ctrl+C before continuing. The copy commands use Node and assume fresh destination directories.

```sh
node dist/cli.js dev examples/pages
node dist/cli.js inspect examples/pages --json
node dist/cli.js check examples/pages --json
node dist/cli.js build examples/pages
node -e "require('node:fs').cpSync('examples/pages/dist', '.work/full', {recursive:true})"

node dist/cli.js dev examples/pages --variant short
node dist/cli.js inspect examples/pages --json --variant short
node dist/cli.js check examples/pages --json --variant short
node dist/cli.js build examples/pages --variant short
node -e "require('node:fs').cpSync('examples/pages/dist', '.work/short', {recursive:true})"
```

For [City walks](../examples/walks/zstro.yaml), compare `node dist/cli.js inspect examples/walks --json` with `node dist/cli.js inspect examples/walks --json --variant pocket`. The [locale subset](localization.md#publish-a-language-subset) changes `languages` and `defaultLanguage` while preserving the same source records.

Each standalone build replaces the previous `dist/`. Keep the saved sites separate. In Chrome, open **Start at the harbor**. The full tour includes Market. The short tour goes directly from Harbor to Contact. Both galleries list both stops. Excluding a placement leaves the record available to views and can leave its assets public. For custom URLs and output directories, [let the Astro host own the routes](astro.md#render-a-tour-at-a-custom-url).

Inspection adds `variant` and the ordered list `variants`. The inventory includes every record. Page sections reflect the selected build. Checking validates every declared build, so a broken link in short can block default. Read the diagnostic's `variant`, `file` and `field` when present.

## Ingest a collection item

From the site root, `npx zstro ingest payload.json` accepts one JSON file. The [site policy](publishing.md) selects the destination and permitted fields. A successful command prints `files` as a JSON array of changed paths relative to the site root. An identical replay returns an empty list. A failed submission exits unsuccessfully without installing a partial item.

## Inspect a site before editing

Run `npx zstro inspect --json` in an installed project. In this checkout, run `node dist/cli.js inspect examples/walks --json`. An invalid site returns the same diagnostics as a JSON check and no partial inventory.

On success, find editable files in `modules`. For [explicit pages](#inspect-explicit-pages), look at `pages.home.sections` for homepage order. Parent-based sites use `roots`. City walks lists `en`, `fr`, and `pt-BR` in `languages`, with `en` as `defaultLanguage`. The shared dictionary is `locale.yaml`. This excerpt from `modules.gallery` shows the first item.

```json
{
  "template": "std/carousel",
  "parent": "welcome",
  "children": ["map"],
  "navigation": { "section": "/welcome/#gallery", "open": "/welcome/gallery/#map", "entry": "map", "links": [] },
  "sources": ["src/[gallery]"],
  "file": "src/[gallery]/data.yaml",
  "translations": "src/[gallery]/locale.yaml",
  "overrides": { "index": "src/mod_gallery/index.astro" },
  "items": [
    { "id": "harbor", "order": 10, "file": "src/[gallery]/harbor.yaml", "images": ["src/[gallery]/harbor.svg"] }
  ]
}
```

Try `node dist/cli.js inspect examples/gallery --json` to see how multiple sources work. The plant guide draws from `src/[plants]` and `season/[plants]`. The tomato record lives in `season/[plants]/tomato.yaml`. Follow each item's `file` and ordered `images` paths. An image-only item has a null `file`. A null `translations` means that scope has no dictionary.

The `items` array follows display order. Only explicitly ranked records have an `order` field. For example, these entries show a ranked stop and an unranked image.

```json
[
  { "id": "clock-tower", "order": 15, "file": "src/[gallery]/clock-tower.yaml", "images": [] },
  { "id": "arch", "file": null, "images": ["src/[gallery]/arch.webp"] }
]
```

Use the [navigation fields](navigation.md#open-a-guide-in-the-middle) to distinguish a section’s address from the page it opens.

### Inspect explicit pages

After `npm run build`, try [Waterfront walks](../examples/pages) from the repository root. To check the [Bridge exercise](modules.md#add-bridge), substitute the path to your copy in all three commands.

```sh
node dist/cli.js inspect examples/pages --json
node dist/cli.js check examples/pages --json
node dist/cli.js build examples/pages
```

Read `pages.tour.path` and `pages.tour.sections` for the published order. In the original example, Market is the second section.

```json
{
  "page": "tour", "index": 0, "selector": "stops[]@default", "module": "stops",
  "item": "market", "anchor": "stops.market", "location": "/tour/#stops.market"
}
```

The zero-based `index` points to the selector in `zstro.yaml`. Every stop here comes from `pages.tour.0`. Match `item` to `modules.stops.items[].id` to find the YAML and images. A whole section has `item: null`. Locations omit the deployment base and locale.

With explicit pages, `roots` is empty. Inspection reports `navigation.section` only for a unique whole section. For Stops it is `/guide/#stops`. For Contact it is `null` because both home and tour include it. Compare the section lists with `dist/index.html`, `dist/tour/index.html` and `dist/guide/index.html` in the built site.

## Check a site as JSON

Run `npx zstro check --json` from the site root, or pass a directory before `--json`. In this checkout, use `node dist/cli.js check examples/walks --json`.

Read the single JSON object on stdout even when the command fails. Check `valid` and diagnostic `code` values. Message wording can change. Files are relative to the site root.

### Clean site

A complete site exits 0.

```json
{"schemaVersion":1,"valid":true,"warnings":[],"errors":[]}
```

### Invalid page selectors

In a copy of Waterfront walks, change `stops[harbor]@default` on home to `stops[harbr]@default`. Both JSON commands report `invalid_site` in `zstro.yaml` at `pages.home.1`. Restore the spelling and rerun the check. If two entries share an anchor, the error identifies both positions. For an ambiguous action, [choose its destination page](navigation.md#choose-a-destination-page).

### Missing translation

In a copy of [City walks](../examples/walks), remove the French `harbor` entry from `locale.yaml`. English supplies the missing title, so the check still exits 0.

```json
{
  "schemaVersion": 1,
  "valid": true,
  "warnings": [{
    "code": "missing_translation",
    "message": "Missing fr translation for harbor. Showing en. Field gallery / harbor / title in src/[gallery]/harbor.yaml.",
    "locale": "fr", "fallback": "en", "key": "harbor", "chain": ["harbor"],
    "module": "gallery", "item": "harbor",
    "file": "src/[gallery]/harbor.yaml", "field": "title"
  }],
  "errors": []
}
```

The file points to the use of the key. Restore `harbor: Le port` under `fr` in the shared dictionary and run the check again to clear the warning.

### Translation cycle

Change only the French value to `harbor: "{harbor}"`. This creates a cycle. The command exits 1.

```json
{
  "schemaVersion": 1,
  "valid": false,
  "warnings": [],
  "errors": [{
    "code": "translation_cycle",
    "message": "fr gallery / harbor / title in src/[gallery]/harbor.yaml: translation cycle harbor -> harbor",
    "locale": "fr", "key": "harbor", "chain": ["harbor", "harbor"],
    "module": "gallery", "item": "harbor",
    "file": "src/[gallery]/harbor.yaml", "field": "title"
  }]
}
```

Restore `harbor: Le port` under `fr` and rerun the check. Zstro reports the first error and keeps any earlier warnings in the report. Other error codes include `unresolved_translation`, `invalid_yaml`, `duplicate_item`, and `invalid_site`.

## Install GitHub Actions

Run `npx zstro gitops-install` in a site root to create `.github/workflows/zstro-ingest.yml` for review. The installer runs locally, preserves identical files and stops on conflicting files or symlinks. Follow the [repository setup](gitops.md) to configure access and dispatch a submission.
