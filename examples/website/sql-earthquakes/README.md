This is a minimal standalone version of the SQL accessors example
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

### Data format

[`earthquakes.parquet`](https://github.com/visgl/deck.gl-data/tree/master/examples/sql-earthquakes) holds 218,396 earthquakes of magnitude 4.5 and above, from 1979 to 2019, with the columns `longitude`, `latitude`, `depth_km` and `magnitude`. The columns are 64-bit: a 32-bit 5.6 is slightly less than 5.6, so `magnitude >= 5.6` would miss it. The largest earthquakes come first, so that the small ones are drawn on top. The source is the [U.S. Geological Survey](https://earthquake.usgs.gov/data/comcat/). Its data is in the public domain.

To use your own data, load it as an Arrow table and name its columns in the SQL. See the documentation of [`query`](../../../docs/api-reference/core/layer.md#query) and [SQL accessors](../../../docs/api-reference/core/layer.md#sql-accessor-inputs).

### Files

- `app.tsx` draws the map.
- `sql-panel.tsx` and `sql-panel.css` are the editor.
- `use-last-good-sql.ts` keeps the map on screen while the SQL has an error.
