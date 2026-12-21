# Using with Mapbox

| Import path             | deck.gl overlay                                                                          | Overlaid | Interleaved | React Map GL |
| ----------------------- | ---------------------------------------------------------------------------------------- | -------- | ----------- | ------------ |
| `@deck.gl/react/mapbox` | [`MapboxOverlay`](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md) | ✓        | ✓           | ✓            |

[Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/api/) is a JavaScript library for building web maps. The `/mapbox` map root creates a [`MapboxOverlay`](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md) from [`@deck.gl/mapbox`](https://deck.gl/next/docs/api-reference/mapbox/overview.md) and renders its JSX layers into it. The application owns the Mapbox map and attaches the overlay to it. [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md) describes the shared provider-root behavior and lifecycle.

deck.gl's [Using with Mapbox](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md) guide covers the same integration without `@deck.gl/react`.

## Integration modes[​](#integration-modes "Direct link to Integration modes")

* **Interleaved:** pass `interleaved` to render deck.gl layers into the Mapbox WebGL2 context. See deck.gl's [interleaved mode](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#interleaved) description, including its compatibility and limitations.
* **Overlaid:** omit `interleaved`, or pass `false`, to render deck.gl into its own canvas directly above the map, below Mapbox's markers, popups and controls. See deck.gl's [overlaid mode](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#overlaid) description.
* **Reverse controlled:** map roots do not support this mode. See [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#reverse-controlled-maps).

For interleaved rendering, use `beforeId` to position deck layers relative to a Mapbox style layer. With Mapbox Standard, use the provider's `slot` support when it fits the style. Configure antialiasing and other map-owned WebGL settings on the Mapbox map.

## Install[​](#install "Direct link to Install")

Install deck.gl's Mapbox package and Mapbox GL JS:

```
yarn add @deck.gl/mapbox mapbox-gl
```

## Examples[​](#examples "Direct link to Examples")

Inside a React Map GL `<Map>` (8.2 and later), `DeckGL` finds the map. For a map you create yourself, keep it in React state and pass it in [`map`](https://deck.gl/next/docs/api-reference/react/deckgl.md#map). [Attach the overlay to the host map](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#attach-the-overlay-to-the-host-map) says when `DeckGL` adds and removes the overlay.

### React Map GL[​](#react-map-gl "Direct link to React Map GL")

Give Mapbox options to React Map GL. `DeckGL` inside its `<Map>` finds the map. With React Map GL before 8.2, store the map from a callback ref (`ref={setMap}`) and pass it in `map`.

```
import Map from 'react-map-gl/mapbox';

import {DeckGL} from '@deck.gl/react/mapbox';



export function MapboxMap() {

  return (

    <Map

      mapboxAccessToken={import.meta.env.VITE_MAPBOX_ACCESS_TOKEN}

      mapStyle="mapbox://styles/mapbox/standard"

      initialViewState={{longitude: -122.4, latitude: 37.8, zoom: 12}}

    >

      <DeckGL interleaved>

        {/* Layer components, such as <ScatterplotLayer /> */}

      </DeckGL>

    </Map>

  );

}
```

### Manual map[​](#manual-map "Direct link to Manual map")

Create the map once, in an effect, and remove it in the effect's cleanup. Provider `DeckGL` renders no DOM node, so the container remains valid for Mapbox.

```
import {useEffect, useRef, useState} from 'react';

import mapboxgl from 'mapbox-gl';

import {DeckGL} from '@deck.gl/react/mapbox';



export function ManualMapboxMap() {

  const containerRef = useRef<HTMLDivElement>(null);

  const [map, setMap] = useState<mapboxgl.Map | null>(null);



  useEffect(() => {

    if (!containerRef.current) return;



    const instance = new mapboxgl.Map({

      accessToken: import.meta.env.VITE_MAPBOX_ACCESS_TOKEN,

      container: containerRef.current,

      center: [-122.4, 37.8],

      style: 'mapbox://styles/mapbox/standard',

      zoom: 12

    });

    setMap(instance);



    return () => {

      setMap(null);

      instance.remove();

    };

  }, []);



  return (

    <div ref={containerRef} style={{height: 500}}>

      <DeckGL map={map} interleaved>

        {/* Layer components, such as <ScatterplotLayer /> */}

      </DeckGL>

    </div>

  );

}
```

## Additional information[​](#additional-information "Direct link to Additional information")

### React Map GL `useControl`[​](#react-map-gl-usecontrol "Direct link to react-map-gl-usecontrol")

deck.gl's own guides attach the overlay with React Map GL's `useControl` hook, which doesn't work with `DeckGL`. Render `DeckGL` inside React Map GL's `<Map>`, or pass the map in `map`. [Attach the overlay to the host map](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#attach-the-overlay-to-the-host-map) explains why.

### Mapbox token and alternatives[​](#mapbox-token-and-alternatives "Direct link to Mapbox token and alternatives")

Mapbox GL JS requires a Mapbox access token. deck.gl's guide explains how to [provide the token](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#mapbox-token) and lists [alternatives to the Mapbox base map service](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#alternatives-to-mapbox-basemap-sevice), including [MapLibre](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-maplibre.md).
