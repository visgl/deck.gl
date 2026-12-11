# Tile2DLayer

import {Tile2DLayerDemo} from '@site/src/doc-demos/shared-tile-2d-layer';

This layer is available from the private `@deck.gl/proposals/layers` module in a source checkout.

<Tile2DLayerDemo />

`Tile2DLayer` is the tile layer API for new applications. It renders tiled content with independent selection and visibility per view, while multiple layers can reuse the same `Tileset2D`. The existing [`TileLayer`](../geo-layers/tile-layer.md) remains available for compatibility with existing applications and subclasses.

Use `Tile2DLayer` when the same tiled payload should feed multiple views, such as a main map and minimap. The layer keeps selection and visibility state per viewport, while [`Tileset2D`](./tileset-2d.md) owns loading, request scheduling, cache eviction, stats, and TileSource metadata.

The inline demo uses two styled layers and three synchronized views. Toggle **Share tile cache** to compare one tileset with two independently owned caches. [Open the full example](/examples-v10/shared-tile-2d-layer) or [browse its source](https://github.com/visgl/deck.gl/tree/master/examples-v10/proposals/shared-tile-2d-layer). Counts reset on each toggle; visible and cached entries are counted once per cache, not once per view.

```ts
import {Deck, MapView} from '@deck.gl/core';
import {BitmapLayer} from '@deck.gl/layers';
import {Tile2DLayer} from '@deck.gl/proposals/layers';
import {Tileset2D, tile2DDeckAdapter} from '@deck.gl/geo-layers';

const tileset = new Tileset2D<ImageBitmap>({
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

## Installation

Run these commands from the root of a deck.gl source checkout.

```bash
yarn
yarn build
yarn build-private
```

```ts
import {Tile2DLayer} from '@deck.gl/proposals/layers';
import type {Tile2DLayerPickingInfo, Tile2DLayerProps} from '@deck.gl/proposals/layers';

new Tile2DLayer<TileDataT>(...props: Tile2DLayerProps<TileDataT>[]);
```

## Properties

Inherits all properties from base [`Layer`](../core/layer.md). If using the default `renderSubLayers`, supports all [`GeoJSONLayer`](../layers/geojson-layer.md) properties.

### `data` (string | string[] | `Tileset2D` | TileSource, optional) {#data}

- Default: `null`

Accepts the same URL-template input as [`TileLayer`](../geo-layers/tile-layer.md#data), a loaders.gl `TileSource`, or an external `Tileset2D`.

When `data` is a URL template, the layer creates and owns an internal tileset. When `data` is a `TileSource`, the internal tileset uses `TileSource.getTileData()` and adopts supported metadata such as `minZoom`, `maxZoom`, and `boundingBox`. Non-default layer options override that metadata. To override metadata with a default-valued option such as `minZoom: 0` or `extent: null`, pass it explicitly to `Tileset2D.fromTileSource()` and use the resulting external tileset. When `data` is an external `Tileset2D`, the caller owns and finalizes it.

Passing the same `TileSource` to two layers creates **two caches**. To share both loading and content, create one `Tileset2D.fromTileSource(source)` and pass that tileset to both layers.

### `viewIds` (string[] | null, optional) {#viewids}

- Default: `null` (all active views)

Restricts both traversal and rendering to the listed [`View.id`](../core/view.md#id) values. Removing a view or changing this list releases that consumer's selection and cache pins. Use this for differently styled layers assigned to different views:

```ts
const renderSubLayers = layer.props.renderSubLayers;
const original = new Tile2DLayer({
  id: 'original', data: tileset, viewIds: ['left'], renderSubLayers
});
const tinted = new Tile2DLayer({
  id: 'tinted', data: tileset, viewIds: ['right', 'minimap'], renderSubLayers
});
```

`Deck.layerFilter` still controls rendering, but does not restrict tile selection. Use `viewIds` when a layer should not load or retain tiles for other views. An empty array disables this layer in all views.

### `getTileData` (Function, optional) {#gettiledata}

Called for URL-template data with the same tile load props documented by [`TileLayer`](../geo-layers/tile-layer.md#gettiledata). Import `TileLoadProps` for a typed callback parameter; `_TileLoadProps` remains a deprecated compatibility alias. This prop is ignored when `data` is a `TileSource` or external `Tileset2D`.

### `renderSubLayers` (Function, optional) {#rendersublayers}

Receives the loaded tile payload as `props.data` and the shared tile header as `props.tile`. Return one layer, an array of layers, or `null`.

### Tile options

Owned tilesets accept the same core tile options as `TileLayer`: `extent`, `tileSize`, `maxZoom`, `minZoom`, `maxCacheSize`, `maxCacheByteSize`, `lodStrategy`, `zRange`, `maxRequests`, `debounceTime`, `zoomOffset`, `visibleMinZoom`, and `visibleMaxZoom`.

The experimental `_maxNewTilesPerFrame` prop works as in [`TileLayer`](../geo-layers/tile-layer.md#_maxnewtilesperframe). Tiles visible in any of the layer's views are always created right away.

Set the experimental `_preloadTransitionTarget` prop to start loading the tiles at the destination of a camera transition, such as a `FlyToInterpolator` flight, while the camera moves, so the destination fills in sooner once the camera stops. These tiles take request slots from the intermediate frames, so combine the prop with `lodStrategy: 'coverage'` to keep the flight filled in. It needs a view with a controller; see [`Deck._getTransitionTarget`](../core/deck.md#_gettransitiontarget).

Preloading is best effort:

- Destination tiles that do not fit in `maxCacheSize` beside the tiles in use are skipped.
- With a `maxCacheByteSize`, only destination tiles that are already cached are kept; no new ones load, since a tile's size is unknown until it loads.
- A request that is slower than the transition finishes after the camera stops.

`refinementStrategy` supports `'best-available'`, `'no-overlap'`, `'never'`, and custom callbacks. Callbacks receive view-local tile facades: changes to `isVisible` affect only that view, while content and load state come from the common cache.

### Callbacks

`onViewportLoad(tiles, viewport)` fires independently for each enabled view when its selected requests have settled, or its loaded visible selection changes. `viewport.id` identifies that consumer, including when two views select identical tiles. Existing one-argument callbacks continue to work. It does not wait for the other views. Failed requests count as settled; inspect `tile.content` to distinguish missing content. An unchanged loaded view does not emit the callback repeatedly.

`onTileLoad(tile)`, `onTileUnload(tile)`, and `onTileError(error, tile)` observe the shared cache. Each subscribed layer receives these events, including loads requested by other consumers. Keep source-level counters on the tileset rather than summing layer callbacks, which would double-count shared work. The default `onTileError` logs to the console.

### `TilesetClass` (Constructor, optional) {#tilesetclass}

- Default: `Tileset2D`

Custom `Tileset2D` subclass used for layer-owned URL-template and TileSource caches. Ignored when `data` is already a tileset. Tile-index, parent-index, ID, zoom, and metadata hooks remain available for custom pyramids.

## Ownership and Updates

Keep externally owned tilesets stable across React renders and layer reconstruction. Style/accessor updates invalidate only this layer's rendered sublayers. They do not reload shared content. `getTileData` update triggers affect layer-owned caches only; use `tileset.reloadAll()` to reload an externally owned cache for every consumer.

Configure source zoom bounds, refinement, cache size, and request limits on an external tileset, not on its layers. Layers never replace those settings. `viewIds`, `modelMatrix`, and `zRange` remain layer-local traversal settings. Do not share a tileset between incompatible decoders, coordinate conventions, or authentication/load options.

Removing a layer detaches only its consumers. The owner must call `tileset.finalize()` after all consumers are removed. Dispose source-specific resources, such as `ImageBitmap.close()`, in the owner's unload and teardown handling; finalizing the tileset aborts requests but does not dispose application content.

## Migration

For the common URL-template path, change the import and constructor from `TileLayer` to `Tile2DLayer`. `renderSubLayers`, tile callbacks, tile-index hooks, and picking fields retain their familiar shapes. New layers never write sublayers into `tile.layers`; subclasses should use the layer-local rendering hooks rather than mutate shared headers.

Use the compatibility `TileLayer` for existing subclasses that depend on its internal render cache or default-view flags. A tileset's `tile.isSelected` and `tile.isVisible` describe only its legacy default view, not the new per-view consumers. Use tileset stats to inspect the union across consumers.

## Picking

Use `Tile2DLayerPickingInfo` for typed picking callbacks. It includes `tile`, `sourceTile`, and `sourceTileSubLayer`, matching `TileLayerPickingInfo`.

### Native tile matrix grids

Use `createTileMatrixDeckAdapter` from `@deck.gl/geo-layers` with complete
loaders.gl TileMatrix geometry. Pass the resulting adapter as `adapter`
on a layer with a URL template or a `TileSource`. For an external `Tileset2D`,
install the adapter when constructing the tileset.

```ts
const adapter = createTileMatrixDeckAdapter(grid, {
  cacheNamespace: 'orthophoto:2026',
  getViewFrame: viewport => ({
    crs: 'EPSG:32631',
    extent: viewport.getBounds(),
    resolution: 2 ** -viewport.zoom
  })
});

const layer = new Tile2DLayer({
  data: 'https://tiles.example/{tileMatrix}/{y}/{x}.png',
  adapter,
  renderSubLayers
});
```

This conversion assumes an OrthographicView whose coordinates already use the
grid's units. For other views, provide a conversion into the grid's CRS and put
rendered content in the corresponding layer coordinate system. The adapter
selects tiles and preserves source coverage, native matrix identifiers and
bounds. It does not reproject raster or vector content. Use `tileMatrix` for the
service's level identifier and `index.z` for deck.gl's coarse-to-fine rank.
Keep the adapter instance stable across renders (for example, with React's `useMemo`). Replacing the adapter replaces the layer-owned tileset.

The native selector chooses the coarsest matrix whose resolution on both axes meets the target units per pixel. This can select a finer level than XYZ zoom rounding. `minZoom` and `maxZoom` refer to coarse-to-fine matrix ranks. Without an explicit extent, a view below the minimum rank requests no tiles. The loaders.gl WMTS and OGC API Tiles sources expose matrix geometry through `tileGrid`. When integrating a different source, map its zoom limits to native ranks before passing them to the layer.

Use `{y}` for the native row. `{-y}` assumes an XYZ pyramid and is rejected for native matrices. The `{tileMatrix}` token encodes the matrix ID as a URL component, including colons and slashes. Use a custom `getTileData` when a static tile archive requires a different URL convention.

A view frame describes one ordered native extent. Selection across a wrapped antimeridian and full polar or globe coverage require a frame conversion that handles those regions. Automatic wrapped selection is currently unsupported. For a geospatial view, supply `toLngLat` to prioritize requests by their projected outlines. Picking keeps visible native tiles eligible for the GPU picking pass.

Sublayer renderers receive `sourceBounds`, the resolved extent in the tileset's
traversal coordinates. Use it to clip edge raster tiles to the advertised coverage,
including when the bounds arrive asynchronously from a TileSource. A BitmapLayer
renderer can pass `sourceBounds` as `clipBounds` with the
[ClipExtension](../extensions/clip-extension.md) when the bitmap and bounds share
the same coordinate system.
