# Zstro homepage

This is the project homepage and a working example. Run it from the repository root with Node.js 24 or later.

```sh
npm ci
npm run demo -- homepage
```

Keep the other examples alongside this directory. The [page declaration](zstro.yaml) arranges the standard hero and three local views in reading order. The hero uses a local SVG, reserves its space and gets an automatic image preload. The directory uses the other sites’ illustrations, native lazy loading and Zstro placeholders.

Choose **Variants** and switch between `default` and `short`. The view reads [Waterfront’s declaration](../pages/zstro.yaml) and both plans during the build. Native radio buttons select the matching sections even without JavaScript. Try adding a stop to the Waterfront collection and rebuilding to see the full route change.

Standalone cards open the example sources. Run `npm run preview:pages` for the combined static site with live destinations for all five editions. The quick start commands stay selectable if browser clipboard access is unavailable.
