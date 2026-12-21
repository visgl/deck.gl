# Using with MapLibre

| Import path               | deck.gl overlay                                                                        | Overlaid | Interleaved | React Map GL |
| ------------------------- | -------------------------------------------------------------------------------------- | -------- | ----------- | ------------ |
| `@deck.gl/react/maplibre` | [`MapLibreOverlay`](https://deck.gl/next/docs/api-reference/maplibre/overview.md) | ✓        | ✓           | ✓            |

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) is an open-source library that renders interactive maps from vector tiles. The `/maplibre` map root creates a [`MapLibreOverlay`](https://deck.gl/next/docs/api-reference/maplibre/overview.md) from [`@deck.gl/maplibre`](https://deck.gl/next/docs/api-reference/maplibre/overview.md) and renders its JSX layers into it. The application owns the MapLibre map and attaches the overlay to it. [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md) describes the shared provider-root behavior and lifecycle.

deck.gl's [Using with MapLibre](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md) guide covers the same integration without `@deck.gl/react`.

## Integration modes[​](#integration-modes "Direct link to Integration modes")

* **Interleaved:** pass `interleaved` to render deck.gl layers into the MapLibre WebGL2 context. See deck.gl's [interleaved mode](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md#interleaved) description.
* **Overlaid:** omit `interleaved`, or pass `false`, to render deck.gl into its own canvas directly above the map, below MapLibre's markers, popups and controls. See deck.gl's [overlaid mode](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md#overlaid) description.
* **Reverse controlled:** map roots do not support this mode. See [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#reverse-controlled-maps).

MapLibre interleaved rendering requires WebGL2 and supports one interleaved overlay per map. Use `beforeId` to position deck layers. In shared-context mode, configure MSAA and pixel ratio on the host map with `canvasContextAttributes.antialias` and `pixelRatio`; deck's `useDevicePixels` and `device` do not control that context.

The MapLibre overlay excludes `width` and `height` in addition to the map-owned props listed in [Props a map root takes](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#provider-prop-boundary).

## Install[​](#install "Direct link to Install")

Install deck.gl's MapLibre package and MapLibre GL JS:

```
yarn add @deck.gl/maplibre maplibre-gl
```

Keep map creation in client-only code: in a Next.js or TanStack Start application, use a client boundary or a module that runs only in the browser.

## Configure the MapLibre worker[​](#configure-the-maplibre-worker "Direct link to Configure the MapLibre worker")

MapLibre GL JS 6 ships as ES modules and runs its tile parsing in a separate worker module. A bundled application tells MapLibre where the bundler emitted that worker. Call `setWorkerUrl(url)` once, in browser code, before it creates the first map. This applies to MapLibre only; Mapbox needs no worker setup.

With Vite, including React Router and TanStack Start, import the worker with Vite's `?worker&url` query:

```
import {setWorkerUrl} from 'maplibre-gl';

import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

import 'maplibre-gl/dist/maplibre-gl.css';



setWorkerUrl(workerUrl);
```

The `?worker&url` query is Vite-only. Next.js (Turbopack or webpack) and other bundlers use `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url)` instead, which requires `maplibre-gl` 6.13 or later. MapLibre's [installation guide](https://maplibre.org/maplibre-gl-js/docs/#installation) lists the setup for each bundler.

The `@deck.gl/react` examples configure the worker in their MapLibre modules:

* [Vite](https://github.com/visgl/deck.gl-community/blob/7086b0a5edca913e59906ebeb7a69bbbfac95e87/examples/react-fiber/vite/src/modules/map/maplibre.ts)
* [React Router](https://github.com/visgl/deck.gl-community/blob/7086b0a5edca913e59906ebeb7a69bbbfac95e87/examples/react-fiber/react-router/app/modules/map/maplibre.ts)
* [TanStack Start](https://github.com/visgl/deck.gl-community/blob/7086b0a5edca913e59906ebeb7a69bbbfac95e87/examples/react-fiber/tanstack-start/app/modules/map/maplibre.ts)
* [Next.js](https://github.com/visgl/deck.gl-community/blob/7086b0a5edca913e59906ebeb7a69bbbfac95e87/examples/react-fiber/nextjs/src/modules/map/maplibre.ts)

MapLibre loads a same-origin worker URL directly, so a Content Security Policy needs only `worker-src 'self'`. A cross-origin worker URL, such as one served from a CDN, is wrapped in a `blob:` URL and needs `blob:` in `worker-src`. See MapLibre's [CSP directives](https://maplibre.org/maplibre-gl-js/docs/#csp-directives) for the full list.

## Examples[​](#examples "Direct link to Examples")

Inside a React Map GL `<Map>` (8.2 and later), `DeckGL` finds the map. For a map you create yourself, keep it in React state and pass it in [`map`](https://deck.gl/next/docs/api-reference/react/deckgl.md#map). [Attach the overlay to the host map](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#attach-the-overlay-to-the-host-map) says when `DeckGL` adds and removes the overlay.

### React Map GL[​](#react-map-gl "Direct link to React Map GL")

The React Map GL MapLibre component owns all MapLibre options. It can contain provider `DeckGL` because that component does not render a host child, and finds the map itself. With React Map GL before 8.2, store the map from a callback ref (`ref={setMap}`) and pass it in `map`.

```
import {Map} from 'react-map-gl/maplibre';

import {DeckGL} from '@deck.gl/react/maplibre';



export function MapLibreMap() {

  return (

    <Map

      mapStyle="https://demotiles.maplibre.org/style.json"

      initialViewState={{longitude: -122.4, latitude: 37.8, zoom: 12}}

      canvasContextAttributes={{antialias: true}}

    >

      <DeckGL interleaved>

        {/* Layer components, such as <ScatterplotLayer /> */}

      </DeckGL>

    </Map>

  );

}
```

### Manual map[​](#manual-map "Direct link to Manual map")

Create the map once, in an effect, and remove it in the effect's cleanup. A manual MapLibre container must have no children before `new Map({container})`; provider `DeckGL` renders none.

```
import {useEffect, useRef, useState} from 'react';

import {Map as MapLibreMap} from 'maplibre-gl';

import {DeckGL} from '@deck.gl/react/maplibre';



export function ManualMapLibreMap() {

  const containerRef = useRef<HTMLDivElement>(null);

  const [map, setMap] = useState<MapLibreMap | null>(null);



  useEffect(() => {

    if (!containerRef.current) return;



    const instance = new MapLibreMap({

      canvasContextAttributes: {antialias: true},

      container: containerRef.current,

      center: [-122.4, 37.8],

      pixelRatio: window.devicePixelRatio,

      style: 'https://demotiles.maplibre.org/style.json',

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

### Choosing a map tile service[​](#choosing-a-map-tile-service "Direct link to Choosing a map tile service")

MapLibre GL JS renders tiles from any compatible service or from tiles you host. deck.gl's guide lists [tile services and self-hosting resources](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md#choosing-a-map-tile-service).
