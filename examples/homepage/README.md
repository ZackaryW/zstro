# Zstro homepage

This is the project homepage and a working example. Run it from the repository root with Node.js 24 or later.

```sh
npm ci
npm run demo -- homepage
```

Keep the other examples alongside this directory. The [page declaration](zstro.yaml) defines the homepage and a separate documentation page. The homepage hero uses a local SVG, reserves its space and gets an automatic image preload. The directory uses the other sites’ illustrations, native lazy loading and Zstro placeholders.

Choose **Variants** and switch between `default` and `short`. The view reads [Waterfront’s declaration](../pages/zstro.yaml) and both plans during the build. Native radio buttons select the matching sections even without JavaScript. Try adding a stop to the Waterfront collection and rebuilding to see the full route change.

Open `/docs/` to compare each YAML example with a Chrome screenshot of its result. On phones the screenshot follows the code. Open any screenshot at full size, or follow **View source** for the complete YAML. The guide uses [`std/code`](../../wiki/modules.md#show-code-examples) for a single installation block and expands `snippets[]` into one section per record. Try copying a later example. Only its source goes to the clipboard. Without clipboard access, select the code manually.

The [Pages workflow](../../wiki/getting-started.md#publish-the-project-homepage) refreshes screenshots for each published release and manual site build. It leaves the checked-in images untouched.

To refresh your local preview, run `npm run capture:docs` from the repository root with Chrome installed. It builds a separate copy under `.work/docs-captures` and updates the eight PNGs beside their records in `src/[snippets]/`. Review the images and their `alt` descriptions, then rebuild the preview. Update [the capture list](../../scripts/capture-docs.mjs) when adding a new example.

Standalone cards open the example sources. Run `npm run preview:pages` for the combined static site with the guide and live destinations for all five editions.
