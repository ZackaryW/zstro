# Navigation and actions

[Wiki index](README.md) · [Named actions](#link-to-a-section-or-an-item) · [Scrolling](#scroll-between-sections) · [Update old links](#update-links-after-the-routing-change)

On [explicit pages](modules.md#compose-pages-explicitly), each appearance of a module or record has its own address. [Choose a destination page](#choose-a-destination-page) if a target appears more than once.

In a parent-based site each module has one section address. If it has children, its primary action opens a second document containing those children. Use `entry` to choose where the reader lands, `links` for shortcuts and `href` for an action in a content record.

## Open a guide in the middle

Children appear in declaration order. Try this `zstro.yaml` with an empty `src/` directory.

```yaml
version: 1
sources: [src]
modules:
  welcome: std/hero
  guide:
    template: std/article
    entry: stops
    links: [overview, stops, tips]
  overview: { template: std/article, parent: guide }
  stops: { template: std/gallery, parent: guide }
  tips: { template: std/modal, parent: guide }
  map: { template: std/article, parent: stops }
  contact: { template: std/contact, links: [stops] }
```

| Document | Sections in order | Where a section opens its children |
| --- | --- | --- |
| `/` | welcome, guide, contact | Guide opens `/guide/#stops` |
| `/guide/` | overview, stops, tips | Stops opens `/guide/stops/` |
| `/guide/stops/` | map | Map has no children |

Set `entry` to one direct child. Leave it out to start at the top. The `links` list can point to any module by ID, even in another branch. For example, the link from Contact to Stops lands on `/guide/#stops`. Only the primary action on Stops opens the map document. Unknown targets, repeated links and an entry outside the direct children fail validation.

Use the [CLI](cli.md#inspect-a-site-before-editing) to inspect the site with `npx zstro inspect --json`. The `modules.guide.navigation` object describes its location and destinations before the deployment base and locale prefixes.

```json
{
  "section": "/#guide",
  "open": "/guide/#stops",
  "entry": "stops",
  "links": ["overview", "stops", "tips"]
}
```

Leaves have `open: null`. Modules without an entry or explicit links report `entry: null` and `links: []`.

## Link to a section or an item

Use `npx zstro inspect --json` to find the module ID and its `items[].id` values. In a module or item YAML file, pair the action label with a destination. For example, a [Kitchen garden note](../examples/gallery/src/notes_3/data.yaml) can link to the potting guide.

```yaml
label: Read the potting guide
href: { module: care }
```

To open a particular plant profile, add its item ID.

```yaml
label: View tomato
href: { module: plants, item: tomato }
```

Keep the IDs literal across languages. Quote numbered IDs such as `"2"`. You can link to a modal section like `notes`. Individual dialogs have no body anchor.

Run `npx zstro check --json` after editing. If you remove the tomato record and its images, the second example reports `invalid_site` at `href.item` in the file containing the action. Restore the item or update the ID, then run the check again.

Use a string for a literal URL such as `https://example.org/`. `check` validates named destinations only. Verify literal URLs separately in the built site. Zstro reserves the mapping form of a record’s top-level `href` for actions. Keep unrelated fields under a separate key such as `metadata`.

On automatic pages, Zstro includes the deployment base and current language. For a gallery under Welcome, `href: { module: gallery, item: "港 2" }` on a French page under `/tour/` becomes `/tour/fr/welcome/#gallery.%E6%B8%AF~2`. Supply the original ID and let Zstro encode it. The action is an ordinary link that works without JavaScript.

## Choose a destination page

In [Waterfront walks](../examples/pages), both builds publish Harbor on the tour at `/tour/#stops.harbor` and in the gallery at `/guide/#stops.harbor`. Only `default` also features it at `/#stops.harbor`. The shared [welcome record](../examples/pages/src/welcome/data.yaml) picks the tour explicitly.

```yaml
label: Start at the harbor
href: { page: tour, module: stops, item: harbor }
```

In a custom view the equivalent call is `hrefFor('stops', 'harbor', 'tour')`. To reach Contact in both builds, use `href: { page: tour, module: contact }` or `hrefFor('contact', undefined, 'tour')`. The `links` list accepts only module IDs with one whole section. Here `links: [stops]` opens `/guide/#stops`.

Zstro checks every declared variant. Changing the welcome action to `item: market` fails for `short` because Market is absent from its tour. Its gallery entry cannot satisfy a link to `page: tour`. A source and its target can both be exclusive to one build, but every reference must still name existing modules, records and pages.

Omit `page` when there is a single destination. If a check reports ambiguity, choose one of the candidate pages. A record must be published there as a section or an indexed body. A selected modal such as `notes[2]` has a section address. Its dialog opens only when the reader activates the trigger. [Astro hosts](astro.md#resolve-an-action-in-a-host-page) can supply their own URLs.

## Move the potting guide

Try this in a [copy of Kitchen garden](getting-started.md#start-your-own-site). In `src/notes_2/data.yaml`, **Compare crops** targets `plants`. In `src/notes_3/data.yaml`, **Read the potting guide** targets `care`. The action in `src/care/data.yaml` returns to `notes`.

1. In `zstro.yaml`, change `parent: plants` to `parent: introduction` under `care` and remove `entry: care` from `plants`. Care and Plants now share a parent. Leave all three actions unchanged.
2. Run `npx zstro check --json` and `npx zstro inspect --json` from the copy. Look for `modules.care.navigation.section` to change from `/introduction/plants/#care` to `/introduction/#care`.
3. Run `npx zstro build` with a clean output directory. Open **Which pot should I use?** on the homepage and follow **Read the potting guide**. Choose **More questions at the bench** to return to `/#notes`. In the second note, follow **Compare crops**, open **Cherry tomato** and use its profile link to reach the same guide.

## Scroll between sections

In [City walks](getting-started.md#city-walks), compare three ways to open the itinerary.

- Open `/en/welcome/` directly to start at the top.
- Use the welcome module’s primary link to land at `/en/welcome/#gallery`.
- Follow `/en/welcome/#directions` to jump to the final section.

All three links work with JavaScript disabled. From the gallery, scroll up to **Before you set off** or down to **Back to the museum**.

With JavaScript enabled, the navigation marks the current section and updates the address as you scroll. Switch to French at **Back to the museum** and you’ll land at `/fr/welcome/#directions`. Scrolling adds no extra steps to Back. A direct item link such as `/en/welcome/#gallery.harbor` keeps its fragment while that item is visible.

The [localized page tests](../tests/integration/pages.test.mjs) add a stop named `港 2` to a copy of Waterfront walks under `/demo/`. At `/demo/en/tour/?view=all#stops.%E6%B8%AF~2`, switch to French. The URL keeps the query and fragment, and the navigation highlights **Quai deux**. Scroll up to **Marché** and check that the fragment becomes `#stops.market`. Back returns to the English stop.

## Update links after the routing change

Each parent now opens its own document. Children appear as sections, including an only child. Replace old links in content and [custom views](modules.md#link-from-a-custom-view) before publishing. Clean the output directory so old pages do not linger.

| Previous destination | Current destination |
| --- | --- |
| `/plants/` | `/introduction/#plants` |
| `/plants/care/` | `/introduction/plants/#care` |
| `/en/gallery/#gallery.harbor` | `/en/welcome/#gallery.harbor` |
| `/en/gallery/map/` | `/en/welcome/gallery/#map` |

An explicit link to a parent goes to its section. Its primary action opens its children. Use the back link to return to the parent section. These are ordinary links that work with JavaScript disabled.

## Defer a section

In a copy of Waterfront walks, change `stops: std/gallery` to `stops: { template: std/gallery, loading: { modules: lazy } }`. Each stop on the tour now loads independently. Without JavaScript, follow the Harbor link in the section at `/tour/#stops.harbor`. The return link takes you back to Harbor on that tour. The full gallery on `/guide/` still loads as one section.

On the `short` tour, Zstro skips Market’s navigation link, placeholder and deferred HTML resource. Market still appears on the homepage and in the gallery. Views retain the full collection, and the build can still include imported assets and files from `public/`.

In a multilingual guide, keep the opening and closing sections inline and defer the stops and details.

```yaml
modules:
  guide: { template: std/hero, entry: stops }
  overview: { template: std/article, parent: guide }
  stops: { template: std/gallery, parent: guide, loading: { modules: lazy } }
  details: { template: std/article, parent: guide, loading: { modules: lazy } }
  tips: { template: std/contact, parent: guide }
```

Under base `/tour/` the French page keeps `/tour/fr/guide/#stops.%E6%B8%AF~2` for the item `港 2`. Its static resource lives under `/tour/_zstro/modules/` with a build-specific address. Link to the stable item address when sharing a stop.

To check the fallback, disable JavaScript and open an item link. Follow the highlighted item's native link to its standalone HTML, then use the return link to reach the guide. Subsequent sections stay available by keyboard. Deploy the generated resources with the page. Rebuild with eager modules if readers need every body in the initial document.

With scripting enabled, a direct URL requests its section first. Scroll toward another section to load it and back to reuse it. Late responses keep your place. A failed download leaves the ordinary links available and offers a [localized retry button](localization.md#retry-a-deferred-section). Navigate elsewhere at any time, even while a download is pending. Restoring a link or changing language retains its item destination.
