---
description: "Draw DuckDB-Wasm query results in deck.gl: shape the columns in SQL, pass them as binary attributes, and choose between a new query and a GPU filter."
---

# Using with DuckDB

[DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview) runs SQL in the browser and returns [Apache Arrow](./using-with-arrow.md) tables. deck.gl can draw those columns without an accessor call for each row:

1. Compute positions, colors and sizes in SQL, with the types that deck.gl uses.
2. Pass the columns as [binary attributes](./performance.md#supply-attributes-directly).
3. Filter on the GPU when a control moves often. Run a new query when the data changes.

## Load the data

```bash
npm install @duckdb/duckdb-wasm @deck.gl/core @deck.gl/layers @deck.gl/extensions
```

```js
import * as duckdb from '@duckdb/duckdb-wasm';

const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
const workerUrl = URL.createObjectURL(
  new Blob([`importScripts("${bundle.mainWorker}");`], {type: 'text/javascript'})
);
const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(), new Worker(workerUrl));
await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
const connection = await db.connect();

const url = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.csv';
const response = await fetch(url);
await db.registerFileText('earthquakes.csv', await response.text());
await connection.query("CREATE TABLE earthquakes AS SELECT * FROM read_csv('earthquakes.csv')");
```

## Shape the columns in SQL

Return one column for each attribute:

```js
const table = await connection.query(`
  SELECT
    [longitude, latitude]::DOUBLE[2] AS position,
    (pow(2, mag) * 1000)::FLOAT AS radius,
    [255, greatest(0, 200 - depth), 0, 180]::UTINYINT[4] AS color,
    mag::FLOAT AS magnitude,
    place
  FROM earthquakes
  WHERE longitude IS NOT NULL AND latitude IS NOT NULL AND mag IS NOT NULL AND depth IS NOT NULL
`);
```

| Attribute | SQL type | Why |
| --- | --- | --- |
| Position | `DOUBLE[2]` or `DOUBLE[3]` | `FLOAT` can move a longitude by almost a meter |
| Color | `UTINYINT[4]`, from 0 to 255 | WebGPU needs all four channels |
| Radius, width, filter value | `FLOAT` | `count(*)` returns `BIGINT`, and `sum()` of integers returns a decimal. Neither is a valid attribute |

Use a fixed size, such as `DOUBLE[2]`. In a plain list, such as `DOUBLE[]`, rows can have different lengths, so values may not line up with their rows.

Remove nulls with `WHERE`, or replace them with `coalesce()`. A null in these columns becomes an arbitrary number, without an error.

## Draw the result

DuckDB returns a result in batches of 2048 rows. `toArray()` joins them into one typed array:

```js
import {Deck} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {DataFilterExtension} from '@deck.gl/extensions';

/** Reads a column with one number per row. */
const getValues = (table, name) => table.getChild(name).toArray();
/** Reads a fixed-size list column, such as DOUBLE[2]. */
const getListValues = (table, name) => table.getChild(name).getChildAt(0).toArray();

const getLayerData = table => ({
  length: table.numRows,
  attributes: {
    getPosition: {value: getListValues(table, 'position'), size: 2},
    getRadius: {value: getValues(table, 'radius'), size: 1},
    getFillColor: {value: getListValues(table, 'color'), size: 4},
    getFilterValue: {value: getValues(table, 'magnitude'), size: 1}
  }
});

// Keep the same object until a new query returns. A new object uploads everything again.
const data = getLayerData(table);
const extensions = [new DataFilterExtension({filterSize: 1})];

const getLayers = minimumMagnitude => [
  new ScatterplotLayer({
    id: 'earthquakes',
    data,
    radiusMinPixels: 2,
    pickable: true,
    extensions,
    filterRange: [minimumMagnitude, 10]
  })
];

const deck = new Deck({
  initialViewState: {longitude: 0, latitude: 20, zoom: 1},
  controller: true,
  layers: getLayers(0),
  getTooltip: ({index}) => (index >= 0 ? table.get(index).place : null)
});
```

Binary data has no row objects, so `info.object` is not set. Use `info.index` to read the row from the table that the layer draws.

## Respond to controls

To move a slider, change `filterRange`. The columns stay on the GPU:

```js
const setMinimumMagnitude = value => deck.setProps({layers: getLayers(value)});
```

| Change | What to do |
| --- | --- |
| A numeric range, while a slider moves | Change `filterRange` |
| Radius scale or opacity | Change a layer prop, such as `radiusScale` |
| Groups, joins, or a different color expression | Run a new query, and pass new `data` |
| A filter that hides most of a large table for a long time | Run a new query. `filterRange` still processes every row |

When you run a new query, replace the table and the layer data together. Otherwise tooltips read the wrong row. If a newer query has started, ignore the older result.

## Pass Arrow vectors instead

Layers also accept [Arrow vectors as accessors](./using-with-arrow.md#supplying-columns), and then `info.object` is the row:

```js
const vectorLayer = new ScatterplotLayer({
  id: 'earthquakes-vectors',
  data: table,
  getPosition: table.getChild('position'),
  getRadius: table.getChild('radius'),
  getFillColor: table.getChild('color'),
  radiusMinPixels: 2,
  pickable: true
});
```

This is shorter, but slower to load for large tables. It also needs a single copy of `apache-arrow` in your app. DuckDB-Wasm 1.32 uses version 17, so install that version:

```bash
npm install apache-arrow@17
```

With two versions, the layer reports `Vector constructor expects an Array of Data instances`. Run `npm ls apache-arrow` to check. Binary attributes work with any version.
