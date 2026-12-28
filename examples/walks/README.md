# City walks

Run `npm run demo -- walks` from the repository root and start at `/en/`. The carousel and the map read a single ordered collection.

1. Open **Visit the waterfront**. Check that the guide opens at `/en/welcome/#gallery`. Use **Next stop** and **Previous stop** when the cards overflow.
2. Follow **Route map** to `/en/welcome/gallery/#map`. Choose **Pilot Pier** on the chart. The pin and its list entry both lead to **The harbor** at `/en/welcome/#gallery.harbor`.
3. Switch to **Français**. Verify **Le port** at `/fr/welcome/#gallery.harbor`. Switch to **Português (Brasil)** and check `/pt-br/welcome/#gallery.harbor`.

Edit [the stops](src/%5Bgallery%5D) to change the order, images or map coordinates. The parent declarations in [zstro.yaml](zstro.yaml) determine the paths.
