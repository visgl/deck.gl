# Tileset2D

Choose the tileset that matches your layer. The two classes have the same name but different tile objects, traversal hooks and cache ownership.

| Layers                                                                                                                                                                             | Tileset import                                  | Tile passed to callbacks                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [TileLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md), [MVTLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-layer.md)               | `_Tileset2D` from `@deck.gl/geo-layers`         | [`_Tile2DHeader`](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-header.md) |
| [\_Tile2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md), [\_MVT2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-2d-layer.md) | `Tileset2D` from `@loaders.gl/tiles/tileset-2d` | `Tile2D`                                                                                     |

## Classic layers[​](#classic-layers "Direct link to Classic layers")

`TileLayer` and `MVTLayer` create their own deck.gl tilesets. Keep the 9.x imports for existing subclasses. Use `_Tileset2DProps` and `_TileLoadProps` for classic tileset options and requests.

```
import {TileLayer, _Tileset2D, type _TileLoadProps} from '@deck.gl/geo-layers';



class CustomTileset extends _Tileset2D {

  override getTileId({x, y, z}: _TileLoadProps['index']) {

    return String(z) + '/' + x + '/' + y;

  }

}



const layer = new TileLayer({data: 'tiles/{z}/{x}/{y}.json', TilesetClass: CustomTileset});
```

For a custom hierarchy, see [TileLayer's indexing hooks](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#tileset2d). `getTileIndices` receives `viewport`. The layer passes [tile options](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#properties) to the constructor as `_Tileset2DProps`.

### Runtime API[​](#runtime-api "Direct link to Runtime API")

* `update(viewport, options)` updates selection and schedules requests. The optional second argument supplies `zRange` and `modelMatrix`.
* `tiles`, `selectedTiles` and `visibleTiles` expose cached, selected and visible entries. `getTile(index)` looks up a cached tile.
* `isLoaded`, `needsReload`, `loadingTiles`, `cacheByteSize` and `stats` report cache and request state.
* `getPreloadIndices(viewport, zRange, modelMatrix, modelMatrixInverse)` returns indices for another viewport and restores the current traversal viewport. It does not start requests.
* `setOptions(options)` updates the configuration. `reloadAll()` marks required tiles for reload and drops unused entries. `finalize()` releases the cache.

## Experimental 2D layers[​](#experimental-2d-layers "Direct link to Experimental 2D layers")

Use [loaders.gl Tileset2D](https://loaders.gl/docs/modules/tiles/api-reference/tileset-2d) for `Tile2DLayer` and `MVT2DLayer`. The upstream reference covers `requestScheduler`, `cache`, `onTileDiscard` and the full constructor and lifecycle API. Import `Tileset2DProps`, `Tileset2DAdapter` and `TileLoadProps` from the same loaders.gl module.

To share requests and decoded content, pass one loaders.gl tileset as `data` to each layer. Each view selects and refines tiles independently. The owner calls `tileset.finalize()` after the last consumer detaches. See the [shared tileset example](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md).

## Adapters and coverage[​](#adapters-and-coverage "Direct link to Adapters and coverage")

The experimental layers install `tile2DDeckAdapter` from `@deck.gl/geo-layers` when an external tileset has no adapter. It maps a deck.gl viewport to tile indices and bounds. A custom loaders.gl adapter receives the viewport in `viewState`.

Set `lodStrategy: 'coverage'` on each layer that needs ancestor placeholders. Set request and cache limits on the shared tileset.

## Refinement[​](#refinement "Direct link to Refinement")

`'best-available'` shows loaded selected tiles, falling back to the closest loaded ancestor or loaded descendants while a request is pending. `'no-overlap'` suppresses descendants while a visible ancestor covers them. `'never'` shows only directly selected tiles, so gaps may appear during loading.

For the experimental 2D layers, custom callbacks receive cached tiles and a view-local `setVisible(tile, visible)` function. Selected tiles start visible. This example hides them until their requests succeed.

```
tileset.setOptions({

  refinementStrategy: (tiles, setVisible) => {

    for (const tile of tiles) {

      if (!tile.contentReady) setVisible(tile, false);

    }

  }

});
```
