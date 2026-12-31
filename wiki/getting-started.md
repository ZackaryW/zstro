# Getting started

[Wiki index](README.md) · [Start your own site](#start-your-own-site) · [CLI reference](cli.md)

Use Node.js 24 or newer. From the root of the Zstro repository, install the dependencies and start Kitchen garden.

```sh
npm ci
npm run demo
```

Open the address printed in your terminal. Stop the server with Ctrl+C before starting another demo on the same port.

## Explore the demos

### Project homepage

Run `npm run preview:pages` to build the [Zstro homepage](../examples/homepage) and all five editions together. Choose **Variants** and select **short**. Market replaces Harbor as the featured stop while Harbor remains the only stop on the tour. Open the edition, then follow **Start at the harbor** and compare the route with **Full guide**.

Follow the homepage link to `/docs/` for installation and [code examples](modules.md#show-code-examples). Compare the named link in the guide with **Start at the harbor** in the live demo.

Use `npm run demo -- homepage` to edit the homepage and documentation together. Its cards link to the source tree. Keep the three demo folders alongside the homepage so Zstro can read the illustrations, declarations and tour records.

For static hosting run `npm run build:pages`. Serve the contents of `.work/pages/` at the root. To mount under a path such as `/zstro/`, set the environment variable `PAGES_BASE_PATH` to `/zstro` before building. The host supplies that prefix. The output still starts with `index.html`. The package build in `dist/` stays separate.

| Directory | Live example |
| --- | --- |
| `docs/` | Zstro guide, served at `/zstro/docs/` under the project prefix above |
| `examples/gallery/` | Kitchen garden |
| `examples/walks/` | City walks in three languages |
| `examples/walks/pocket/` | French pocket edition |
| `examples/pages/` | Waterfront full tour |
| `examples/pages/short/` | Waterfront short tour |

### Publish the project homepage

The [Pages workflow](../.github/workflows/pages.yml) builds the tagged commit when a GitHub release is published, including a prerelease. To publish `main` without a release, choose **Actions → Zstro homepage → Run workflow** and select `main`. Branch pushes and pull requests skip the site build.

Select **Settings → Pages → Build and deployment → Source → GitHub Actions**. If the `github-pages` environment restricts deployments, allow `main` and trusted release tags. See [GitHub’s custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

#### Prepare a release

1. Move the new entries from `## [Unreleased]` in [CHANGELOG.md](../CHANGELOG.md) into one version section, such as `## [0.1.0]` or `## [0.1.0] - YYYY-MM-DD`. Use level-three headings for groups within the version.
2. Preview the release body from the repository root with `node scripts/release-notes.mjs v0.1.0`. Only the matching section is included. Missing, empty or duplicate sections stop the release.
3. Commit the changelog before tagging that revision. Push a new version tag such as `v0.1.0` or `0.1.0`. A tag such as `v0.2.0-rc.1` needs its own matching section and publishes a prerelease.

The [tag workflow](../.github/workflows/release.yml) uses `gh release create` with the built-in `GITHUB_TOKEN`. It skips existing releases and calls Pages directly after creation because [GitHub suppresses the follow-up release event](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow). Releases published through the GitHub interface trigger Pages independently.

#### Verify a deployment

Each run refreshes screenshots with `npm run capture:docs`, checks the examples in Chrome with `npm run test:examples` and runs `npm run build:pages` using the configured Pages path. Only `.work/pages/` is uploaded. Generated images stay in the runner’s checkout without a commit. Capture adds an extra build and browser session. [Standard GitHub-hosted runners are free for public repositories](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

If a check fails, the previous site stays live. After a release succeeds, use **Re-run failed jobs** to retry a failed Pages job for that tag. To publish a fix already merged into `main`, run the manual workflow. Follow the **github-pages** environment link to inspect the deployed site.

This repository workflow is separate from [the optional submission workflow](gitops.md) for content owners.

### Kitchen garden

Follow the arrow under **Grow a little green.** to `/introduction/#plants`, enter a planting date to estimate first picks, filter six crops by light and choose **Cherry tomato**. Compare the flower and fruit in its album, then open the care guide at `/introduction/plants/#care`. Back on the homepage, open any of the three questions at the potting bench.

- The [site declaration](../examples/gallery/zstro.yaml) combines two sources. The [seasonal crops](../examples/gallery/season) join the [main collection](../examples/gallery/src/%5Bplants%5D). Try changing `sources` to `[src]` in a copy. The guide drops from six crops to four. The filters and counts come from the remaining items.
- [Plant views](../examples/gallery/src/mod_plants) customize the index, card and body independently. [Scoped styles](../examples/gallery/src/styling_plants) belong to the guide. Remove those two folders in a copy to try the standard gallery with the same records.

### City walks

Run `npm run demo -- walks` for City walks. Pass options after the name, as in `npm run demo -- walks --port 4322`.

Follow the arrow under **Visit the museum** to `/en/welcome/#gallery`. Scroll up to set **Departure time** and see estimated arrivals or down through four stops in the fictional town of Bellavista. Select **The harbor**, switch to French and check that `#gallery.harbor` stays in the address. Follow the route map to another stop and open the travel tips on the homepage.

- [Shared translations](../examples/walks/locale.yaml) and the [gallery dictionary](../examples/walks/src/%5Bgallery%5D/locale.yaml) reuse a sentence with different destinations.
- The [map view](../examples/walks/src/mod_map) draws a route through the coordinates in each [gallery record](../examples/walks/src/%5Bgallery%5D/harbor.yaml). Open `/pt-br/welcome/gallery/#map` and select a pin to visit its stop. Try editing `market.time` under `pt-BR` in the shared dictionary. The map and carousel both use that value.

### Waterfront walks

Run `npm run demo -- pages` to see [explicit pages](modules.md#compose-pages-explicitly). On the homepage, choose **Start at the harbor** to open `/tour/#stops.harbor`. Select **Market** in the navigation. In a narrow window, press Home and End to see the address change to `#stops.harbor` and then `#contact`.

Stop the server and run `npm run demo -- pages --variant short`. Market replaces Harbor on the homepage. **Start at the harbor** opens the same tour address, where Harbor leads straight to **Walk with us**. Return home through the site title and choose **Waterfront gallery** at `/guide/#stops`. Both builds include the Market card there.

Try [adding Bridge](modules.md#add-bridge) to a copy with just `zstro.yaml` and `src/` from [the example](../examples/pages). Bridge joins the default tour and both galleries. See the [CLI guide](cli.md) to build each variant and keep both outputs.

## Build a static site

From the repository root, build the package, check the garden’s configuration, then generate its pages.

```sh
npm run build
node dist/cli.js check examples/gallery
node dist/cli.js build examples/gallery
```

The static site lands in `examples/gallery/dist/`. Substitute `examples/walks` for the multilingual example or `examples/pages` for Waterfront walks.

## Start your own site

1. Copy `zstro.yaml`, `src/`, and `season/` from [Kitchen garden](../examples/gallery) into an empty directory. Change the homepage title in `src/introduction/data.yaml`.
2. Run `npm pack` in the Zstro checkout. In your new site directory, install the resulting package with `npm install /path/to/zstro-0.1.0.tgz`. Use the actual path to the tarball that `npm pack` creates.
3. Run `npx zstro dev` in your site directory. Open the URL in the terminal and check your new title.

| Command | What it does |
| --- | --- |
| `npx zstro check` | Validate the site and its translations. |
| `npx zstro dev` | Start a local preview. Add `--port 4322` to choose a port. |
| `npx zstro build` | Write the static site to `dist/`. |

Each command accepts an optional site directory, for example `npx zstro check ./my-site`.

Deploy the contents of `dist/` to a static host. To edit the site, [organize your modules](modules.md) or [use the authoring skill](authoring.md).

## Verify

When a feature changes, update its runnable example and walkthrough in the same change. From the framework repository, check the examples first, then run the wider suites.

- `npm run test:examples` builds Zstro, checks all four examples and follows their links in Chrome. It tests the combined site at the root and under `/zstro/`. It adds Bridge in a temporary copy. For the reports alone, run `npm run build` and `node --test tests/examples/reports.test.mjs`.
- `npm test` builds the package and checks discovery, validation, translation and route helpers.
- `npm run test:integration` installs the tarball into temporary projects and runs local Chrome. Up to three test files run together so simultaneous installs and builds leave room for the preview server. The suite covers localization, deferred sections, [host-controlled routes](astro.md), content submissions and workflow installation.
