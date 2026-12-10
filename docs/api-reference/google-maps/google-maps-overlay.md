# GoogleMapsOverlay

This class implements the [OverlayView](https://developers.google.com/maps/documentation/javascript/reference/overlay-view#OverlayView)/[WebGLOverlayView](https://developers.google.com/maps/documentation/javascript/reference/webgl#WebGLOverlayView) (depending on map rendering type) interface and can be used as any other Google Maps overlay.

As detailed in the [overview](./overview.md), the overlay supports both Vector and Raster Google map rendering. Depending on the Google Map configuration, the correct deck.gl overlay rendering method will be chosen at runtime.

The overlay creates a new deck when a Vector map falls back to Raster rendering because the browser cannot run it, and when an interleaved Vector map restores a lost WebGL context. The new deck can't draw layer instances that an earlier deck drew, so the overlay removes them. Supply new instances in `onLoad`, which runs each time the overlay creates a deck:

```ts
const overlay = new GoogleMapsOverlay({
  onLoad: () => overlay.setProps({layers: createLayers()})
});
```

## Example

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs groupId="language">
  <TabItem value="ts" label="TypeScript">

```ts
import {Loader} from '@googlemaps/js-api-loader';
import {GoogleMapsOverlay} from '@deck.gl/google-maps';
import {ScatterplotLayer} from '@deck.gl/layers';

const loader = new Loader({apiKey: '<google_maps_api_key>'});
const googlemaps = await loader.importLibrary('maps');

const map = new googlemaps.Map(document.getElementById('map'), {
  center: {lat: 51.47, lng: 0.45},
  zoom: 11,
  mapId: '<google_map_id>'
});

const overlay = new GoogleMapsOverlay({
  layers: [
    new ScatterplotLayer({
      id: 'deckgl-circle',
      data: [
        {position: [0.45, 51.47]}
      ],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0, 100],
      getRadius: 1000
    })
  ]
});

overlay.setMap(map);
```

  </TabItem>
  <TabItem value="react" label="React">

```tsx
import React, {useMemo, useEffect} from 'react';
import {APIProvider, Map, useMap} from '@vis.gl/react-google-maps';
import {DeckProps} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {GoogleMapsOverlay} from '@deck.gl/google-maps';

function DeckGLOverlay(props: DeckProps) {
  const map = useMap();
  const overlay = useMemo(() => new GoogleMapsOverlay(props));

  useEffect(() => {
    overlay.setMap(map);
    return () => overlay.setMap(null);
  }, [map])

  overlay.setProps(props);
  return null;
}

function App() {
  const layers = [
    new ScatterplotLayer({
      id: 'deckgl-circle',
      data: [
        {position: [0.45, 51.47]}
      ],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0, 100],
      getRadius: 1000
    })
  ];

  return <APIProvider apiKey="<google_maps_api_key>">
    <Map
      defaultCenter={{lat: 51.47, lng: 0.45}}
      defaultZoom={11}
      mapId="<google_maps_id>" >
      <DeckGLOverlay layers={layers} />
    </Map>
  </APIProvider>;
}
```

  </TabItem>
</Tabs>

## Constructor

```ts
import {GoogleMapsOverlay} from '@deck.gl/google-maps';
import type {GoogleMapsOverlayProps} from '@deck.gl/google-maps';

new GoogleMapsOverlay(props: GoogleMapsOverlayProps);
```

`props` are forwarded to a `Deck` instance. The following [Deck](../core/deck.md) props are supported:

- `style`
- `layers`
- `effects`
- `parameters`
- `pickingRadius`
- `useDevicePixels`
- `onWebGLInitialized`
- `onBeforeRender`
- `onAfterRender`
- `onLoad`

The constructor additionally accepts the following option:

- `interleaved` (boolean) - When set to `false`, a dedicated deck.gl canvas is layered on top of the base map. If set to `true` and the Google Map is configured for Vector rendering, deck.gl layers are inserted into the Google Maps layer stack, sharing the same WebGL2RenderingContext. Default is `true`.
- `overlayPane` (key of [Google Maps `MapPanes`](https://developers.google.com/maps/documentation/javascript/reference/overlay-view#MapPanes)) - Pane that hosts the dedicated deck.gl canvas. Options are `mapPane`, `overlayLayer` (default), `markerLayer`, `overlayMouseTarget`, and `floatPane`. Applies to raster maps and noninterleaved vector maps. Use `setProps({overlayPane: 'markerLayer'})` to move an attached canvas, or pass `undefined` to restore the default. The setting is ignored in interleaved vector mode, where Google Maps owns the shared canvas.

## Remarks

### Antialiasing

With `interleaved: true` on a Vector map, deck.gl shares the WebGL context created by Google Maps, which does not provide multisampling and exposes no option to request it. Layers whose edges depend on it — including [PathLayer](../layers/path-layer.md), [LineLayer](../layers/line-layer.md), [ArcLayer](../layers/arc-layer.md), and [PointCloudLayer](../layers/point-cloud-layer.md) — render with hard, aliased edges. See [#7647](https://github.com/visgl/deck.gl/issues/7647).

Set `antialiasing: true` on those layers to have them compute edge coverage in the shader instead. On composite layers the prop is named `lineAntialiasing` ([GeoJsonLayer](../layers/geojson-layer.md#lineantialiasing), [PolygonLayer](../layers/polygon-layer.md#lineantialiasing)).

## Methods

#### `setMap` {#setmap}

```ts
overlay.setMap(map);
```

Add/remove the overlay from a map. An overlay can be temporarily hidden from a map by calling `setMap(null)`. Removing an overlay does not destroy the WebGL2 context; use `finalize()` if the overlay should be permanently removed.

#### `setProps` {#setprops}

```ts
overlay.setProps(props);
```

Update (partial) props.

#### `pickObject` {#pickobject}

Equivalent of [deck.pickObject](../core/deck.md).

#### `pickObjects` {#pickobjects}

Equivalent of [deck.pickObjects](../core/deck.md).

#### `pickMultipleObjects` {#pickmultipleobjects}

Equivalent of [deck.pickMultipleObjects](../core/deck.md).

#### `finalize` {#finalize}

Remove the overlay and release all underlying resources.

##### getCanvas

See [Deck.getCanvas](../core/deck.md#getcanvas). When using `interleaved: true`, returns the base map's `canvas`. Returns `null` before the overlay creates its Deck.

##### getViewports

Equivalent of [deck.getViewports](../core/deck.md#getviewports): the viewports of the last render. Returns an empty list before the overlay has drawn. With `interleaved: true` on a vector map, the overlay draws once Google Maps provides its WebGL context.
