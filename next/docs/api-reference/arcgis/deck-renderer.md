# DeckRenderer

deck.gl 10.0 (prerelease)

This class is an experimental implementation of the ArcGIS [RenderNode](https://developers.arcgis.com/javascript/latest/api-reference/esri-views-3d-webgl-RenderNode.html) interface and can be added to 3D views of maps created with the ArcGIS API for JavaScript.

## Usage

```
import {DeckRenderer} from '@deck.gl/arcgis';
import {ScatterplotLayer} from '@deck.gl/layers';
import ArcGISMap from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';

const sceneView = new SceneView({
  container: 'viewDiv',
  map: new ArcGISMap({
    basemap: 'dark-gray-vector'
  }),
  camera: {
    position: {x: -74, y: 40.65, z: 5000},
    heading: 180,
    tilt: 30
  },
  viewingMode: 'local'
});

const renderer = new DeckRenderer(sceneView, {
  layers: [
    new ScatterplotLayer({
      data: [
        {position: [0.119, 52.205]}
      ],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0],
      radiusMinPixels: 20
    })
  ]
});
```

## Constructor

```
new DeckRenderer(sceneView, props)
```

* `sceneView` ([SceneView](https://developers.arcgis.com/javascript/latest/api-reference/esri-views-SceneView.html)) - the view to use this renderer with. `viewingMode` must be set to `'local'`. `DeckRenderer` manages its internal deck.gl view state from the live `SceneView` camera and self-registers as a RenderNode; do not add it to `map.layers`.

* `props` (object) - forwarded to a `Deck` instance. The following [Deck](https://deck.gl/next/docs/api-reference/core/deck.md) props are supported:

* `layers`

* `layerFilter`

* `parameters`

* `effects`

* `pickingRadius`

* `onBeforeRender`

* `onAfterRender`

* `onClick`

* `onHover`

* `onDragStart`

* `onDrag`

* `onDragEnd`

* `onError`

* `debug`

* `drawPickingColors`

* `getCursor`

* `getTooltip`

## Members

#### `deck`

An ArcGIS [Accessor](https://developers.arcgis.com/javascript/latest/api-reference/esri-core-Accessor.html) that stores Deck props. The props can be updated after the layer construction:

```
// Update deck layers
layer.deck.layers = [/* ... */];

// Update multiple deck props
layer.deck.set({
  layers: [/* ... */],
  pickingRadius: 5,
  // ...
});
```

## Methods

#### `dispose()`

Removes the renderer from its `SceneView` and frees its deck.gl resources. Call it when the app no longer needs the renderer.

```
renderer.dispose();
```
