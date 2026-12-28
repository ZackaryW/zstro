# City walks

Run `npm run demo -- walks` from the repository root and start at `/en/`. The carousel and the map read a single ordered collection.

1. Open **Visit the waterfront**. Check that the guide opens at `/en/welcome/#gallery`. Use **Next stop** and **Previous stop** when the cards overflow.
2. Follow **Route map** to `/en/welcome/gallery/#map`. Choose **Pilot Pier** on the chart. The pin and its list entry both lead to **The harbor** at `/en/welcome/#gallery.harbor`.
3. Switch to **Français**. Verify **Le port** at `/fr/welcome/#gallery.harbor`. Switch to **Português (Brasil)** and check `/pt-br/welcome/#gallery.harbor`.

## Take the French pocket walk

Run `npm run demo -- walks --variant pocket`. Open `/` to start in French. There is no language menu. Open the carousel at `/welcome/#gallery`, follow the map link to `/welcome/gallery/#map` and use pin 1 to return to **Le port** at `/welcome/#gallery.harbor`.

Both builds read the same records and dictionaries. The `pocket` entry in [zstro.yaml](zstro.yaml) publishes only `fr`. Omit the flag to restore the three-language preview.

Edit [the stops](src/%5Bgallery%5D) to change the order, images or map coordinates. The parent declarations in [zstro.yaml](zstro.yaml) determine the paths.
