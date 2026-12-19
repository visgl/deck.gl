# Using with Arrow

[Apache Arrow](https://arrow.apache.org/docs/js/) is a format for tables. Instead of one JavaScript object per row, an Arrow table stores each column, such as `longitude` or `population`, as one packed array. Many data tools, such as DuckDB and Parquet readers, can hand you an Arrow table directly.

deck.gl layers can draw from these columns as they are. You don't build an array of row objects, and deck.gl turns each numeric column into a GPU buffer without creating an object per row.

Arrow is optional. Row arrays and callbacks keep working, and Arrow does not change what a layer draws. It helps most when your data already arrives as Arrow, or when you have so many rows that building an object for each one is slow.

This guide shows how to:

* pass an Arrow table to a layer,
* choose a column for each accessor with a SQL expression such as `{sql: 'population'}`,
* keep only some rows with the layer's [`query`](https://deck.gl/next/docs/api-reference/core/layer.md#query) prop,
* and pass Arrow vectors directly, with the conversion rules each accessor follows.

Install `apache-arrow` (version 17 or later) alongside the deck.gl package that exports your layer. Each layer's prop descriptions say which accessors accept Arrow.

## What is an Arrow table?[​](#what-is-an-arrow-table "Direct link to What is an Arrow table?")

Here are the same three cities stored as rows and as columns:

```
Rows: one JavaScript object per city

  {city: 'New York', longitude: -74.01,  latitude: 40.71, population: 8260000}

  {city: 'Chicago',  longitude: -87.63,  latitude: 41.88, population: 2660000}

  {city: 'Seattle',  longitude: -122.33, latitude: 47.61, population: 755000}



Columns: one packed array per field (an Arrow table)

  city:       ['New York', 'Chicago', 'Seattle']

  longitude:  [-74.01, -87.63, -122.33]

  latitude:   [40.71, 41.88, 47.61]

  population: [8260000, 2660000, 755000]
```

Each column is called a **vector**. Row `i` of the table is the `i`th value of every vector.

## Example: plotting cities from an Arrow table[​](#example-plotting-cities-from-an-arrow-table "Direct link to Example: plotting cities from an Arrow table")

This layer draws a circle for each city with more than one million people, sized by population:

```
import {tableFromArrays} from 'apache-arrow';

import {ScatterplotLayer} from '@deck.gl/layers';



const cities = tableFromArrays({

  city: ['New York', 'Chicago', 'Seattle'],

  longitude: [-74.01, -87.63, -122.33],

  latitude: [40.71, 41.88, 47.61],

  population: [8260000, 2660000, 755000]

});



const layer = new ScatterplotLayer({

  id: 'cities',

  data: cities,

  query: 'SELECT * WHERE population > 1000000',

  getPosition: {sql: 'FLOAT64x2(longitude, latitude)'},

  getRadius: {sql: 'SQRT(population)'},

  radiusScale: 20,

  getFillColor: [255, 140, 0],

  pickable: true

});
```

* **`data`** is the Arrow table.
* **`{sql: '...'}`** is a SQL accessor: an expression that deck.gl evaluates once for every row, using the table's column names. `FLOAT64x2(longitude, latitude)` packs two columns into one `[x, y]` position per row. `SQRT(population)` computes one radius per row. A bare column name, such as `{sql: 'population'}`, reads that column as it is.
* **`query`** is a SQL `SELECT` that runs first. Its result replaces the layer's data. The layer's data is the implicit source, so `FROM data` is optional.

Use `query` to change which rows are drawn, and accessors to compute a value for each row:

|          | `query`                                                | `{sql}` accessor                     |
| -------- | ------------------------------------------------------ | ------------------------------------ |
| Runs on  | the whole table, once                                  | each row, once per accessor          |
| Produces | a new table (rows can be removed, grouped, or renamed) | one value per row, in the same order |
| Example  | `SELECT * WHERE population > 1000000`                  | `SQRT(population)`                   |

See the [`query`](https://deck.gl/next/docs/api-reference/core/layer.md#query) prop and [SQL accessor inputs](https://deck.gl/next/docs/api-reference/core/layer.md#sql-accessor-inputs) for the supported SQL, including color scales.

## What happens when the data loads[​](#what-happens-when-the-data-loads "Direct link to What happens when the data loads")

For the example above:

1. The layer receives the 3-row `cities` table. Because `query` is set, the layer treats its data as loading, even though the table is already in memory.
2. deck.gl loads its SQL parser (the first time any layer uses SQL) and runs the query. Seattle (755,000 people) is removed, so the layer's data is now a 2-row table.
3. deck.gl evaluates each `{sql}` accessor against the 2-row table. `getPosition` gives `[-74.01, 40.71]` and `[-87.63, 41.88]`. `getRadius` gives about 2,874 and 1,631.
4. The layer converts these columns into GPU buffers. Conversion is asynchronous, so `layer.isLoaded` stays `false` until it finishes.
5. The layer draws two circles. With `radiusScale: 20`, New York's circle has a radius of about 57 km and Chicago's about 33 km.
6. Clicking a circle reports the matching row of the query result, so `info.object.city` is `'Chicago'` for the second circle.

When `data` or `query` changes, these steps run again. Changing only a `{sql}` expression re-evaluates the accessors (steps 3 to 5) without rerunning the query.

## Supplying columns[​](#supplying-columns "Direct link to Supplying columns")

Instead of a `{sql}` expression, you can pass an Arrow vector (one column, one value per row) to an accessor directly. Get a vector from a table with `table.getChild('population')`, or build one with `vectorFromArray`.

Each accessor that accepts Arrow can take a row callback, an Arrow vector, a `{sql}` expression, or a constant where the prop supports one.

For example, these ScatterplotLayer inputs draw the same two circles:

```
import {Field, FixedSizeList, Float32, vectorFromArray} from 'apache-arrow';

import {ScatterplotLayer} from '@deck.gl/layers';



const data = [

  {position: [-122.4, 37.74], radius: 100},

  {position: [-122.41, 37.75], radius: 200}

];

const radii = vectorFromArray([100, 200], new Float32());

const positions = vectorFromArray(

  data.map(row => row.position),

  new FixedSizeList(2, new Field('value', new Float32(), false))

);



// Row callbacks

const rowsLayer = new ScatterplotLayer({

  data,

  getPosition: row => row.position,

  getRadius: row => row.radius

});



// An Arrow accessor alongside row data

const mixedLayer = new ScatterplotLayer({data, getRadius: radii});



// Arrow accessors, without row data

const columnsLayer = new ScatterplotLayer({getPosition: positions, getRadius: radii});
```

A position vector must be a fixed-size list with two or three numbers per row. If your table stores longitude and latitude in separate columns, use a SQL accessor such as `{sql: 'FLOAT64x2(longitude, latitude)'}` instead of building the list yourself.

## Column layouts and conversion[​](#column-layouts-and-conversion "Direct link to Column layouts and conversion")

The accessor determines the required layout and how deck.gl converts the values for rendering.

### Scalars[​](#scalars "Direct link to Scalars")

Numeric scalar columns accept Arrow integer and floating-point types and convert to Float32. Each prop defines its units and scaling. Scatterplot radii use `radiusUnits` and `radiusScale`. Conversion can lose precision for values not representable in Float32.

### Colors[​](#colors "Direct link to Colors")

Color columns accept numeric `FixedSizeList` values with three (RGB) or four (RGBA) components. Integer channels use 0–255. Floating-point channels use 0–1. Conversion clamps and rounds channels to RGBA8 (`unorm8x4`). RGB inputs receive opaque alpha.

Constant arrays and callback results typically use 0–255 for all channels.

### Positions and other vectors[​](#positions-and-other-vectors "Direct link to Positions and other vectors")

Position columns require numeric fixed-size lists with two (XY) or three (XYZ) components. Other numeric vector columns use the width specified by their prop. Layer coordinate-system settings determine how the layer interprets positions.

Dictionary, string, and variable-size list inputs are unsupported by these numeric conversions. Null values and invalid transformed values raise conversion errors, even when the schema is compatible.

## Cell identifiers[​](#cell-identifiers "Direct link to Cell identifiers")

Cell layers accept Arrow vectors through their identifier accessors, such as `getHexagon`, `getS2Token`, and `getQuadkey`. A row can contain one identifier or a list of identifiers for one source feature. Arrow decodes dictionary-encoded identifiers before geometry generation. H3, S2, and A5 accept Int64 and Uint64 identifiers without losing precision; signed values are interpreted as unsigned 64-bit identifiers. Geohash and quadkey identifiers must be strings.

Picking reports the source feature index, while `highlightedObjectIndex` selects an expanded cell row. H3Cluster uses each row's identifiers as one cluster.

### Cell styling[​](#cell-styling "Direct link to Cell styling")

Style columns follow source-feature order. A value applies to all cells belonging to that feature. Fill and outline colors follow the shared [Arrow color convention](#colors). Width and elevation columns contain numeric scalars. Nonempty `data` and style columns must match the identifier column's row count. Null identifiers and styles are unsupported.

## Mixed inputs[​](#mixed-inputs "Direct link to Mixed inputs")

Supplying an Arrow vector to a supported accessor enables column processing. Other accessors can use constants or row callbacks. Binary inputs in `data.attributes` can supply attributes omitted by Arrow accessors.

Keep row metadata in the same order as the columns when you need labels or other application fields. Nonempty `data` must have the same length as the columns. Picking indexes refer to these logical rows, including when the columns have multiple chunks.

With columns alone, use constant fallback accessors for omitted attributes. A row callback cannot read fields from absent row objects. Binary attributes can also supply omitted attributes, including constant descriptors.

## Loading and updates[​](#loading-and-updates "Direct link to Loading and updates")

Converting columns into GPU buffers is asynchronous, so a layer can draw its new data a frame or more after receiving it. `layer.isLoaded` stays `false` until conversion finishes. If `data` is still loading, accessors that read row objects wait for it. Conversion errors, such as a null value in a column, are reported through the layer's [`onError`](https://deck.gl/next/docs/api-reference/core/layer.md#onerror) callback.

Pass the same vector object on every render while its contents are unchanged, and a new vector when they change. deck.gl reconverts a column only when it receives a different vector. Chunked columns must have identical chunk lengths and draw in aligned ranges. The layer uploads converted Arrow values to GPU buffers and releases those buffers when it replaces the data or is removed. `numInstances` can limit rendering to a prefix of the columns.

## Limitations[​](#limitations "Direct link to Limitations")

Rendering columns must have equal lengths and matching chunk structures, and must not contain nulls. Arrow columns bound directly to the GPU do not support attribute transitions or layer extensions. When a ScatterplotLayer has extensions, it reads its Arrow and SQL accessors row by row instead, so the extensions still work. Its explicit column props (`positions`, `radii`, `fillColors`, `lineColors`, `lineWidths`) throw an error when extensions are set.

See each layer's prop descriptions for supported inputs and the [loading data guide](https://deck.gl/next/docs/developer-guide/loading-data.md) for other ways to provide data.

## Direct GPUVector inputs[​](#direct-gpuvector-inputs "Direct link to Direct GPUVector inputs")

Some layers expose optional props for caller-owned luma.gl `GPUVector` buffers. These unstable props follow the layer's GPU layout and can change at any time. Check the layer reference for supported formats and the meaning and order of rows.

Arc, Line, Column, and GridCell can bind caller-owned packed `float32x2` position vectors directly. Vertex fetch supplies zero elevation. Arc and Line accept XY and XYZ independently for each endpoint.

Instanced rendering layers take values in rendered instance order. Supplied vectors must agree on row count and chunk boundaries. For GPU positions, choose a coordinate system that the rendering path can use directly. Layers that require CPU preprojection for the supplied coordinate system reject GPU position vectors. Provide row data for attributes that use callback accessors and for picking metadata.

Layers that process features, tessellate geometry, or aggregate inputs can require different buffers from the values their public accessors return. An accessor can describe a source feature. A direct GPU input can represent prepared vertices, instances, or aggregator inputs. Follow the specific prop's contract when building those buffers.

Keep the vectors and their buffers alive while the layer uses them. The layer borrows those buffers and releases its own conversion allocations.

## Streaming Arrow data[​](#streaming-arrow-data "Direct link to Streaming Arrow data")

Layers can consume an async iterable of Apache Arrow `RecordBatch` objects or Arrow `Table` objects. Promises resolving to these iterables are also supported. Arrow remains an optional dependency and is loaded only when an Arrow chunk arrives.

```
new ScatterplotLayer({

  id: 'streamed-points',

  data: recordBatchStream,

  _dataLoadOptions: 'batched',

  getPosition: row => [row.longitude, row.latitude],

  getRadius: row => row.radius,

  onDataProgress: table => console.log(table.numRows)

});
```

The experimental `_dataLoadOptions` prop controls loading and accumulation:

* `'auto'` (default) loads URLs completely and appends chunks from application-supplied streams.
* `'batched'` loads URLs with loaders.gl `loadInBatches` and appends each batch to the current table.
* `'snapshots'` also loads URLs in batches, but replaces the entire table with each Arrow result. Each yield contains all rows to display at that point. It can be one record batch or a table containing multiple record batches.

Set `loaders` and `loadOptions` as usual when streaming a URL. The selected loader must produce supported batches. Deck discards loader metadata and exposes Arrow tables to apps. Arrow batches retain their columnar storage; they are not converted to row objects. Do not mix Arrow and row chunks in one stream. An empty Arrow snapshot clears the table while retaining its schema.

Arrow columns retain their GPU buffers when new batches extend the existing chunk sequence. Only new chunks are converted and uploaded, including float64 position residuals. Picking rows are read lazily. Replaced chunks, changed conversion settings, and snapshot loading rebuild the GPU columns. CPU-preprojected positions and ordinary accessor fallbacks use full conversion.

`onDataProgress` receives the current accumulated or replacement table after each accepted batch. `onDataLoad` runs once when the stream finishes. An empty stream completes with an empty array and no progress callback. Replaced or finalized streams cannot publish further callbacks.

`dataTransform` receives each Arrow chunk as an Arrow `Table`, with `previousData` set to its previous result (`undefined` for the first chunk). Its return value replaces the layer's data, so combine the chunks yourself; `_dataLoadOptions` no longer appends or replaces them. When a layer has a `query`, a URL is passed to the query through its loader instead of being streamed, so the `_dataLoadOptions` streaming modes do not apply. `{sql}` accessors and explicit column props work with streamed tables as with other Arrow inputs.

## Arrow accessors that use row processing[​](#arrow-accessors-that-use-row-processing "Direct link to Arrow accessors that use row processing")

Path, Trips, Polygon, SolidPolygon, Text, and the aggregation layers accept Arrow vectors and SQL expressions on their row accessors. Supply a nested list for paths and polygons, a list of numbers for trip timestamps, and a string column for text or icon selection. GeoJsonLayer accepts an Arrow table with a GeoArrow geometry field and uses the source feature order for styling. SimpleMeshLayer and ScenegraphLayer accept Arrow and SQL instance transforms.

These accessors use the same shapes and units as row callbacks. Supply the source table alongside the accessors so the layer has a row count. Passing `data: null` clears the layer and defers SQL evaluation. A zero-row Arrow table retains its schema and draws no features.
