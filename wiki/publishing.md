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

## Add images

Under the existing `ingest` block in `zstro.yaml`, add this sibling of `modules` to enable the three sources. Keep only the sources and formats you need.

```yaml
  assets:
    sources: [embed, github-release, url]
    allowedHosts: [storage.example.com]
    maxSizeMB: 20
    formats: [webp, jpg, png]
```

Use an ordered `images` array in the JSON submission. The first image becomes the cover. Remaining images go in the item's album in array order. This example uses a small embedded image, a release asset and a placeholder HTTPS link.

```json
{
  "module": "gallery",
  "id": "clock-tower",
  "data": { "title": "Clock Tower", "alt": "Clock above the arch" },
  "images": [
    {
      "source": "embed",
      "base64": "UklGRjgAAABXRUJQVlA4ICwAAACwAQCdASoCAAIAAUAmJaACdLoABGaAAP75ni//PzP90/zv16/1XiDM9ZAAAA=="
    },
    { "source": "github-release", "assetId": 12345678 },
    { "source": "url", "url": "https://storage.example.com/arch.png?signature=example" }
  ]
}
```

For an offline test keep only the first image. To try all three, replace the release ID with the numeric ID of a JPEG release **asset** and supply a working PNG URL on an approved host. For a private release, set `GITHUB_REPOSITORY` to `owner/site` and provide read access in `GH_TOKEN` or `GITHUB_TOKEN` through the local environment. Zstro derives the repository from this trusted context.

In the example, the gallery receives `clock-tower.webp`, `clock-tower/01.jpg` and `clock-tower/02.png`. The CLI detects formats from bytes. Build and inspect the resulting local files after removing the temporary payload.

### Check before submitting

- `embed` takes standard padded Base64 without a data URI prefix. Count the encoded payload toward any workflow input limit.
- `github-release` accepts a positive numeric asset ID in the selected repository. Read credentials are sent only to the GitHub API. An authorized release redirect receives no token.
- `url` accepts a direct HTTPS link to an exact host in `allowedHosts`. Wildcards, third-party redirects, non-public addresses and custom ports are rejected. Keep signed URLs private and give them enough time to survive the workflow queue.

The per-image `maxSizeMB` limit uses decimal megabytes of file bytes. The supported formats are `webp`, `jpg` and `png`. A download has a 30-second deadline and the decoder limits each input to 40 million pixels. An expired URL or invalid image stops the whole submission. Correct it and retry. After acceptance, rebuild from the saved files even if the links have expired.

Keep the original payload out of source control. Avoid putting private access details into text fields. Images included in a published site can be viewed by its readers.
