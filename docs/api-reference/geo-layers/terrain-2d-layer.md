# Terrain2DLayer

<p className="badges">
  <img src="https://img.shields.io/badge/Since-v10.0-green.svg?style=flat-square" alt="Since v10.0" />
  <img src="https://img.shields.io/badge/status-Experimental-orange.svg?style=flat-square" alt="Experimental" />
</p>

Import this layer as `_Terrain2DLayer` from `@deck.gl/geo-layers` or `deck.gl`. Its API is experimental and may change.

`Terrain2DLayer` draws terrain height fields from a loaders.gl `TerrainSource` in an orthographic Cartesian view. The source grid coordinates must use the same Cartesian units as the view. One [`Tileset2D`](../proposals/tileset-2d.md) can share requests and decoded height fields across multiple layer instances or views. Each layer builds its own drawable meshes.

```ts
import {OrthographicView} from '@deck.gl/core';
import {_Terrain2DLayer as Terrain2DLayer, Tileset2D} from '@deck.gl/geo-layers';
import type {TerrainSourceTile} from '@loaders.gl/tiles/terrain';

// terrainSource is a TerrainSource configured for the application's height grid.
const tileset = Tileset2D.fromTileSource<TerrainSourceTile>(terrainSource);
const views = [
  new OrthographicView({id: 'left', width: '50%', controller: true}),
  new OrthographicView({id: 'right', x: '50%', width: '50%', controller: true})
];
const layers = [
  new Terrain2DLayer({id: 'terrain-left', data: tileset, viewIds: ['left']}),
  new Terrain2DLayer({id: 'terrain-right', data: tileset, viewIds: ['right']})
];
```

## Properties

The layer inherits [Tile2DLayer properties](./tile-2d-layer.md#properties), with a terrain-specific `data` prop and default mesh renderer. Use `Terrain2DLayerProps` to type the layer's props.

### `data` (`Tileset2D<TerrainSourceTile>`, required) {#data}

A tileset containing terrain height fields. The application owns this tileset and calls `tileset.finalize()` after removing all of its consumers.

### `color` (Color, optional) {#color}

Solid mesh color. Default is `[255, 255, 255, 255]`.

Use [TerrainLayer](./terrain-layer.md) for geospatial terrain or textured terrain meshes.
