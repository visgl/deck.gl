# Tile2DLayer

![Since v10.0](https://img.shields.io/badge/Since-v10.0-green.svg?style=flat-square)![Experimental](https://img.shields.io/badge/status-Experimental-orange.svg?style=flat-square)

<!-- -->

Import this layer as `_Tile2DLayer` from `@deck.gl/geo-layers` or `deck.gl`. Its API is experimental and may change.

Loading the interactive shared-tileset demo...

`Tile2DLayer` renders tiled content across multiple views. Each view selects tiles independently, and multiple layers can reuse the same `Tileset2D`. The existing [`TileLayer`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md) remains available for compatibility with existing applications and subclasses.

Use `Tile2DLayer` when the same tiled payload should feed multiple views, such as a main map and minimap. The layer keeps selection and visibility state per viewport, while [`Tileset2D`](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md) owns loading, request scheduling, cache eviction, stats, and TileSource metadata.

The inline demo uses two styled layers and three synchronized views. Toggle **Share tile cache** to compare one tileset with two independently owned caches. [Browse the example source](https://github.com/visgl/deck.gl/tree/master/test/apps/examples-v10/proposals/shared-tile-2d-layer). Counts reset on each toggle; visible and cached entries are counted once per cache, not once per view.

```
import {Deck, MapView} from '@deck.gl/core';

import {BitmapLayer} from '@deck.gl/layers';

import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';

import type {Viewport} from '@deck.gl/core';

import {_Tile2DLayer as Tile2DLayer, tile2DDeckAdapter} from '@deck.gl/geo-layers';



const tileset = new Tileset2D<ImageBitmap, Viewport>({

  adapter: tile2DDeckAdapter,

  minZoom: 0,

  maxZoom: 19,

  getTileData: async ({index, signal}) => {

    const {x, y, z} = index;

    const response = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {signal});

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    return createImageBitmap(await response.blob());

  }

});



const layer = new Tile2DLayer<ImageBitmap>({

  id: 'shared-raster-tiles',

  data: tileset,

  renderSubLayers: props => {

    const [[west, south], [east, north]] = props.tile.boundingBox;

    return new BitmapLayer(props, {

      data: null,

      image: props.data,

      bounds: [west, south, east, north]

    });

  }

});



new Deck({

  views: [

    new MapView({id: 'main', controller: true}),

    new MapView({id: 'minimap', x: 16, y: 16, width: 240, height: 160})

  ],

  initialViewState: {longitude: -122.4, latitude: 37.74, zoom: 11},

  layers: [layer]

});
```

## Installation[​](#installation "Direct link to Installation")

```
import {_Tile2DLayer as Tile2DLayer} from '@deck.gl/geo-layers';

import type {Tile2DLayerPickingInfo, Tile2DLayerProps} from '@deck.gl/geo-layers';



new Tile2DLayer<TileDataT>(...props: Tile2DLayerProps<TileDataT>[]);
```

## Properties[​](#properties "Direct link to Properties")

Inherits all properties from base [`Layer`](https://deck.gl/next/docs/api-reference/core/layer.md). If using the default `renderSubLayers`, supports all [`GeoJSONLayer`](https://deck.gl/next/docs/api-reference/layers/geojson-layer.md) properties.

### `data` (string | string\[] | `Tileset2D` | TileSource, optional)[​](#data "Direct link to data")

* Default: `null`

Accepts the same URL-template input as [`TileLayer`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#data), a loaders.gl `TileSource`, or an external `Tileset2D`.

When `data` is a URL template, the layer creates and owns an internal tileset. When `data` is a `TileSource`, the internal tileset uses `TileSource.getTileData()` and adopts supported metadata such as `minZoom`, `maxZoom`, and `boundingBox`. Non-default layer options override that metadata. To override metadata with a default-valued option such as `minZoom: 0` or `extent: null`, pass it explicitly to `Tileset2D.fromTileSource()` and use the resulting external tileset. When `data` is an external `Tileset2D`, the caller owns and finalizes it.

Passing the same `TileSource` to two layers creates **two caches**. To share both loading and content, create one `Tileset2D.fromTileSource(source)` and pass that tileset to both layers.

### `viewIds` (string\[] | null, optional)[​](#viewids "Direct link to viewids")

* Default: `null` (all active views)

Restricts both traversal and rendering to the listed [`View.id`](https://deck.gl/next/docs/api-reference/core/view.md#id) values. Removing a view or changing this list releases that consumer's selection and cache pins. Use this for differently styled layers assigned to different views:

```
const renderSubLayers = layer.props.renderSubLayers;

const original = new Tile2DLayer({

  id: 'original', data: tileset, viewIds: ['left'], renderSubLayers

});

const tinted = new Tile2DLayer({

  id: 'tinted', data: tileset, viewIds: ['right', 'minimap'], renderSubLayers

});
```

`Deck.layerFilter` still controls rendering, but does not restrict tile selection. Use `viewIds` when a layer should not load or retain tiles for other views. An empty array disables this layer in all views.

### `getTileData` (Function, optional)[​](#gettiledata "Direct link to gettiledata")

For URL templates, the callback receives `TileLoadProps` from `@loaders.gl/tiles/tileset-2d`, including `index`, `url`, `bbox` and `signal`. This prop is ignored when `data` is a `TileSource` or external `Tileset2D`.

### `renderSubLayers` (Function, optional)[​](#rendersublayers "Direct link to rendersublayers")

Receives the loaded tile payload as `props.data` and the loaders.gl `Tile2D` as `props.tile`. Return one layer, an array of layers, or `null`. Pass sublayer-specific props inside `renderSubLayers` with `updateTriggers` rather than on `Tile2DLayer` to avoid invalidating cached sublayers on re-render; see [`TileLayer.renderSubLayers`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#rendersublayers).

### Tile options[​](#tile-options "Direct link to Tile options")

Owned tilesets accept the same core tile options as `TileLayer`: `extent`, `tileSize`, `maxZoom`, `minZoom`, `maxCacheSize`, `maxCacheByteSize`, `lodStrategy`, `zRange`, `maxRequests`, `debounceTime`, `zoomOffset`, `visibleMinZoom`, and `visibleMaxZoom`.

The experimental `_maxNewTilesPerFrame` prop works as in [`TileLayer`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#_maxnewtilesperframe). Tiles visible in any of the layer's views are always created right away.

#### `_preloadTransitionTarget` (boolean, optional)[​](#_preloadtransitiontarget "Direct link to _preloadtransitiontarget")

* Default: `false`

Set the experimental `_preloadTransitionTarget` prop to start loading the tiles at the destination of a camera transition, such as a `FlyToInterpolator` flight, while the camera moves, so the destination fills in sooner once the camera stops. These tiles take request slots from the intermediate frames, so combine the prop with `lodStrategy: 'coverage'` to keep the flight filled in. It needs a view with a controller; see [`Deck._getTransitionTarget`](https://deck.gl/next/docs/api-reference/core/deck.md#_gettransitiontarget).

Preloading is best effort:

* Destination tiles that do not fit in `maxCacheSize` beside the tiles in use are skipped.
* With a finite `maxCacheByteSize`, loaders.gl admits one speculative request before the first payload size is known. It then reserves space using the largest observed tile size.
* A request that is slower than the transition finishes after the camera stops.

#### `refinementStrategy` (string | Function, optional)[​](#refinementstrategy "Direct link to refinementstrategy")

* Default: `'best-available'`

Supports the built-in [TileLayer strategies](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#refinementstrategy). For custom refinement, use the loaders.gl [callback](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md#refinement) and its view-local `setVisible` function.

### Callbacks[​](#callbacks "Direct link to Callbacks")

#### `onViewportLoad` (Function, optional)[​](#onviewportload "Direct link to onviewportload")

* Default: `null`

`onViewportLoad(tiles, viewport)` fires independently for each enabled view when its selected requests have settled, or its loaded visible selection changes. `viewport.id` identifies that consumer, including when two views select identical tiles. Existing one-argument callbacks continue to work. It does not wait for the other views. Failed requests count as settled. Check `tile.contentState` to distinguish failures from successful empty responses. An unchanged loaded view does not emit the callback repeatedly.

The tile callbacks below observe the shared cache. Each subscribed layer receives these events, including loads requested by other consumers. Keep source-level counters on the tileset to count each event once.

#### `onTileLoad` (Function, optional)[​](#ontileload "Direct link to ontileload")

* Default: `() => {}`

Called as `onTileLoad(tile)` when a tile loads. See [`TileLayer.onTileLoad`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#ontileload).

#### `onTileUnload` (Function, optional)[​](#ontileunload "Direct link to ontileunload")

* Default: `() => {}`

Called as `onTileUnload(tile)` when a tile is evicted. See [`TileLayer.onTileUnload`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#ontileunload).

#### `onTileError` (Function, optional)[​](#ontileerror "Direct link to ontileerror")

* Default: logs the error to the console

Called as `onTileError(error, tile)` when a tile fails to load. See [`TileLayer.onTileError`](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#ontileerror).

### `TilesetClass` (Constructor, optional)[​](#tilesetclass "Direct link to tilesetclass")

* Default: `Tileset2D` from `@loaders.gl/tiles/tileset-2d`

Custom `Tileset2D` subclass used for layer-owned URL-template and TileSource caches. Ignored when `data` is already a tileset. Tile-index, parent-index, ID, zoom, and metadata hooks remain available for custom pyramids.

### `adapter` (Object, optional)[​](#adapter "Direct link to adapter")

* Default: `null`

A loaders.gl `Tileset2DAdapter<Viewport>` for a layer-owned tileset. Replacing it creates a new tileset. For a shared tileset, set the adapter on the tileset itself. See [Native tile matrix grids](#native-tile-matrix-grids).

## Native tile matrix grids[​](#native-tile-matrix-grids "Direct link to Native tile matrix grids")

Use `_createTileMatrixDeckAdapter` for a WMTS service with a projected grid and named resolution levels. The grid must include complete tile matrix geometry. This orthographic example assumes the viewport already uses the grid's coordinates and one world unit per pixel at zoom zero.

```
import {_createTileMatrixDeckAdapter, _Tile2DLayer} from '@deck.gl/geo-layers';



const adapter = _createTileMatrixDeckAdapter(grid, {

  cacheNamespace: 'orthophoto-v1',

  getViewFrame: viewport => ({

    crs: grid.tileMatrixSet.crs,

    extent: viewport.getBounds(),

    resolution: 2 ** -viewport.zoom

  })

});



const layer = new _Tile2DLayer({

  data: 'https://example.com/tiles/{tileMatrix}/{y}/{x}.png',

  adapter,

  renderSubLayers

});
```

`{tileMatrix}` is the URL-encoded native identifier. Use `{y}` for the native row. The XYZ inversion `{-y}` is unavailable for these grids. `minZoom` and `maxZoom` refer to coarse-to-fine matrix ranks. `visibleMinZoom` and `visibleMaxZoom` still refer to the Deck viewport zoom. Change the namespace when grid geometry or content changes. Supply a custom `getViewFrame` for other projections and render the tile using its native `tile.bbox`. Nonidentity model matrices and elevation ranges are unsupported.

For vector tiles in a Cartesian view, [MVT2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-2d-layer.md#cartesian-tiles) can place local features in the native tile bounds. The grid and view must use the same coordinate system.

The renderer receives `sourceBounds` as `[minX, minY, maxX, maxY]` from source metadata or `null` when unavailable. Convert these bounds to the grid CRS before clipping if the source reports geographic coordinates.

## Loading and rendering[​](#loading-and-rendering "Direct link to Loading and rendering")

Use `onViewportLoad` to react when requests settle. For a screenshot, check `layer.isLoaded` in Deck’s `onAfterRender`. A visible tile can still be waiting for its sublayers during the data callback. A renderer that returns `null` or an empty list finishes immediately.

### `getTileLoadingState(viewId?)`[​](#gettileloadingstate "Direct link to gettileloadingstate")

Returns `{loaded, failed, pending}` for the selected tiles of one enabled view. Omit the ID to count each tile once across this layer’s views, excluding other consumers of the shared tileset. Returns `null` before selection or for an inactive view. Successful empty tiles count as loaded. Canceled and expired requests count as pending while selected.

```
// In onAfterRender, using the current Tile2DLayer or MVT2DLayer instance.

const status = layer.getTileLoadingState('main');

if (status && !status.pending && !status.failed && layer.isLoaded) {

  captureFrame();

}
```

The counts describe requests. `isLoaded` also waits for visible sublayers across all enabled views. A failed request settles without blocking rendering.

## Ownership and Updates[​](#ownership-and-updates "Direct link to Ownership and Updates")

Keep externally owned tilesets stable across React renders and layer reconstruction. Style/accessor updates invalidate only this layer's rendered sublayers. They do not reload shared content. `getTileData` update triggers affect layer-owned caches only; use `tileset.reloadAll()` to reload an externally owned cache for every consumer.

Configure source zoom bounds, refinement, cache size, and request limits on an external tileset, not on its layers. Layers never replace those settings. `lodStrategy`, `viewIds`, `modelMatrix`, and `zRange` remain layer-local traversal settings. Do not share a tileset between incompatible decoders, coordinate conventions, or authentication/load options.

Removing a layer detaches only its consumers. The owner must call `tileset.finalize()` after all consumers are removed. Dispose source-specific resources, such as `ImageBitmap.close()`, in the owner's unload and teardown handling; finalizing the tileset aborts requests but does not dispose application content.

## Migration[​](#migration "Direct link to Migration")

For URL templates, import `_Tile2DLayer as Tile2DLayer` from `@deck.gl/geo-layers` and change the layer constructor. If you use callbacks, picking or a custom tileset, update these parts too.

* `renderSubLayers`, tile callbacks and picking info receive a loaders.gl `Tile2D`. Replace `tile.isLoaded` with `tile.isSettled` to include failed requests or `tile.contentReady` to check for success.
* Each view tracks selection and visibility. Use [view-local refinement](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md#refinement) instead of mutating `tile.isVisible` or `tile.isSelected`. Keep rendered sublayers in the layer. Shared tiles have no `layers` field.
* Extend `Tileset2D` from `@loaders.gl/tiles/tileset-2d` for `TilesetClass`. Read the viewport from `options.viewState` in `getTileIndices`.

Keep [TileLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md) for subclasses that depend on `Tile2DHeader` or the classic render cache.

## Picking[​](#picking "Direct link to Picking")

Use `Tile2DLayerPickingInfo` for typed picking callbacks. It includes `tile`, `sourceTile`, and `sourceTileSubLayer`, with loaders.gl tiles in the `tile` and `sourceTile` fields.
