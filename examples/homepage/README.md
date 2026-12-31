# Zstro homepage

This is the project homepage and a working example. Run it from the repository root with Node.js 24 or later.

```sh
npm ci
npm run demo -- homepage
```

Keep the other examples alongside this directory. The [page declaration](zstro.yaml) defines the homepage and a separate documentation page. The homepage hero uses a local SVG, reserves its space and gets an automatic image preload. The directory uses the other sites’ illustrations, native lazy loading and Zstro placeholders.

Choose **Variants** and switch between `default` and `short`. The view reads [Waterfront’s declaration](../pages/zstro.yaml) and both plans during the build. Native radio buttons select the matching sections even without JavaScript. Try adding a stop to the Waterfront collection and rebuilding to see the full route change.

Open `/docs/` for setup commands and examples of page order, standard templates, collections, named links, localization and variants. The guide uses [`std/code`](../../wiki/modules.md#show-code-examples) for a single installation block and expands `snippets[]` into one section per record. Try copying a later example. Only its source goes to the clipboard. Without clipboard access, select the code manually.

Standalone cards open the example sources. Run `npm run preview:pages` for the combined static site with the guide and live destinations for all five editions.
