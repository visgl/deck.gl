# Terrain2DLayer

![Since v10.0](https://img.shields.io/badge/Since-v10.0-green.svg?style=flat-square)![Experimental](https://img.shields.io/badge/status-Experimental-orange.svg?style=flat-square)

Import this layer as `_Terrain2DLayer` from `@deck.gl/geo-layers` or `deck.gl`. Its API is experimental and may change.

`Terrain2DLayer` draws terrain height fields from a loaders.gl `TerrainSource` in an orthographic Cartesian view. The source grid coordinates must use the same Cartesian units as the view. One [loaders.gl `Tileset2D`](https://loaders.gl/docs/modules/tiles/api-reference/tileset-2d) can share requests and decoded height fields across multiple layer instances or views. Each layer builds its own drawable meshes.

Use [TerrainLayer](https://deck.gl/next/docs/api-reference/geo-layers/terrain-layer.md) for geospatial terrain or textured terrain meshes.

The two views below share a [loaders.gl TerrainSource](https://loaders.gl/docs/modules/tiles/api-reference/terrain-source) and draw the same height field in different colors.

![Two views of a shared height field, in teal and ochre](/next/assets/images/terrain-2d-views-a8a15153529284d604b87baf495dfda1.png)

```
import {Deck, OrthographicView} from '@deck.gl/core';

import {_Terrain2DLayer as Terrain2DLayer} from '@deck.gl/geo-layers';

import {TerrainSource} from '@loaders.gl/tiles/terrain';



const terrainSource = new TerrainSource({

  metadata: {minZoom: 0, maxZoom: 0},

  loadTile: async () => ({

    width: 4,

    height: 4,

    heights: new Float32Array([0, 0, 1, 0, 0, 4, 7, 0, 1, 6, 2, 0, 0, 1, 0, 0]),

    origin: [32, 48] as const,

    columnStep: [4, 0] as const,

    rowStep: [0, 4] as const,

    registration: 'vertex' as const,

    heightReference: 'ellipsoid'

  })

});

const {tileset} = terrainSource;

const deck = new Deck({

  views: [

    new OrthographicView({id: 'left', width: '50%', controller: true}),

    new OrthographicView({id: 'right', x: '50%', width: '50%', controller: true})

  ],

  initialViewState: {target: [38, 54, 8], zoom: 5},

  layers: [

    new Terrain2DLayer({id: 'left-mesh', data: tileset, viewIds: ['left'], color: [57, 150, 154]}),

    new Terrain2DLayer({id: 'right-mesh', data: tileset, viewIds: ['right'], color: [204, 137, 65]})

  ]

});
```

## Properties[​](#properties "Direct link to Properties")

The layer inherits [Tile2DLayer properties](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md#properties), with a terrain-specific `data` prop and default mesh renderer. Use `Terrain2DLayerProps` to type the layer's props.

### `data` (`Tileset2D<TerrainSourceTile>`, required)[​](#data "Direct link to data")

A tileset containing terrain height fields. Pass `terrainSource.tileset` to each layer to share the source’s cache and scheduler. The application owns the source. Removing the last layer releases its meshes and leaves cached height fields available for later consumers. Call `terrainSource.finalize()` when the application is finished with the source.

### `color` (Color, optional)[​](#color "Direct link to color")

* Default: `[255, 255, 255, 255]`

Solid mesh color. With Deck’s `normalizedColors` enabled, plain arrays use values from 0 to 1. Byte arrays retain their encoding.

### `renderSubLayers` (Function, optional)[​](#rendersublayers "Direct link to rendersublayers")

* Default: `null` (built-in mesh renderer)

To replace the default mesh renderer, supply `renderSubLayers`. Its `data` is the decoded `TerrainSourceTile`.
