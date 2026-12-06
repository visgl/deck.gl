---
description: "Render deck.gl layers over MapLibre GL JS with MapLibreOverlay from @deck.gl/maplibre, overlaid or interleaved."
---

# Using with MapLibre

| Pure JS | React | Overlaid | Interleaved |
| ----- | ----- | ----- | ----- |
|  ✓ | ✓ | [example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js/maplibre) | [example](https://deck.gl/gallery/maplibre-overlay) |

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) is a powerful open-source library that uses WebGL to render interactive maps from vector tiles in a browser. deck.gl's `MapView` can sync perfectly with the camera of MapLibre, at every zoom level and rotation angle.

MapLibre GL JS v4.5.1, v5, and v6 applications should use `MapLibreOverlay` from `@deck.gl/maplibre`.

## Integration Modes

When using deck.gl and MapLibre, there are three options you can choose from: interleaved, overlaid, and reverse-controlled.

### Interleaved

The [interleaved](../../get-started/using-with-map.md#interleaved) mode renders deck.gl layers into the WebGL2 context created by MapLibre. If you need to mix deck.gl layers with MapLibre layers, e.g. having deck.gl surfaces below text labels, or objects occluding each other correctly in 3D, then you have to use this option.

Interleaving is supported by using [MapLibreOverlay](../../api-reference/maplibre/overview.md) with `interleaved: true`. It only works when WebGL2 is available. See [compatibility](../../api-reference/maplibre/overview.md#compatibility).


### Overlaid

The [overlaid](../../get-started/using-with-map.md#overlaid) mode renders deck.gl in a separate canvas inside the MapLibre's controls container. If your use case does not require interleaving, but you still want to use certain features of maplibre-gl, such as maplibre-gl controls (e.g. `NavigationControl`, `Popup`) or plugins (e.g. [navigation directions](https://github.com/mapbox/mapbox-gl-directions), [mapbox-gl-draw](https://maplibre.org/maplibre-gl-js/docs/examples/mapbox-gl-draw/)), then you should use this option.

This is supported by using [MapLibreOverlay](../../api-reference/maplibre/overview.md) with `interleaved: false`.


### Reverse Controlled

The reverse-controlled mode renders deck.gl above the MapLibre container and blocks any interaction to the base map. If your use case does not require interleaving, but you need to implement your own [pointer input handling](../../api-reference/core/controller.md), have multiple maps or a map that does not fill the whole canvas (with Deck's [multi-view feature](../views.md#using-multiple-views)), you need this to allow deck.gl manage the map's size and camera.

You cannot use maplibre-gl controls and plugins with this option. Instead, use the components from `@deck.gl/widgets`.


## Examples

### Example: interleaved or overlaid

Both the interleaved and overlaid options are supported by the [`@deck.gl/maplibre`](../../api-reference/maplibre/overview.md) module. It is compatible with MapLibre controls and plugins.

The examples below use Vite's worker URL import. See the [MapLibre installation guide](https://maplibre.org/maplibre-gl-js/docs/#installation) for other bundlers.


import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs groupId="language">
  <TabItem value="ts" label="TypeScript">

```ts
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

const deckOverlay = new MapLibreOverlay({
  interleaved: true,
  layers: [
    new ScatterplotLayer({
      id: 'deckgl-circle',
      data: [
        {position: [0.45, 51.47]}
      ],
      getPosition: d => d.position,
      getFillColor: [255, 0, 0, 100],
      getRadius: 1000,
      beforeId: 'waterway_line_label' // In interleaved mode render the layer under map labels
    })
  ]
});

map.addControl(deckOverlay);
```

  </TabItem>
  <TabItem value="react" label="React">

```tsx
import React from 'react';
import {Map, useControl} from 'react-map-gl/maplibre';
import {setWorkerUrl} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {MapLibreOverlay, MapLibreOverlayProps} from '@deck.gl/maplibre';
import {ScatterplotLayer} from '@deck.gl/layers';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(maplibreWorkerUrl);

function DeckGLOverlay(props: MapLibreOverlayProps) {
  const overlay = useControl<MapLibreOverlay>(() => new MapLibreOverlay(props));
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
      getRadius: 1000,
      beforeId: 'waterway_line_label' // In interleaved mode render the layer under map labels
    })
  ];

  return (
    <Map
      initialViewState={{
        longitude: 0.45,
        latitude: 51.47,
        zoom: 11
      }}
      mapStyle="https://tiles.openfreemap.org/styles/positron"
    >
      <DeckGLOverlay layers={layers} interleaved />
    </Map>
  );
}
```

  </TabItem>
</Tabs>


You can find full project setups in the [react get-started example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/react/maplibre/) and [pure js get-started example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js/maplibre/).


### Example: reverse controlled

The reverse-controlled option is supported by the pre-built scripting bundle, and in React when used with the `react-map-gl` library. There is currently no easy way to do it under Vanilla JS.

<Tabs groupId="language">
  <TabItem value="scripting" label="Scripting">

```js
<script src="https://unpkg.com/deck.gl@^9.0.0/dist.min.js"></script>
<script src="https://unpkg.com/maplibre-gl@^4.0.0/dist/maplibre-gl.js"></script>
<link href="https://unpkg.com/maplibre-gl@^4.0.0/dist/maplibre-gl.css" rel="stylesheet" />
<script type="text/javascript">
  const {DeckGL, ScatterplotLayer} = deck;

  new DeckGL({
    mapStyle: 'https://tiles.openfreemap.org/styles/positron',
    initialViewState: {
      longitude: 0.45,
      latitude: 51.47,
      zoom: 11
    },
    controller: true,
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
</script>
```

  </TabItem>

  <TabItem value="react" label="React">

With `@deck.gl/react`, a reverse-controlled map renders in `<Html behind>`, under the deck.gl canvas, and follows deck.gl's camera. See [Reverse-controlled maps](../react/using-with-maps.md#reverse-controlled-maps). To add deck.gl to a map you create, see [Using with maps](../react/using-with-maps.md).

```tsx
import React, {useState} from 'react';
import {Map} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {WebMercatorViewport} from '@deck.gl/core';
import {DeckGL, Html, useViewportListener} from '@deck.gl/react';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import 'maplibre-gl/dist/maplibre-gl.css';

function BaseMap() {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  // Moves the map after each frame that changes the view, without re-rendering React
  useViewportListener(viewport => {
    if (map && viewport instanceof WebMercatorViewport) {
      const {longitude, latitude, zoom, pitch, bearing} = viewport;
      map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
    }
  });
  return (
    <Map
      mapStyle="https://tiles.openfreemap.org/styles/positron"
      interactive={false}
      onLoad={event => setMap(event.target)}
      style={{width: '100%', height: '100%'}}
    />
  );
}

function App() {
  return (
    <DeckGL
      initialViewState={{
        longitude: 0.45,
        latitude: 51.47,
        zoom: 11
      }}
      controller
    >
      <Html behind>
        <BaseMap />
      </Html>
      <ScatterplotLayer
        id="deckgl-circle"
        data={[{position: [0.45, 51.47]}]}
        getPosition={d => d.position}
        getFillColor={[255, 0, 0, 100]}
        getRadius={1000}
      />
    </DeckGL>
  );
}
```

  </TabItem>
</Tabs>


## Additional Information

### Styling layers by zoom

To fade, resize or filter deck.gl layers by zoom the way MapLibre's `minzoom`, `maxzoom` and `["zoom"]` expressions do, see [Zoom-Dependent Layers](../zoom-dependent-layers.md).

### react-map-gl

[react-map-gl](https://github.com/visgl/react-map-gl) is a React wrapper around maplibre-gl maintained by the vis.gl community. If you'd like to use deck.gl together with maplibre-gl and React, this library is the recommended companion.

All the [examples on this website](https://github.com/visgl/deck.gl/tree/master/examples/website) are implemented using the React integration.

When you choose the interleaved or overlaid option, the react-map-gl [Map](https://visgl.github.io/react-map-gl/docs/api-reference/map) React component acts as the root component, and [MapLibreOverlay](../../api-reference/maplibre/overview.md#example) is used with react-map-gl's `useControl` hook.

When you choose the reverse-controlled option, the `DeckGL` React component acts as the root component, and the react-map-gl [Map](https://visgl.github.io/react-map-gl/docs/api-reference/map) renders in [`<Html behind>`](../../api-reference/react/html.md) under the deck.gl canvas. The map follows deck.gl's camera through [`useViewportListener`](../../api-reference/react/hooks.md#useviewportlistener), so deck.gl layers render as a synchronized geospatial overlay over the underlying map. With [`@deck.gl/react/legacy`](../../api-reference/react/legacy/deckgl.md), the `Map` is a child of `DeckGL`, which passes it the view state.


### Choosing a map tile service

There are paid map tile servers such as [MapTiler](https://www.maptiler.com/), [Stadia Maps](https://stadiamaps.com/), and [AWS Location Service](https://docs.aws.amazon.com/location/latest/developerguide/map-concepts.html).

deck.gl public demos use [OpenFreeMap](https://openfreemap.org/) basemaps. See the [OpenFreeMap quick start guide](https://openfreemap.org/quick_start/) to use them in your application.

If you host your own map tiles, you will need a custom map style JSON that points to your own [vector tile source](https://maplibre.org/maplibre-style-spec/), this custom style must match the schema of your tile source.

Open source tile schemas include:

- [TileZen schema](https://tilezen.readthedocs.io/en/latest/layers/)
- [OpenMapTiles schema ](https://openmaptiles.org/schema/)
- [Mapbox Vector Tile Spec](https://www.mapbox.com/developers/vector-tiles/)

Some useful resources for hosting your own map tiles:

- [Martin](https://github.com/maplibre/martin), a tile server from the MapLibre organization
- [Open source tools](https://github.com/mapbox/awesome-vector-tiles)
- [Maputnik Style editor](https://maplibre.org/maputnik/)
