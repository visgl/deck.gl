## Example: Use deck.gl with DuckDB

Loads a file into [DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview), shapes it with SQL, and draws the result with deck.gl. A slider filters the points on the GPU.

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

### Draw your own data

Change the constants at the top of `app.ts`:

1. `DATA_URL`: the URL of a CSV, JSON or Parquet file. The server must allow requests from other sites (CORS). To use a local file, put it in a folder named `public` and use its name, such as `/cities.parquet`.
2. `FILE_NAME`: any name with the right extension, such as `data.parquet`.
3. `POINTS_SQL`: change the expressions, and keep the column names and types. Remove rows with nulls.

### Data

Earthquakes of magnitude 2.5 and up in the past month, from the [USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/csv.php). Land polygons are from [Natural Earth](http://www.naturalearthdata.com/).
