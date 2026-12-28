# MapLibreOverlay

deck.gl 10.0 (prerelease)

`@deck.gl/maplibre` is the recommended deck.gl integration for MapLibre GL JS v4.5.1, v5, and v6. Its `MapLibreOverlay` renders deck.gl layers using MapLibre's public APIs.

The module supports both [overlaid and interleaved](https://deck.gl/next/docs/get-started/using-with-map.md#base-maps-renderers) rendering. Interleaved mode inserts deck.gl layers into the MapLibre style and shares its WebGL2 context.

## Installation

`@deck.gl/maplibre` is distributed as ES modules only.

```
npm install @deck.gl/maplibre maplibre-gl
```

Bundled applications must configure the MapLibre worker. The example below uses Vite. See the [MapLibre installation guide](https://maplibre.org/maplibre-gl-js/docs/#installation) for other bundlers. Direct browser ES module imports configure the worker automatically.

## Example

* TypeScript
* React

```
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {ScatterplotLayer} from '@deck.gl/layers';
import {Map, setWorkerUrl} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(maplibreWorkerUrl);

const map = new Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
  center: [0.45, 51.47],
  zoom: 11
});

await map.once('load');

map.addControl(new MapLibreOverlay({
  interleaved: true,
  layers: [
    new ScatterplotLayer({
      id: 'points',
      data: [{position: [0.45, 51.47]}],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0],
      getRadius: 1000
    })
  ]
}));
```

This adds the overlay class to React Map GL's `<Map>` with its [`useControl`](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/use-control) hook. To write deck.gl layers as JSX inside `<Map>`, use `DeckGL` from `@deck.gl/react/maplibre` instead. See [Using with MapLibre](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-maplibre.md).

```
import React from 'react';
import {Map, useControl} from 'react-map-gl/maplibre';
import {setWorkerUrl} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import type {MapLibreOverlayProps} from '@deck.gl/maplibre';
import {ScatterplotLayer} from '@deck.gl/layers';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(maplibreWorkerUrl);

function DeckGLOverlay(props: MapLibreOverlayProps) {
  const overlay = useControl(() => new MapLibreOverlay(props));
  overlay.setProps(props);
  return null;
}

function App() {
  const layers = [
    new ScatterplotLayer({
      id: 'points',
      data: [{position: [0.45, 51.47]}],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0],
      getRadius: 1000
    })
  ];

  return (
    <Map
      initialViewState={{longitude: 0.45, latitude: 51.47, zoom: 11}}
      mapStyle="https://tiles.openfreemap.org/styles/positron"
    >
      <DeckGLOverlay layers={layers} interleaved />
    </Map>
  );
}
```

See [Using with MapLibre](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md) for integration modes.

## Constructor

`MapLibreOverlay` implements MapLibre's `IControl` interface. It accepts the same properties as [`Deck`](https://deck.gl/next/docs/api-reference/core/deck.md), except that MapLibre manages the camera, canvas size, and interaction controller.

`width`, `height`, `parent`, `canvas`, `viewState`, `initialViewState`, and `controller` cannot be supplied. `useDevicePixels` and `device` are ignored in interleaved mode because MapLibre owns the shared canvas and rendering context.

### interleaved

If `false`, deck.gl renders to a separate canvas over the map. If `true`, deck.gl layers share MapLibre's WebGL2 context and may be inserted into its style layer stack. The default is `false`.

In overlaid mode, the deck.gl canvas sits directly above the basemap, below MapLibre's markers, popups and controls. Attribution and navigation controls remain visible and interactive, regardless of the control position passed to `map.addControl`.

This property is fixed when the overlay is constructed. To change rendering modes, remove the overlay and create another one.

### Layer ordering

In interleaved mode, add a `beforeId` property to a deck.gl layer to render it before a [MapLibre style layer](https://maplibre.org/maplibre-style-spec/layers/). Layers with the same `beforeId` are rendered together in their array order.

```
new ScatterplotLayer({
  id: 'points-under-labels',
  beforeId: 'waterway_line_label',
  data,
  getPosition: d => d.position
});
```

In TypeScript, a layer with an explicit data type takes `MapLibreLayerProps` as its second type argument:

```
import type {MapLibreLayerProps} from '@deck.gl/maplibre';

new ScatterplotLayer<Point, MapLibreLayerProps>({id: 'points-under-labels', beforeId: 'waterway_line_label'});
```

### Methods

* `setProps(props)` updates the underlying Deck properties. It cannot change `interleaved`.
* `pickObject`, `pickObjects`, and `pickMultipleObjects` forward to Deck's picking methods.
* `getCanvas()` returns MapLibre's canvas in interleaved mode and Deck's canvas otherwise.
* `getViewports()` is the equivalent of `deck.getViewports()`, and returns an empty list before the control has drawn and after it is removed.
* `finalize()` removes the control and releases its resources.

### Using Widgets

deck.gl [widgets](https://deck.gl/next/docs/api-reference/widgets/overview.md) work with `MapLibreOverlay`. The widget's `viewId` prop picks where it goes.

Widgets without `viewId: 'maplibre'` are drawn in deck.gl's widget container over the map canvas, so they can overlap the map's own controls.

Widgets with `viewId: 'maplibre'` are added to the map's [control](https://maplibre.org/maplibre-gl-js/docs/API/interfaces/IControl/) corner for their `placement`, so they stack with native controls such as `NavigationControl`:

* The widgets of a corner sit together in one slot among its controls. The slot is taken when the corner's first widget is added, as with `map.addControl`, and kept while the overlay is on the map.
* Widgets with `placement: 'fill'`, such as `TimelineWidget`, span the map under the corners.
* A `ThemeWidget` themes all of the overlay's widgets, in the corners and in deck.gl's widget container.
* A `FullscreenWidget` makes the map container fullscreen, so the basemap and its controls go fullscreen too.

```
const overlay = new MapLibreOverlay({
  widgets: [
    // In the top-right corner, above the NavigationControl added after the overlay
    new FullscreenWidget({viewId: 'maplibre', placement: 'top-right'}),
    new ThemeWidget({viewId: 'maplibre', placement: 'top-right'}),
    // In deck.gl's widget container
    new PopupWidget({position: [0.45, 51.47], content: 'London'})
  ]
});

map.addControl(overlay);
map.addControl(new maplibregl.NavigationControl(), 'top-right');
```

## Compatibility

* MapLibre GL JS v4.5.1, v5, and v6 are supported.
* Interleaved mode only works when WebGL2 is available.
* Camera target elevation is synchronized. deck.gl layers are not draped over MapLibre terrain.
* Mercator is supported. Globe integration uses deck.gl's [`GlobeView`](https://deck.gl/next/docs/api-reference/core/globe-view.md). With default back-face culling, `TextLayer` and non-billboard `IconLayer` do not render. Disabling culling makes them visible, but non-billboard icons render rotated 180°.
* Non-default vertical field of view and camera roll are not synchronized.
* One interleaved overlay may be attached to a map.

### Antialiasing

MapLibre creates its WebGL context with `antialias: false` by default. In interleaved mode, deck.gl shares that context, so layers whose edges depend on MSAA — including [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md), [LineLayer](https://deck.gl/next/docs/api-reference/layers/line-layer.md), [ArcLayer](https://deck.gl/next/docs/api-reference/layers/arc-layer.md), and [PointCloudLayer](https://deck.gl/next/docs/api-reference/layers/point-cloud-layer.md) — render with hard, aliased edges.

Set `antialiasing: true` on those layers to have them compute edge coverage in the shader instead. On composite layers the prop is named `lineAntialiasing` ([GeoJsonLayer](https://deck.gl/next/docs/api-reference/layers/geojson-layer.md#lineantialiasing), [PolygonLayer](https://deck.gl/next/docs/api-reference/layers/polygon-layer.md#lineantialiasing)). Alternatively, create the MapLibre map with `canvasContextAttributes: {antialias: true}` to enable MSAA for the shared context. In MapLibre 4 the option is `antialias: true`.
