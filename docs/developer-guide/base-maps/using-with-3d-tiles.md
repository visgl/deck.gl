# Using with 3D Tiles

deck.gl has excellent support for visualizing [3D Tiles](https://www.ogc.org/standard/3dtiles/) tilesets, such as photogrammetric city models from Google Maps or Cesium ion. This guide explains how to set up an application with [Tile3DLayer](../../api-reference/geo-layers/tile-3d-layer.md), use the [TerrainController](../../api-reference/core/terrain-controller.md) for terrain-aware navigation, and overlay your own data layers on top of the 3D surface.

## Basic Setup

The minimal setup involves a `Tile3DLayer` to load the 3D tileset and a `TerrainController` for camera interaction that follows the terrain:

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs groupId="language">
  <TabItem value="ts" label="TypeScript">

```ts
import {Deck, MapView, TerrainController} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';

const deckgl = new Deck({
  views: new MapView({minimumElevation: -500}),
  initialViewState: {
    latitude: 50.089,
    longitude: 14.42,
    zoom: 16,
    pitch: 60,
    bearing: 90
  },
  controller: {type: TerrainController},
  layers: [
    new Tile3DLayer({
      id: 'google-3d-tiles',
      data: 'https://tile.googleapis.com/v1/3dtiles/root.json',
      loadOptions: {
        core: {fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}}
      },
      pickable: '3d',
      operation: 'terrain+draw'
    })
  ]
});
```

  </TabItem>
  <TabItem value="react" label="React">

```tsx
import {DeckGL} from '@deck.gl/react';
import {TerrainController} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';

function App() {
  const layers = [
    new Tile3DLayer({
      id: 'google-3d-tiles',
      data: 'https://tile.googleapis.com/v1/3dtiles/root.json',
      loadOptions: {
        core: {fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}}
      },
      pickable: '3d',
      operation: 'terrain+draw'
    })
  ];

  return (
    <DeckGL
      initialViewState={{
        latitude: 50.089,
        longitude: 14.42,
        zoom: 16,
        pitch: 60,
        bearing: 90
      }}
      controller={{type: TerrainController}}
      layers={layers}
    />
  );
}
```

  </TabItem>
</Tabs>

There are two key props to note:

- **`pickable: '3d'`** - This enables depth picking on the tileset, which is required for the `TerrainController` to determine the terrain elevation under the camera and pointer.
- **`operation: 'terrain+draw'`** - This tells deck.gl to both render the tiles visually _and_ use them as a terrain surface that other layers can be draped on to.

## TerrainController

The [TerrainController](../../api-reference/core/terrain-controller.md) extends `MapController` with terrain-aware navigation. As the user pans and zooms, the camera's elevation automatically adjusts to follow the terrain surface. It also defaults to `rotationPivot: '3d'`, which means the camera rotates around the 3D point under the pointer rather than the map center - providing natural interaction with elevated terrain.

The controller works by picking the terrain elevation at the center of the viewport. For this to work, the layer used as the elevation data source (e.g. `Tile3DLayer`) must be marked with `pickable: '3d'`. Without a `pickable: '3d'` layer in the scene, the controller has no elevation data and will behave like a standard `MapController`.

Without `TerrainController`, the camera will orbit around the sea-level plane, which can cause it to clip through the terrain.

## Below-ellipsoid terrain and clipping

3D Tiles heights are measured from the WGS84 ellipsoid and can be negative, for example along coasts. When the camera looks straight down at high zoom, terrain below elevation 0 can disappear while a slightly tilted camera still shows it. Set `minimumElevation` on the `MapView` to the lowest height in your data, as the example above does with -500 m. A deeper value than needed reduces depth precision.

![Top-down synthetic scene. The cyan surface at −300 m is clipped with the default 0 m floor and visible with a −500 m floor.](/images/using-with-3d-tiles/minimum-elevation-comparison.png)

For a fixed-target standalone `MapView` using the standard `MapController`, the third component of `viewState.position` can shift the camera target vertically. For example, use `position: [0, 0, -2000]` for bathymetry around -2000 m. This does not change `longitude`, `latitude` or `zoom`. It does not replace `minimumElevation`: `position` changes the view, while `minimumElevation` controls the clipping floor.

This example is scoped to the standard `MapController`. `TerrainController` can adjust the framing after its first successful depth pick when the initial camera target is below sea level. Also, `position` is a viewport setting, not a tileset or level-of-detail control; tile loading and selection can still change indirectly because the camera view changes.

With an interleaved Mapbox or MapLibre overlay, the base map controls clipping, so configure its camera instead.

## Integrating Layers with the Terrain

A common use case is overlaying your own 2D data on top of the 3D surface. The [TerrainExtension](../../api-reference/extensions/terrain-extension.md) re-projects 2D layers onto the terrain on the GPU.

To drape a layer:

1. Set `operation: 'terrain+draw'` on the `Tile3DLayer` (so it acts as both a visual layer and a terrain source)
2. Add `TerrainExtension` to the `extensions` prop of any layer that should follow the terrain

```ts
import {GeoJsonLayer} from '@deck.gl/layers';
import {_TerrainExtension as TerrainExtension} from '@deck.gl/extensions';

const layers = [
  // Terrain source
  new Tile3DLayer({
    id: 'google-3d-tiles',
    data: 'https://tile.googleapis.com/v1/3dtiles/root.json',
    loadOptions: {
      core: {fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}}
    },
    pickable: '3d',
    operation: 'terrain+draw'
  }),

  // Draped layer
  new GeoJsonLayer({
    id: 'buildings',
    data: BUILDINGS_GEOJSON_URL,
    stroked: false,
    filled: true,
    getFillColor: [0, 160, 180, 200],
    extensions: [new TerrainExtension()]
  })
];
```

The `TerrainExtension` supports two draw modes via the `terrainDrawMode` prop:

- **`'drape'`** - Overlays the layer as a texture onto the terrain surface. Altitude and extrusion are ignored. Best for flat data like polygons and paths.
- **`'offset'`** - Translates each object vertically by the terrain elevation at its anchor point. Best for 3D objects like icons and scatterplots.

The draw mode is automatically determined from the layer type if not specified.

## Overlaid Layers (non-draped)

Not all layers need to conform to the terrain. Layers without the `TerrainExtension` will render in their own coordinate space as usual. This is useful for UI-like layers (e.g. text labels at fixed altitudes) or data that has its own elevation values.

## Load Options

`loadOptions.core` applies to every request the layer makes, such as the headers that carry an API key. `loadOptions.tileset` is passed to the loaders.gl [Tileset3D](https://loaders.gl/docs/modules/tiles-3d/api-reference/tileset-3d), which decides which tiles to load, draw and keep:

```ts
new Tile3DLayer({
  // ...
  loadOptions: {
    core: {fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}},
    tileset: {
      maximumScreenSpaceError: 20,
      cacheBytes: 512 * 1024 * 1024,
      memoryAdjustedScreenSpaceError: true
    }
  }
})
```

The tileset options that matter most for performance and visual quality:

| Option | Effect |
| --- | --- |
| `maximumScreenSpaceError` | The error in pixels a tile may show before it is replaced by its children. Lower values load more detail, at the cost of more tiles. |
| `cacheBytes` | The target size, in bytes, of the tile content kept in memory. Tiles in view are never evicted. |
| `maximumCacheOverflowBytes` | How far the tiles in view may exceed `cacheBytes` before detail is reduced. |
| `memoryAdjustedScreenSpaceError` | Raises the error limit while memory use is above `cacheBytes + maximumCacheOverflowBytes`, so that fewer tiles are needed. |
| `foveatedScreenSpaceError` | Requests tiles near the center of the view first. Requests toward the edges wait while the camera moves. |
| `skipLevelOfDetail` | Skips intermediate levels of the tree on the way to the detail the view needs. |
| `maximumDrawnScreenSpaceError` | The error in pixels above which a tile that has children is not drawn while those children load. Requires loaders.gl 5.0.8. |
| `maxRequests` | The number of tile requests in flight at once. |

The [Tileset3D constructor](https://loaders.gl/docs/modules/tiles-3d/api-reference/tileset-3d#constructor) reference lists every option and its default. Some defaults differ between 3D Tiles and I3S. See [Caching and memory](https://loaders.gl/docs/modules/tiles-3d/3d-tiles/concepts/caching-and-memory) and [Request scheduling and priorities](https://loaders.gl/docs/modules/tiles-3d/3d-tiles/concepts/request-scheduling-and-priorities) in the loaders.gl documentation for how these interact.

### Cameras near the ground

The defaults suit a map seen from above. A first-person camera, or one that follows a moving object close to the surface, differs in two ways:

- **The nearest ground is at the edge of the view.** `foveatedScreenSpaceError` gives the center of the view priority, so the ground under the camera, at the bottom of the frame, is requested last. A camera that never stops moving keeps those requests waiting. Set `foveatedScreenSpaceError: false` to request tiles by screen-space error alone.
- **Coarse tiles are far from the true surface.** A tile near the root of the tree can be hundreds of meters off, which does not show from above and does from eye height. With `skipLevelOfDetail`, such a tile is drawn while the tiles the view needs are loading. Set `skipLevelOfDetail: false` to refine one level at a time, which makes more requests and draws tiles closer to the wanted detail in the meantime.

```ts
loadOptions: {
  tileset: {
    foveatedScreenSpaceError: false,
    skipLevelOfDetail: false
  }
}
```

While tiles load, a coarse tile stands in for the finer tiles that replace it. Near the camera its surface can cover finer tiles that have already arrived, and objects placed on the ground. From loaders.gl 5.0.8, `maximumDrawnScreenSpaceError` leaves out a tile that has children when its error in pixels is above the limit, so that part of the view stays empty until finer tiles arrive. Lower values leave out more. Set it to `Infinity` to always draw the coarse tile, which suits a map seen from above where a gap shows more than a coarse surface.

## Displaying Credits

Many 3D tile providers (including Google) require that copyright information embedded in the tiles is displayed to the user. The `onTraversalComplete` callback on the `Tile3DLayer` load options can be used to extract this information from the currently visible tiles:

```ts
const [credits, setCredits] = useState('');

const onTraversalComplete = (selectedTiles) => {
  const uniqueCredits = new Set();
  selectedTiles.forEach(tile => {
    const {copyright} = tile.content.gltf.json.asset;
    copyright.split(';').forEach(uniqueCredits.add, uniqueCredits);
  });
  setCredits([...uniqueCredits].join('; '));
  return selectedTiles;
};

new Tile3DLayer({
  // ...
  loadOptions: {
    tileset: {onTraversalComplete}
  }
})
```

The credits string updates as the user navigates and new tiles become visible. Render it in a corner of the viewport to comply with the provider's attribution requirements.

## Examples

- [Google 3D Tiles](https://deck.gl/examples/google-3d-tiles) - Photogrammetric city model with draped GeoJSON buildings
