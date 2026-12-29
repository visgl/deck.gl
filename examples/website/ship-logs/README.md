This is a minimal standalone version of the ship logs example
on [deck.gl](http://deck.gl) website.

### Usage

Copy the content of this folder to your project. 

```bash
# install dependencies
npm install
# or
yarn
# bundle and serve the app with vite
npm start
```

### How it works

[DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview) holds 1.5 million positions in a worker. When you pick a place, SQL finds the voyages that passed within 2.5 degrees of it, then joins them to the table again to get the rest of their positions. A GPU filter such as [DataFilterExtension](../../../docs/api-reference/extensions/data-filter-extension.md) tests each position on its own, so it cannot select a position because of another one from the same voyage.

The same query groups the positions into cells and computes the location and color of each circle. [ScatterplotLayer](../../../docs/api-reference/layers/scatterplot-layer.md) draws those columns as [binary data](../../../docs/developer-guide/performance.md#use-binary-data).

- `app.tsx` draws the map.
- `ship-logs.ts` loads the data and holds the SQL.
- `year-chart.tsx` is the chart, with the selection and the play button.

### Data format

[`ship-logs.parquet`](https://github.com/visgl/deck.gl-data/tree/master/examples/ship-logs) has one row for each ship and day from 1750 to 1859:

- `voyage`, a number for each voyage. A new one starts when a ship has no position for more than 20 days
- `date`
- `longitude` and `latitude`, in degrees

The source is the [International Comprehensive Ocean-Atmosphere Data Set (ICOADS) Release 3.0](https://doi.org/10.5065/D6ZS2TR3), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The file leaves out reports without a ship name, and positions that are too far from the ones before and after. The number of logs in a year depends on which logbooks survived and were digitized, so it does not measure how many ships sailed. The logs include ships of the [Middelburgsche Commercie Compagnie](https://en.wikipedia.org/wiki/Middelburgsche_Commercie_Compagnie), which trafficked enslaved people across the Atlantic.
