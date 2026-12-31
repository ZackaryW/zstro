# Kitchen garden

Run `npm run demo -- gallery` from the repository root. This example keeps the parent-based routes and combines records from `src` and `season`.

1. Follow **Plant guide** from the homepage. At `/introduction/#plants`, compare the six crops by time to first pick.
2. Set **Planting date** to 1 October 2026. The first cherry tomatoes should be ready between 24 December 2026 and 21 January 2027. Change the date to recalculate each estimate, or choose **Clear date** to see weeks again.
3. Select **Full sun**. Three crops remain. Open **Cherry tomato** at `#plants.tomato` to see the same estimate in its growing notes.
4. Check the cover and the two album captions **Flowering** and **First fruit**. Follow **Potting guide** to `/introduction/plants/#care`.

The [tomato record](season/%5Bplants%5D/tomato.yaml) supplies `harvestWeeks: [12, 16]`. Both the card and profile use this range. Try editing it and rebuilding the example. The [planner](src/mod_plants/index.astro) adds whole weeks to the chosen calendar date. Actual harvests depend on growing conditions.

Without JavaScript, the cards and profiles show the week ranges. All six crop links, growing notes and the potting guide still work.
