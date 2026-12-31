# City walks

Run `npm run demo -- walks` from the repository root and start at `/en/`. The timetable, carousel and map read a single ordered collection.

1. Open **Visit the waterfront**. Check that the guide opens at `/en/welcome/#gallery`. Use **Next stop** and **Previous stop** when the cards overflow.
2. Follow **Route map** to `/en/welcome/gallery/#map`. Choose **Pilot Pier** on the chart. The pin and its list entry both lead to **The harbor** at `/en/welcome/#gallery.harbor`.
3. Switch to **Français**. Verify **Le port** at `/fr/welcome/#gallery.harbor`. Switch to **Português (Brasil)** and check `/pt-br/welcome/#gallery.harbor`.

## Plan a departure

Open **Before you set off** at `/en/welcome/#overview`. Set **Departure time** to 8:15 am. You’ll reach the market at 8:35 am and the tram at 9:45 am. Try 11:40 pm and look for the **next day** label beside the midnight stop at the market. Choose a stop in the timetable to jump to its illustrated guide.

The [overview card](src/mod_overview/card.astro) reads localized stops with `itemsFor('gallery')` and builds each link with `hrefFor('gallery', id)`. Set `minutes` on a [stop](src/%5Bgallery%5D/market.yaml) to its elapsed time from departure. The stop cards and map keep the sample 4 pm schedule. The timetable uses those same printed times for stops without `minutes` and when JavaScript is off.

## Take the French pocket walk

Run `npm run demo -- walks --variant pocket`. Open `/` to start in French. There is no language menu. Change **Heure de départ** at `/welcome/#overview`. Open the carousel at `/welcome/#gallery`, follow the map link to `/welcome/gallery/#map` and use pin 1 to return to **Le port** at `/welcome/#gallery.harbor`.

Both builds read the same records and dictionaries. The `pocket` entry in [zstro.yaml](zstro.yaml) publishes only `fr`. Omit the flag to restore the three-language preview.

Edit [the stops](src/%5Bgallery%5D) to change the order, images or map coordinates. The parent declarations in [zstro.yaml](zstro.yaml) determine the paths.
