# Arrow layers

## Overview[​](#overview "Direct link to Overview")

`@deck.gl/proposals` is a private, experimental package. It is not published to npm, and its APIs can change at any time. Its layers are prototypes that draw Apache Arrow tables directly on the GPU. To use Arrow with the standard deck.gl layers, see [Using with Arrow](https://deck.gl/next/docs/developer-guide/using-with-arrow.md).

These layers do not use deck.gl's `AttributeManager`. Each Arrow column is converted once into a luma.gl `GPUVector` (a GPU buffer that records its format and row count) and bound directly to the layer's model.

In these prototype layers, an accessor string names a column, for example `getRadius: 'radius'`. The standard layers use `{sql: 'radius'}` for the same thing.

## GPUVector-first core family[​](#gpuvector-first-core-family "Direct link to GPUVector-first core family")

Icon and Scatterplot each come as a pair of layers:

1. `GPUScatterplotLayer` and `GPUIconLayer` draw GPUVectors that you create and own. All vectors must have the same row count and batch boundaries.
2. `ArrowScatterplotLayer` and `ArrowIconLayer` take Arrow columns, upload them as GPUVectors that the layer owns, render the matching GPU layer, and release the vectors when the data changes or the layer is removed.

```
import {ArrowScatterplotLayer} from '@deck.gl/proposals/layers';



const layer = new ArrowScatterplotLayer({

  id: 'arrow-points',

  data: arrowTable,

  getPosition: 'geometry',

  getRadius: 'radius',

  getFillColor: 'color'

});
```

Each Arrow record batch becomes one GPU chunk, and constants stay constants. Columns that contain nulls are rejected, so replace nulls before passing the column. If a new column is rejected, the layer keeps drawing the previous vectors.

The other Arrow layers follow the same pattern:

* `ArrowTripsLayer` converts aligned timestamp lists, then draws with the GPUVector path model.
* `GeoArrowLayer` reads the geometry type (point, linestring, polygon, or multipolygon) from the geometry field's GeoArrow metadata and renders a matching child layer. Encoded or mixed geometry, polygon extrusion, outlines, and extensions use the standard GeoJSON renderer. Picking returns the source Arrow row. For extruded polygons, set `getElevation` to a constant or a source column.

To load a GeoJSON file directly, pass its URL and `GeoJSONLoader`. The loader converts the file to an Arrow table with a GeoArrow geometry column. Set `loadOptions: {geoarrow: {encodingPreference: 'optimized'}}` to request native coordinate buffers when the input contains a single geometry type.

If the table has multiple geometry columns, set `getGeometry` to the field name, for example `getGeometry: 'footprint'`. The layer uses the declared primary geometry when available, then the first field with GeoArrow extension metadata. To render multiple geometry columns, pass the same table to several layers with different `getGeometry` values. A layer `query` can also project or alias a geometry field. Select the alias with `getGeometry` if the projected table still has multiple geometry columns.

To render a derived geometry per source row, pass a SQL accessor such as `getGeometry: {sql: 'ST_PointOnSurface(footprint)'}`. Supply spatial functions with `sqlFunctions: POSTGIS_SPATIAL_FUNCTIONS` from `@math.gl/geospatial/st-functions`. Styling and picking refer to the source rows. The [spatial SQL example](https://github.com/visgl/deck.gl/tree/master/test/apps/examples-v10/proposals/geoarrow-sql) shows centroid, interior point, and envelope expressions.

```
import {GeoArrowLayer} from '@deck.gl/proposals/layers';

import {GeoJSONLoader} from '@loaders.gl/tables/geojson';



new GeoArrowLayer({

  id: 'boundaries',

  data: '/data/boundaries.geojson',

  loaders: [GeoJSONLoader],

  getFillColor: [93, 138, 82, 255],

  pickable: true

});
```

These layers accept only Arrow sources. For JavaScript arrays or binary attributes, use the standard deck.gl layers.

## StorageGeoArrowLayer[​](#storagegeoarrowlayer "Direct link to StorageGeoArrowLayer")

Use `StorageGeoArrowLayer` on WebGPU to render native GeoArrow points, linestrings, polygons, and multipolygons from an Arrow table or record batch. Lines and polygon fills use storage-buffer models. Points use GPUVector vertex attributes and upload XY coordinates as Float32. Picking returns the original Arrow row across record batches. Polygon rings are tessellated during preparation.

Polygon fills use deck.gl projection and support pitched and rotated `MapView` cameras. Linestrings still require an orthographic view because their stroke shader transforms positions and widths using viewport target and zoom.

```
import {StorageGeoArrowLayer} from '@deck.gl/proposals/layers';



new StorageGeoArrowLayer({

  id: 'storage-boundaries',

  data: arrowTable,

  getGeometry: 'geometry',

  getFillColor: [93, 138, 82, 255],

  pickable: true

});
```

Polygon rendering supports flat fills. The layer reports an error for inputs that require another renderer, including encoded geometry, polygon outlines and extrusion, and layer extensions.

## When to use graph layers[​](#when-to-use-graph-layers "Direct link to When to use graph layers")

Use the graph adapters when a deck.gl application already owns GPU-resident relationship data and needs to visualize social networks, service dependencies, transaction communities, or citation graphs without turning each vertex and edge into a JavaScript object.

Choose another path when a small one-off graph starts and stays on the CPU or the application needs a graph database, automatic CPU fallback, or converged clustering guarantees. This package adapts existing GPU results to real deck.gl layers; it does not replace the underlying graph API.

## Graph effects and layers[​](#graph-effects-and-layers "Direct link to Graph effects and layers")

The graph explorer example’s local `GraphExplorerEffect` composes topology, vertex degree, PageRank, weak components, deterministic communities, neighborhood search, and progressive force layout inside deck.gl's existing frame. Deck owns queue submission; the effect retains original source and target edge partitions, including empty batches, without staging or reading graph data back to the CPU.

```
import {GPUGraphEdgeLayer, GPUGraphNodeLayer} from '@deck.gl/proposals/layers';

import {GraphExplorerEffect, type GraphExplorerDataset} from './graph-explorer-effect';



const dataset: GraphExplorerDataset = {

  vertexCount,

  sourceChunks,

  targetChunks,

  positions,

  velocities

};

const effect = new GraphExplorerEffect(device, dataset);
```

`GPUGraphNodeLayer` consumes the exact progressive position allocation alongside resident community, component, degree, PageRank, distance, and selection outputs. Create one `GPUGraphEdgeLayer` per nonempty original edge partition to render caller-owned source and target buffers directly. Large graphs can retain every real vertex while limiting only the number of displayed original edges.

Choose exact layout for small networks, the explicit uniform-grid approximation for medium-sized networks, or inject an application-owned sampled-layout contributor for larger graphs. The sampled contributor receives the existing command graph and force-layout objects; it is not bundled into this private package, which never imports application or example source. The bundled showcase keeps all 1,048,576 source vertices and 2,097,343 directed edges resident while drawing every vertex and bounding visible edges to 65,536.

```
const sampledEffect = new GraphExplorerEffect(device, dataset, {

  layoutMode: 'sampled',

  addSampledLayoutToGraph: addApplicationOwnedSampledLayout

});
```

`addApplicationOwnedSampledLayout(commandGraph, layout)` declares application-owned GPU work on the supplied graph and existing layout; it does not transfer ownership or add an example dependency to this package. Omitting the optional configuration retains the regular exact-layout constructor shown above.

The graph explorer uses algorithms from `@luma.gl/graph/gpu-graph-algorithms`. Its diagnostics report resident populations, visible edge detail, CPU encoding, and frame cadence without inventing GPU timings or claiming convergence for a fixed iteration budget.

## Development in deck.gl[​](#development-in-deckgl "Direct link to Development in deck.gl")

Source snapshot: `visgl/luma.gl@23eb0f713e1f66dc8cf6c9b73aefbd740309de92`.

This private package was copied from luma.gl's `modules/proposals`. Its package name is unchanged. It uses the local deck.gl core workspace and luma.gl 10. Run `yarn build-private` and `yarn lint` from the repository root. Run `yarn test-private` for the module node and headless suites. The regular build and tests exclude these private prototypes. The copied examples and integration tests live in this repository. Gallery-specific assertions were adapted to the standalone example metadata.

luma.gl 10 publishes the required integrations, including Arrow and text under `@luma.gl/engine`. A regular workspace install supplies these dependencies.

Apache Arrow is also a peer dependency (`>=17.0.0`), so applications and the luma.gl adapter share the same Arrow types. Supply it in the consuming workspace. The deck.gl workspace already receives Arrow through its loaders.gl dependencies.

## Examples and integration tests[​](#examples-and-integration-tests "Direct link to Examples and integration tests")

The original standalone examples and their shared fixtures are available in [`test/apps/examples-v10/proposals`](https://github.com/visgl/deck.gl/tree/master/test/apps/examples-v10/proposals). Run `yarn build-private-examples` after installing workspace dependencies. `yarn test-private` includes the copied example integration tests alongside the module tests.
