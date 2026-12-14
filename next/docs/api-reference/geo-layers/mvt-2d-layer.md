# MVT2DLayer

![Since v10.0](https://img.shields.io/badge/Since-v10.0-green.svg?style=flat-square)![Experimental](https://img.shields.io/badge/status-Experimental-orange.svg?style=flat-square)

<!-- -->

Import this layer as `_MVT2DLayer` from `@deck.gl/geo-layers` or `deck.gl`. Its API is experimental and may change.

[View source](https://github.com/visgl/deck.gl/tree/master/website/src/doc-demos/mvt-2d-layer.js)

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), © [CARTO](https://carto.com/attribution/)

`MVT2DLayer` extends [Tile2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md) with MVT decoding, tile transforms, clipping, geographic picking and feature-ID highlighting. It accepts MVT URL templates, a `TileSource`, or an externally owned [`Tileset2D`](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md). Both source-owned inputs must supply tile-local GeoJSON features. The existing [MVTLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-layer.md) remains available for applications requiring its binary data, TileJSON, or rendered-feature APIs while feature parity is completed.

Decoded tiles always use normalized local coordinates. Map consumers apply a tile transform; globe consumers and low-zoom map extrusions use WGS84 geometry so heights scale at each vertex's latitude. Switching views does not invalidate decoded content or fetch a tile again while it remains cached. Each consumer retains its own rendering layers and GPU attributes.

```
import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';

import {_MVT2DLayer as MVT2DLayer} from '@deck.gl/geo-layers';

import type {MVT2DData} from '@deck.gl/geo-layers';



const loader = new MVT2DLayer({

  data: 'https://tiles-a.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt'

});

const tileset = new Tileset2D<MVT2DData>({

  getTileData: tile => loader.getTileData(tile),

  minZoom: 0,

  maxZoom: 14

});

const fills = new MVT2DLayer({

  id: 'fills', data: tileset, filled: true, stroked: false,

  getFillColor: [190, 210, 225], pickable: true

});

const outlines = new MVT2DLayer({

  id: 'outlines', data: tileset, filled: false, stroked: true,

  getLineColor: [40, 65, 85], lineWidthMinPixels: 1

});
```

The unmounted `loader` supplies its public `getTileData()` method; no private layer state or initialization is required. It always decodes local GeoJSON coordinates. Its `fetch`, `loaders`, and `loadOptions` determine the shared content. Styled consumers use only the external tileset; changing their fetch options does not change the owner's decoder.

The owner must call `tileset.finalize()` when all consumers are removed. Finalizing a consumer only detaches its view and subscriptions. Share a tileset only between consumers with the same source, decoder and fetch/load options. Replace it when those inputs change. The cache and request budget apply across all consumers, including consumers added after a request finishes.

## Properties[​](#properties "Direct link to Properties")

Inherits the [Tile2DLayer props](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md#properties) and [GeoJsonLayer styling/accessors](https://deck.gl/next/docs/api-reference/layers/geojson-layer.md#properties), including `extruded`, `getElevation`, fills, strokes, and point/text styling.

### `data` (string | string\[] | Tileset2D | TileSource, optional)[​](#data "Direct link to data")

For URL templates, the layer owns its tileset and uses the default MVT loader. An external tileset or `TileSource` can supply a GeoJSON feature array or a loaders.gl `geojson-table` in normalized **tile-local** coordinates. The layer reads the features without decoding again or changing the cached payload.

#### PMTiles archives[​](#pmtiles "Direct link to PMTiles archives")

For an MVT or MLT archive, use loaders.gl 5.0.10 or later and request both tile-local coordinates and a GeoJSON table. PMTiles defaults to WGS84 and Arrow. If you request a GeoJSON table without local coordinates, the layer warns because it would interpret longitude and latitude as tile-local positions.

```
import {createDataSourceSync} from '@loaders.gl/core';

import {PMTilesLoader} from '@loaders.gl/tiles/pmtiles/bundled';

import {_MVT2DLayer as MVT2DLayer} from '@deck.gl/geo-layers';



const source = createDataSourceSync('/data/places.pmtiles', [PMTilesLoader], {

  pmtiles: {coordinates: 'local', shape: 'geojson-table'}

});

const layer = new MVT2DLayer({id: 'places', data: source});
```

To share one cache across styles, pass the same `Tileset2D.fromTileSource(source)` instance to each layer. In callbacks and picking info, `tile.content` retains the original payload. Import `MVT2DTileContent` from `@deck.gl/geo-layers` for a cache that can contain either `MVT2DData` (a feature array) or a loaders.gl `GeoJSONTable`. Check `Array.isArray(content)` before calling array methods. The `data` prop passed to `renderSubLayers` is always the feature array.

### `uniqueIdProperty` (string, optional)[​](#uniqueidproperty "Direct link to uniqueidproperty")

* Default: `''`

Feature property used to identify matching features across tiles. When empty, uses the GeoJSON feature's `id`. MVT source-layer name (`properties.layerName`) distinguishes equal IDs from different source layers during hover highlighting.

### `highlightedFeatureId` (string | number | null, optional)[​](#highlightedfeatureid "Direct link to highlightedfeatureid")

* Default: `null`

Explicit ID to highlight in this consumer. Takes precedence over hover highlighting when set. Use the same value across styled layers to synchronize a selection; leave hover state local to each layer when independent interaction is desired.

### `getTileData` (Function, optional)[​](#gettiledata "Direct link to gettiledata")

Overrides URL-template loading. Return tile-local GeoJSON arrays, not geographic geometry or encoded protobuf. The public `layer.getTileData(tileLoadProps)` method can also load and decode data for an externally owned tileset, as shown above.

### `loadOptions` (Object, optional)[​](#loadoptions "Direct link to loadoptions")

Passes options to loaders.gl for URL-template loading. The layer enforces `coordinates: 'local'`, `shape: 'geojson-table'`, and the requested `tileIndex` under the options key of the tile loader: `mvt` for `MVTLoader` (the default) and `mlt` for `MLTLoader`, given in the `loaders` prop for MapLibre Tile (MLT) data. It then normalizes the decoded table to its feature array. Supply decoding options on the shared cache owner's loader rather than on each consumer.

## Multiple Views[​](#multiple-views "Direct link to Multiple Views")

One `MVT2DLayer` can render in simultaneous map and globe views, including map views on either side of zoom 12. It uses geographic geometry for all its scoped views whenever any view requires it: globe rendering or an extruded map below zoom 12. The choice is independent of viewport order. When any scoped view is a globe, planar tile clipping is disabled for the shared sublayers so buffered geometry remains intact.

For independent styling or to keep high-zoom maps on the tile-local rendering path, use separate layers backed by the same tileset and scope them with `viewIds`:

```
const mapLayer = new MVT2DLayer({id: 'map-tiles', data: tileset, viewIds: ['map']});

const globeLayer = new MVT2DLayer({id: 'globe-tiles', data: tileset, viewIds: ['globe']});
```

A change in the aggregate rendering mode invalidates rendered geometry but does not decode again while the content remains cached. Map extrusions below zoom 12 use geographic geometry for latitude-correct meter heights, including off-center features.

## Cartesian tiles[​](#cartesian-tiles "Direct link to Cartesian tiles")

For a floor plan or a projected grid in an `OrthographicView`, use a tileset whose bounding boxes have `left`, `top`, `right` and `bottom` in the view’s units. The standard adapter does this in Cartesian views. For example, a local point at `[0.25, 0.5]` in a 512-unit square starting at the origin picks at `[128, 256]`.

```
import {_MVT2DLayer as MVT2DLayer} from '@deck.gl/geo-layers';



const floor = new MVT2DLayer({

  id: 'floor',

  data: '/floor/{z}/{x}/{y}.mvt',

  viewIds: ['floor-plan'],

  tileSize: 512,

  minZoom: 0,

  maxZoom: 0,

  extent: [0, 0, 512, 512],

  pickable: true

});
```

The layer maps normalized tile coordinates from top to bottom, including grids with decreasing Y. It passes features in grid units to `renderSubLayers` and retains tile-local features in the shared cache. Use separate tilesets for grids with different coordinate systems. This mapping does not reproject a native grid onto a globe.

## Picking and Highlighting[​](#picking-and-highlighting "Direct link to Picking and Highlighting")

`getPickingInfo()` returns Cartesian geometry for native Cartesian tiles and geographic geometry for Web Mercator tiles. It determines conversion from the **picked sublayer**, not the current view, so picks during projection transitions are not converted twice. Decoded content is never mutated by picking or highlighting. Picking info also includes `tile`, `sourceTile`, and `sourceTileSubLayer` from `Tile2DLayer`.

`autoHighlight` and `highlightColor` work per consumer. Highlight indices are resolved against the actual sublayer data, including filtered data returned by a custom `renderSubLayers`. Shared feature IDs do not imply shared hover state.

## Compatibility[​](#compatibility "Direct link to Compatibility")

Binary MVT data, TileJSON URL resolution, and `getRenderedFeatures` are not yet supported by `MVT2DLayer`. Resolve TileJSON to tile templates before creating the layer. Continue using [MVTLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-layer.md) when an existing app requires those APIs. For callbacks, picking and custom tilesets, follow the [Tile2DLayer migration guide](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md#migration). The tile passed to these callbacks is a loaders.gl `Tile2D`.

Geometry conversion supports GeoJSON geometry collections. Buffered geometry is preserved on globes; the layer does not add far-side label occlusion. Owners remain responsible for source attribution. The raster [shared-tileset example](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md) demonstrates the same cache ownership and multi-view architecture used here.
