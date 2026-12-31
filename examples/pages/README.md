# Waterfront walks

Start either preview from the repository root after `npm ci`. Stop the first server before switching editions.

```sh
npm run demo -- pages
npm run demo -- pages --variant short
```

Choose **Start at the harbor** on the homepage. At the end of the tour, the numbered links take you back to stops on that walk. Choose **Full guide** to browse the gallery or **Market** under that heading to open the fish quay notes directly. These links work with JavaScript disabled.

| Edition | Featured on the homepage | Numbered walk | Full guide |
| --- | --- | --- | --- |
| `default` | Harbor | Harbor, Market | Harbor, Market |
| `short` | Market | Harbor | Harbor, Market |

## How the guide follows the walk

[The declaration](zstro.yaml) expands `stops[]@default` in collection order and selects only `stops[harbor]@short` for the short tour. Both editions use the whole `stops` gallery on the guide page.

[The contact card](src/mod_contact/card.astro) reads the selected tour from `plan.pages.tour.sections` and looks up those records in `itemsFor('stops')`. The guide lists the entire collection. The card gives `hrefFor` the page ID so each link opens the right copy of the stop, even under a deployment prefix.

Try [adding Bridge](../../wiki/modules.md#add-bridge) to a copy of the example. The default walk gains a second stop between Harbor and Market. Bridge also appears in both guides, while the short walk still ends at Harbor.
