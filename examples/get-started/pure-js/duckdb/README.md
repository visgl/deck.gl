## Example: Use deck.gl with DuckDB

A map and a chart of 218,396 earthquakes, linked through SQL. [DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview) runs in the browser and answers every interaction:

* Pan or zoom the map: DuckDB groups the earthquakes in view into new cells, and the chart counts the same area.
* Drag across the chart: the map shows only those years. Drag the selection to move it, or click it to show all years.
* Click a year: the map shows only that year.
* Move the slider: the map and the chart keep the stronger earthquakes.

SQL also computes the position, size and color of each circle, and deck.gl draws those columns directly.

Uses [Vite](https://vitejs.dev/) to bundle and serve files.

## Usage

To install dependencies:

```bash
npm install
# or
yarn
```

Commands:
* `npm start` is the development target, to serve the app and hot reload.
* `npm run build` is the production target, to create the final bundle and write to disk.

### Use your own data

In `app.ts`, change `DATA_URL` and `LOAD_SQL`. DuckDB reads Parquet, CSV and JSON files from a URL whose server allows requests from other sites (CORS). Give the table the columns that the other queries use, or change those queries too.

### Data

Earthquakes of magnitude 4.5 and up from 1979 to 2019, from the [USGS](https://earthquake.usgs.gov/). Land polygons are from [Natural Earth](http://www.naturalearthdata.com/).
