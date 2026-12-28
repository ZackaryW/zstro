# Add a collection item

[Wiki index](README.md) · [CLI reference](cli.md)

Run `npx zstro ingest payload.json` from the site root to add one item from a local JSON file. The site decides which modules and fields the sender can supply. The CLI writes source files and leaves Git and deployment to the caller.

## Choose a destination

Create `src/[gallery]/` and use this `zstro.yaml` in an installed site.

```yaml
version: 1
sources: [src]
modules:
  gallery: std/gallery
ingest:
  modules:
    gallery:
      source: src
      fields: [title, body, alt, order]
```

Each approved module names an existing source and its bracketed folder. With no `ingest` block every destination is closed. Adding the block leaves normal inspection, validation and builds offline.

## Add a record

Save this as `payload.json` outside your content folders.

```json
{
  "module": "gallery",
  "id": "clock-tower",
  "data": { "order": 50, "title": "Clock Tower", "body": "Meet at the entrance." }
}
```

```sh
npx zstro ingest payload.json
npx zstro inspect --json
npx zstro check --json
npx zstro build
```

The first command reports `{"files":["src/[gallery]/clock-tower.yaml"]}`. Repeating identical content reports `{"files":[]}`. Check the item's ID, title and position in the built gallery. Edit existing content through the normal authoring workflow.

Use a lowercase slug with letters, digits and single hyphens. Names such as `data` and `locale` are reserved. The default payload version is 1. The CLI rejects unexpected keys, paths, conflicting records and fields outside the site's list. It validates the candidate in private temporary storage before writing. On failure review the error and retry with corrected input.

## Add translations

In a fresh copy of the example, enable English and French using the [localization guide](localization.md). Supply a title and body in both languages. Keep the optional integer order in `data`, or use `"data": {}` for an unranked translated item.

```json
{
  "version": 1,
  "module": "gallery",
  "id": "clock-tower",
  "data": { "order": 50 },
  "text": {
    "en": { "title": "Clock Tower", "body": "Meet at the entrance." },
    "fr": { "title": "Tour de l’horloge", "body": "Rendez-vous à l’entrée." }
  }
}
```

Run the same commands. The record contains placeholders. Its module dictionary holds the literal translations. A module with an existing dictionary keeps it in the same location, including when it belongs to a different source root. A new dictionary goes beside the YAML file. Confirm that `/en/#gallery.clock-tower` and `/fr/#gallery.clock-tower` display their respective titles. Review the changed paths before committing.
