# Using with MapLibre

| Pure JS | React | Overlaid                                                                                      | Interleaved                                         |
| ------- | ----- | --------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| ✓       | ✓     | [example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js/maplibre) | [example](https://deck.gl/gallery/maplibre-overlay) |

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) is a powerful open-source library that uses WebGL to render interactive maps from vector tiles in a browser. deck.gl's `MapView` can sync perfectly with the camera of MapLibre, at every zoom level and rotation angle.

MapLibre GL JS v4.5.1, v5, and v6 applications should use `MapLibreOverlay` from `@deck.gl/maplibre`.

## Integration Modes[​](#integration-modes "Direct link to Integration Modes")

When using deck.gl and MapLibre, there are three options you can choose from: interleaved, overlaid, and reverse-controlled.

### Interleaved[​](#interleaved "Direct link to Interleaved")

The [interleaved](https://deck.gl/next/docs/get-started/using-with-map.md#interleaved) mode renders deck.gl layers into the WebGL2 context created by MapLibre. If you need to mix deck.gl layers with MapLibre layers, e.g. having deck.gl surfaces below text labels, or objects occluding each other correctly in 3D, then you have to use this option.

Interleaving is supported by using [MapLibreOverlay](https://deck.gl/next/docs/api-reference/maplibre/overview.md) with `interleaved: true`. It only works when WebGL2 is available. See [compatibility](https://deck.gl/next/docs/api-reference/maplibre/overview.md#compatibility).

### Overlaid[​](#overlaid "Direct link to Overlaid")

The [overlaid](https://deck.gl/next/docs/get-started/using-with-map.md#overlaid) mode renders deck.gl in a separate canvas directly above the map, below MapLibre's markers, popups and controls. If your use case does not require interleaving, but you still want to use certain features of maplibre-gl, such as maplibre-gl controls (e.g. `NavigationControl`, `Popup`) or plugins (e.g. [navigation directions](https://github.com/mapbox/mapbox-gl-directions), [mapbox-gl-draw](https://maplibre.org/maplibre-gl-js/docs/examples/mapbox-gl-draw/)), then you should use this option.

This is supported by using [MapLibreOverlay](https://deck.gl/next/docs/api-reference/maplibre/overview.md) with `interleaved: false`.

### Reverse Controlled[​](#reverse-controlled "Direct link to Reverse Controlled")

The reverse-controlled mode renders deck.gl above the MapLibre container and blocks any interaction to the base map. If your use case does not require interleaving, but you need to implement your own [pointer input handling](https://deck.gl/next/docs/api-reference/core/controller.md), have multiple maps or a map that does not fill the whole canvas (with Deck's [multi-view feature](https://deck.gl/next/docs/developer-guide/views.md#using-multiple-views)), you need this to allow deck.gl manage the map's size and camera.

You cannot use maplibre-gl controls and plugins with this option. Instead, use the components from `@deck.gl/widgets`.

## Examples[​](#examples "Direct link to Examples")

### Example: interleaved or overlaid[​](#example-interleaved-or-overlaid "Direct link to Example: interleaved or overlaid")

Both the interleaved and overlaid options are supported by the [`@deck.gl/maplibre`](https://deck.gl/next/docs/api-reference/maplibre/overview.md) module. It is compatible with MapLibre controls and plugins.

The examples below use Vite's worker URL import. See the [MapLibre installation guide](https://maplibre.org/maplibre-gl-js/docs/#installation) for other bundlers.

<!-- -->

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

With `@deck.gl/react` and React Map GL 8.2 or later, `DeckGL` from `@deck.gl/react/maplibre` inside a `<Map>` finds the map. See [Attach the overlay to the host map](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#attach-the-overlay-to-the-host-map).

```
import React from 'react';

import {Map} from 'react-map-gl/maplibre';

import {setWorkerUrl} from 'maplibre-gl';

import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

import {DeckGL} from '@deck.gl/react/maplibre';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import 'maplibre-gl/dist/maplibre-gl.css';



setWorkerUrl(maplibreWorkerUrl);



function App() {

  return (

    <Map

      initialViewState={{

        longitude: 0.45,

        latitude: 51.47,

        zoom: 11

      }}

      mapStyle="https://tiles.openfreemap.org/styles/positron"

    >

      <DeckGL interleaved>

        <ScatterplotLayer

          id="deckgl-circle"

          data={[{position: [0.45, 51.47]}]}

          getPosition={d => d.position}

          getFillColor={[255, 0, 0, 100]}

          getRadius={1000}

          // In interleaved mode, render the layer under the map's labels

          beforeId="waterway_line_label"

        />

      </DeckGL>

    </Map>

  );

}
```

You can find full project setups in the [react get-started example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/react/maplibre/) and [pure js get-started example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js/maplibre/).

### Example: reverse controlled[​](#example-reverse-controlled "Direct link to Example: reverse controlled")

The reverse-controlled option is supported by the pre-built scripting bundle, and in React when used with the `react-map-gl` library. There is currently no easy way to do it under Vanilla JS.

* Scripting
* React

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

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

With `@deck.gl/react`, render the map in `<Html behind>` under the deck.gl canvas. React Map GL 8.2 and later follows the view's camera without props, and leaves input to deck.gl's controller. See [Reverse-controlled maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#reverse-controlled-maps). To add deck.gl to a map you create, see [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md).

```
import React from 'react';

import {Map} from 'react-map-gl/maplibre';

import {DeckGL, Html} from '@deck.gl/react';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import 'maplibre-gl/dist/maplibre-gl.css';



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

        <Map

          mapStyle="https://tiles.openfreemap.org/styles/positron"

        />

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

## Additional Information[​](#additional-information "Direct link to Additional Information")

### Styling layers by zoom[​](#styling-layers-by-zoom "Direct link to Styling layers by zoom")

To fade, resize or filter deck.gl layers by zoom the way MapLibre's `minzoom`, `maxzoom` and `["zoom"]` expressions do, see [Zoom-Dependent Layers](https://deck.gl/next/docs/developer-guide/zoom-dependent-layers.md).

### react-map-gl[​](#react-map-gl "Direct link to react-map-gl")

[react-map-gl](https://github.com/visgl/react-map-gl) is a React wrapper around maplibre-gl maintained by the vis.gl community. If you'd like to use deck.gl together with maplibre-gl and React, this library is the recommended companion.

All the [examples on this website](https://github.com/visgl/deck.gl/tree/master/examples/website) are implemented using the React integration.

When you choose the interleaved or overlaid option, the react-map-gl [Map](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/map) React component is the root component, and `DeckGL` from `@deck.gl/react/maplibre` renders inside it. Without `@deck.gl/react`, [MapLibreOverlay](https://deck.gl/next/docs/api-reference/maplibre/overview.md#example) is used with react-map-gl's `useControl` hook.

When you choose the reverse-controlled option, the `DeckGL` React component is the root component, and the react-map-gl [Map](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/map) renders in [`<Html behind>`](https://deck.gl/next/docs/api-reference/react/html.md) under the deck.gl canvas and follows deck.gl's camera. See [Reverse-controlled maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#reverse-controlled-maps).

### Choosing a map tile service[​](#choosing-a-map-tile-service "Direct link to Choosing a map tile service")

There are paid map tile servers such as [MapTiler](https://www.maptiler.com/), [Stadia Maps](https://stadiamaps.com/), and [AWS Location Service](https://docs.aws.amazon.com/location/latest/developerguide/map-concepts.html).

deck.gl public demos use [OpenFreeMap](https://openfreemap.org/) basemaps. See the [OpenFreeMap quick start guide](https://openfreemap.org/quick_start/) to use them in your application.

If you host your own map tiles, you will need a custom map style JSON that points to your own [vector tile source](https://maplibre.org/maplibre-style-spec/), this custom style must match the schema of your tile source.

Open source tile schemas include:

* [TileZen schema](https://tilezen.readthedocs.io/en/latest/layers/)
* [OpenMapTiles schema](https://openmaptiles.org/schema/)
* [Mapbox Vector Tile Spec](https://github.com/mapbox/vector-tile-spec)

Some useful resources for hosting your own map tiles:

* [Martin](https://github.com/maplibre/martin), a tile server from the MapLibre organization
* [Open source tools](https://github.com/mapbox/awesome-vector-tiles)
* [Maputnik Style editor](https://maplibre.org/maputnik/)
