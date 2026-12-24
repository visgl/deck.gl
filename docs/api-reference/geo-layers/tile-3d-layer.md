# Tile3DLayer

The `Tile3DLayer` renders 3d tiles data formatted according to the [3D Tiles Specification](https://www.opengeospatial.org/standards/3DTiles) and [ESRI I3S](https://github.com/Esri/i3s-spec), supported by the [Tiles3DLoader](https://loaders.gl/docs/modules/tiles-3d/3d-tiles/api-reference/tiles-3d-loader).

Tile3DLayer is a [CompositeLayer](../core/composite-layer.md). Base on each tile type, it uses a [PointCloudLayer](../layers/point-cloud-layer.md), a [ScenegraphLayer](../mesh-layers/scenegraph-layer.md) or [SimpleMeshLayer](../mesh-layers/simple-mesh-layer.md) to render the geometries.

References
- [3D Tiles](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification)
- [ESRI I3S](https://github.com/Esri/i3s-spec)

## Example

### Load 3D Tiles from Cesium ION


import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs groupId="language">
  <TabItem value="js" label="JavaScript">

```js
import {Deck} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {resolveCesiumIonTileset} from '@loaders.gl/tiles-3d/3d-tiles';

// Set up Ion account: https://cesium.com/docs/tutorials/getting-started/#your-first-app
// Resolves the tileset url of the ion asset and a credential for its endpoint
const ionTileset = await resolveCesiumIonTileset('<ion_access_token_for_your_asset>', 43978);

const layer = new Tile3DLayer({
  id: 'tile-3d-layer',
  // Tileset json file url
  data: ionTileset.url,
  loadOptions: {
    // Sends the endpoint access token with the tileset and tile requests
    core: {credentials: ionTileset.credentials}
  },
  onTilesetLoad: tileset => {
    // Recenter to cover the tileset
    const {cartographicCenter, zoom} = tileset;
    deckInstance.setProps({
      initialViewState: {
        longitude: cartographicCenter[0],
        latitude: cartographicCenter[1],
        zoom
      }
    });
  },
  pointSize: 2
});

const deckInstance = new Deck({
  initialViewState: {
    longitude: 10,
    latitude: 50,
    zoom: 2
  },
  controller: true,
  layers: [layer]
});
```

  </TabItem>
  <TabItem value="ts" label="TypeScript">

```ts
import {Deck} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {resolveCesiumIonTileset} from '@loaders.gl/tiles-3d/3d-tiles';
import type {Tileset3D} from '@loaders.gl/tiles-3d/tileset';

// Set up Ion account: https://cesium.com/docs/tutorials/getting-started/#your-first-app
// Resolves the tileset url of the ion asset and a credential for its endpoint
const ionTileset = await resolveCesiumIonTileset('<ion_access_token_for_your_asset>', 43978);

const layer = new Tile3DLayer({
  id: 'tile-3d-layer',
  // Tileset json file url
  data: ionTileset.url,
  loadOptions: {
    // Sends the endpoint access token with the tileset and tile requests
    core: {credentials: ionTileset.credentials}
  },
  onTilesetLoad: (tileset: Tileset3D) => {
    // Recenter to cover the tileset
    const {cartographicCenter, zoom} = tileset;
    deckInstance.setProps({
      initialViewState: {
        longitude: cartographicCenter[0],
        latitude: cartographicCenter[1],
        zoom
      }
    });
  },
  pointSize: 2
});

const deckInstance = new Deck({
  initialViewState: {
    longitude: 10,
    latitude: 50,
    zoom: 2
  },
  controller: true,
  layers: [layer]
});
```

  </TabItem>
  <TabItem value="react" label="React">

```tsx
import React, {useEffect, useState} from 'react';
import {DeckGL} from '@deck.gl/react';
import {Tile3DLayer} from '@deck.gl/react/geo-layers';
import {resolveCesiumIonTileset} from '@loaders.gl/tiles-3d/3d-tiles';
import type {MapViewState} from '@deck.gl/core';
import type {Tileset3D} from '@loaders.gl/tiles-3d/tileset';
import type {CesiumIonTilesetMetadata} from '@loaders.gl/tiles-3d/3d-tiles';

function App() {
  const [initialViewState, setInitialViewState] = useState<MapViewState>({
    longitude: 10,
    latitude: 50,
    zoom: 2
  });
  const [ionTileset, setIonTileset] = useState<CesiumIonTilesetMetadata | null>(null);

  useEffect(() => {
    // Set up Ion account: https://cesium.com/docs/tutorials/getting-started/#your-first-app
    // Resolves the tileset url of the ion asset and a credential for its endpoint
    resolveCesiumIonTileset('<ion_access_token_for_your_asset>', 43978).then(setIonTileset, console.error);
  }, []);

  return (
    <DeckGL initialViewState={initialViewState} controller>
      {ionTileset && (
        <Tile3DLayer
          id="tile-3d-layer"
          // Tileset json file url
          data={ionTileset.url}
          loadOptions={{
            // Sends the endpoint access token with the tileset and tile requests
            core: {credentials: ionTileset.credentials}
          }}
          onTilesetLoad={(tileset: Tileset3D) => {
            // Recenter to cover the tileset
            const {cartographicCenter, zoom} = tileset;
            setInitialViewState({
              longitude: cartographicCenter[0],
              latitude: cartographicCenter[1],
              zoom
            });
          }}
          pointSize={2}
        />
      )}
    </DeckGL>
  );
}
```

  </TabItem>
</Tabs>


### Load I3S Tiles from ArcGIS

```ts
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {I3SLoader} from '@loaders.gl/tiles-3d/i3s';

const layer = new Tile3DLayer({
  id: 'tile-3d-layer',
  // Tileset entry point: Indexed 3D layer file url
  data: 'https://tiles.arcgis.com/tiles/z2tnIkrLQ2BRzr6P/arcgis/rest/services/SanFrancisco_Bldgs/SceneServer/layers/0',
  loaders: [I3SLoader]
});
```

### Load 3D Tiles from Google Maps

```ts
import {Tile3DLayer} from '@deck.gl/geo-layers';

const layer = new Tile3DLayer({
  id: 'tile-3d-layer',
  data: 'https://tile.googleapis.com/v1/3dtiles/root.json',
  loadOptions: {
    // https://developers.google.com/maps/documentation/tile/3d-tiles
    core: {fetch: {headers: {'X-GOOG-API-KEY': '<google_maps_api_key>'}}}
  }
});
```


## Installation

To install the dependencies:

```bash
npm install deck.gl
# or
npm install @deck.gl/core @deck.gl/layers @deck.gl/mesh-layers @deck.gl/geo-layers
```

```ts
import {Tile3DLayer} from '@deck.gl/geo-layers';
import type {Tile3DLayerProps} from '@deck.gl/geo-layers';

new Tile3DLayer<TileDataT>(...props: Tile3DLayerProps<TileDataT>[]);
```

To use pre-bundled scripts:

```html
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<!-- or -->
<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/mesh-layers@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/geo-layers@^10.0.0/dist.min.js"></script>
```

```js
new deck.Tile3DLayer({});
```

For data below the WGS84 ellipsoid, set [`MapView.minimumElevation`](../core/map-view.md#minimumelevation) to the lowest elevation you need to see in top-down views.

## Properties

Inherits from all [Base Layer](../core/layer.md) and [CompositeLayer](../core/composite-layer.md) properties.

Along with other options as below,

### Render Options

#### `opacity` (number, Optional) {#opacity}

- Default `1.0`

The opacity of the layer. The same as defined in [layer](../core/layer.md).

#### `pointSize` (number, Optional) {#pointsize}

- Default `1.0`

Global radius of all points in pixels.
This value is only applied when [tile format](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification#introduction) is `pnts`.

#### `_maxNewTilesPerFrame` (number, optional) {#_maxnewtilesperframe}

Experimental. Limits how many loaded glTF tiles (`b3dm`, `i3dm` and `glb`) get new sublayers per frame.
Creating a sublayer uploads tile data to the GPU. Set this to a positive integer to spread the work
over several frames when many tiles arrive at once.

The layer prioritizes siblings, but a group can span frames. A previously drawn parent can stay
visible until its replacements draw. Point clouds, meshes and updates to existing sublayers do not
count toward the limit.

- Default: no limit

### Data Properties

#### `data` (string) {#data}

- A URL to fetch tiles entry point of `3D Tiles` [Tileset JSON](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification#tileset-json) file or `Indexed 3D Scene Layer` file [I3S](https://github.com/Esri/i3s-spec).

#### `loaders` (Loader[], optional) {#loaders}

Default `[]`

The first loader in the array decodes the fetched tiles. Available options are [`Tiles3DLoader`](https://loaders.gl/docs/modules/tiles-3d/3d-tiles/api-reference/tiles-3d-loader), which is used when the array is empty, and [`I3SLoader`](https://loaders.gl/docs/modules/tiles-3d/i3s/api-reference/i3s-loader).

Cesium ion tilesets use the default `Tiles3DLoader`. Resolve the tileset url and endpoint credential with `resolveCesiumIonTileset` from `@loaders.gl/tiles-3d/3d-tiles`, then pass them as `data` and `loadOptions.core.credentials`, as in the [example](#load-3d-tiles-from-cesium-ion).

#### `loadOptions` (object, Optional) {#loadoptions}

On top of the [default options](../core/layer.md#loadoptions), also support the following keys:

- `core.credentials`: credentials sent with the tileset and tile requests, such as the `credentials` returned by `resolveCesiumIonTileset`
- `core.fetch`: fetch options, such as request headers
- `3d-tiles`: options for the `Tiles3DLoader`
- `i3s`: options for the `I3SLoader`.
- `tileset`: Forward parameters to the [`Tileset3D`](https://loaders.gl/docs/modules/tiles-3d/api-reference/tileset-3d#constructor) instance after fetching the tileset metadata. See [Load Options](../../developer-guide/base-maps/using-with-3d-tiles.md#load-options) for the options that matter most.

```ts
import {resolveCesiumIonTileset} from '@loaders.gl/tiles-3d/3d-tiles';
import {Tile3DLayer} from '@deck.gl/geo-layers';

const ionTileset = await resolveCesiumIonTileset('<ion_access_token_for_your_asset>', 43978);

const layer = new Tile3DLayer({
  id: 'tile-3d-layer',
  data: ionTileset.url,
  loadOptions: {
    tileset: {
      throttleRequests: false,
    },
    core: {credentials: ionTileset.credentials}
  }
})
```

#### `pickable` (boolean, Optional) {#pickable}

- Default: false

When [`picking`](../../developer-guide/custom-layers/picking.md) is enabled, `info.object` will be a [Tile3DHeader](https://loaders.gl/docs/specifications/category-3d-tiles#tileheader-fields) object.

### Data Accessors

#### `getPointColor` ([Accessor&lt;Color&gt;](../../developer-guide/using-layers.md#accessors), Optional) {#getpointcolor}

- Default `[0, 0, 0, 255]`

The rgba color at the target, in `r, g, b, [a]`. Each component is in the 0-255 range.
This value is only applied when [tile format](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification#introduction) is `pnts` and no [color properties](https://github.com/AnalyticalGraphicsInc/3d-tiles/blob/master/specification/TileFormats/PointCloud/README.md#point-colors) are defined in point cloud tile file.

### Callbacks

#### `onTilesetLoad` (Function, optional) {#ontilesetload}
`onTilesetLoad` is a function that is called when Tileset JSON file is loaded. [Tileset](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification#tileset-json) object is passed in the callback.

- Default: `onTilesetLoad: (tileset) => {}`

#### `onTileLoad` (Function, optional) {#ontileload}

`onTileLoad` is a function that is called when a tile in the tileset hierarchy is loaded. [Tile3D](https://loaders.gl/docs/modules/tiles-3d/api-reference/tile-3d) object is passed in the callback.

- Default: `onTileLoad: (tileHeader) => {}`

#### `onTileUnload` (Function, optional) {#ontileunload}

`onTileUnload` is a function that is called when a tile is unloaded. [Tile3D](https://loaders.gl/docs/modules/tiles-3d/api-reference/tile-3d) object is passed in the callback.

- Default: `onTileUnload: (tileHeader) => {}`

#### `onTileError` (Function, optional) {#ontileerror}

`onTileError` is a function that is called when a tile failed to load.

- Default: `onTileError: (tileHeader, url, message) => {}`
  - `url`: the url of the failed tile.
  - `message`: the error message.

#### `_getMeshColor` (Function, optional) {#_getmeshcolor}
`_getMeshColor` is a function which allows to change color of mesh based on properties of [tileHeader](https://loaders.gl/docs/specifications/category-3d-tiles#tileheader-fields) object.
It recieves `tileHeader` object as argument and return type is array of [r, g, b] values in the 0-255 range.
This value is only applied when tile format is `mesh`.
Can be used only for I3S debugging purposes.

- Default: `_getMeshColor: (tileHeader) => [255, 255, 255]`

## Sub Layers

The Tile3DLayer renders the following sublayers based on tile [format](https://github.com/AnalyticalGraphicsInc/3d-tiles/tree/master/specification#introduction):

* `scenegraph` - a [ScenegraphLayer](../mesh-layers/scenegraph-layer.md) rendering all the tiles with Batched 3D Model format (`b3dm`) or Instanced 3D Model format (`i3dm`).
  - `_lighting` is default to `pbr`.
* `pointcloud` - a [PointCloudLayer](../layers/point-cloud-layer.md) rendering all the tiles with Point Cloud format (`pnts`).
* `mesh` - a [SimpleMeshLayer](../mesh-layers/simple-mesh-layer.md) rendering all the tiles ESRI `MeshPyramids` data.

Follow [CompositeLayer](../core/composite-layer.md#_sublayerprops) and example in this layer doc to see how to override sub layer props.

## Remarks

- The `Tile3DLayer` can be rendered in multiple views. A tile is loaded if it is required by any of the viewports, and shared across all views via a single cache system.

## Source

[modules/geo-layers/src/tile-3d-layer](https://github.com/visgl/deck.gl/tree/master/modules/geo-layers/src/tile-3d-layer)
