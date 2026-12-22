# Using with maps

deck.gl works without a base map, but a base map gives geospatial layers context. This page describes what is shared by every base-map integration of `@deck.gl/react`. Each base map guide then covers installation, examples, and the options for that map. For the underlying deck.gl concepts, see deck.gl's [Using with map](https://deck.gl/next/docs/get-started/using-with-map.md) guide.

## Overlaid and interleaved rendering[​](#overlaid-and-interleaved-rendering "Direct link to Overlaid and interleaved rendering")

deck.gl integrates with a base map in one of two ways:

* **Overlaid:** deck.gl renders into its own canvas above the map, and the two cameras stay in sync. The two libraries render independently.
* **Interleaved:** deck.gl renders into the map's WebGL2 context, so deck.gl layers and map layers such as labels or 3D buildings can occlude each other.

deck.gl's guide describes both modes in detail: [overlaid](https://deck.gl/next/docs/get-started/using-with-map.md#overlaid) and [interleaved](https://deck.gl/next/docs/get-started/using-with-map.md#interleaved).

## Supported base maps[​](#supported-base-maps "Direct link to Supported base maps")

| Base map       | Import path                          | deck.gl package                                                                                | Host SDK            | Overlaid         | Interleaved      | React Map GL                                                    | Guide                                                                                                                      | deck.gl guide                                                                                                |
| -------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------- | ---------------- | ---------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Mapbox GL JS   | `@deck.gl/react/mapbox`              | [`@deck.gl/mapbox`](https://deck.gl/next/docs/api-reference/mapbox/overview.md)           | `mapbox-gl`         | ✓                | ✓                | ✓                                                               | [Using with Mapbox](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-mapbox.md)                   | [Using with Mapbox](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md)           |
| MapLibre GL JS | `@deck.gl/react/maplibre`            | [`@deck.gl/maplibre`](https://deck.gl/next/docs/api-reference/maplibre/overview.md)       | `maplibre-gl`       | ✓                | ✓                | ✓                                                               | [Using with MapLibre](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-maplibre.md)               | [Using with MapLibre](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md)       |
| Google Maps    | `@deck.gl/react/google-maps`         | [`@deck.gl/google-maps`](https://deck.gl/next/docs/api-reference/google-maps/overview.md) | Maps JavaScript API | ✓                | ✓ (vector maps)  | [React Google Maps](https://visgl.github.io/react-google-maps/) | [Using with Google Maps](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-google-maps.md)         | [Using with Google Maps](https://deck.gl/next/docs/developer-guide/base-maps/using-with-google-maps.md) |
| Custom overlay | `createDeckGL` from `@deck.gl/react` | The overlay's package                                                                          | The host's SDK      | Overlay-specific | Overlay-specific | Overlay-specific                                                | [Using with custom overlays](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-custom-overlays.md) | None                                                                                                         |

## Choose a map root[​](#choose-a-provider-root "Direct link to Choose a map root")

Use a map root when the application owns a Mapbox, MapLibre or Google map and needs deck.gl as a map overlay:

```
import {DeckGL as MapboxDeckGL} from '@deck.gl/react/mapbox';

import {DeckGL as MapLibreDeckGL} from '@deck.gl/react/maplibre';

import {DeckGL as GoogleMapsDeckGL} from '@deck.gl/react/google-maps';
```

A map root creates the deck.gl overlay only. The application creates, configures, and removes the host map. Keep map tokens, styles, camera options, terrain, projection, event handlers, workers, and CSP configuration on the map creator or React Map GL `<Map>`. `DeckGL` doesn't take them.

## Choose the overlay mode[​](#choose-the-overlay-mode "Direct link to Choose the overlay mode")

Map roots pass `interleaved?: boolean` to the overlay unchanged, so each overlay's own default applies:

* Pass `false` for a dedicated deck canvas. This is the default of [`MapboxOverlay`](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md#constructor) and [`MapLibreOverlay`](https://deck.gl/next/docs/api-reference/maplibre/overview.md).
* Pass `true` to share the map's WebGL context. This is the default of [`GoogleMapsOverlay`](https://deck.gl/next/docs/api-reference/google-maps/google-maps-overlay.md), on vector maps.

The Mapbox and MapLibre overlays read `interleaved` only in their constructors, and the Google Maps overlay when it attaches to its map. When the prop changes, `DeckGL` finalizes the current overlay, which removes it from the map, and creates a new one. `onDeckChange` receives `null` and then the new instance. With the `map` prop, `DeckGL` attaches the new overlay itself; see [Attach the overlay to the host map](#attach-the-overlay-to-the-host-map). The new overlay starts without the old one's internal state, such as the hovered object. `interleaved` does not select the provider; select Mapbox, MapLibre or Google Maps through the import path. Other props that only apply when the overlay is created are listed in [Props that only apply at creation](https://deck.gl/next/docs/api-reference/react/deckgl.md#props-that-only-apply-at-creation).

Map roots render no DOM. You can place them inside a React Map GL `<Map>`, or beside a manual `new Map({container})` integration without adding a child to the map container.

## Views beside the map[​](#views-beside-the-map "Direct link to Views beside the map")

The Mapbox and MapLibre roots send JSX views, merged with the `views` prop, to the overlay, which supports deck.gl's [multi-view usage](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md#multi-view-usage). Only one view follows the map camera and receives map interaction. It is the view with id `mapbox` on the `/mapbox` root and `maplibre` on the `/maplibre` root. The overlay adds it first when the list has none. Give a JSX view that id to set the map view's position in the list. Keep it the full size of the map, or its layers drift off the basemap.

The Google Maps root does not send JSX views. `GoogleMapsOverlay` draws one view, which follows the map camera. See [Using with Google Maps](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-google-maps.md#views).

```
import {OrthographicView} from '@deck.gl/react/core';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import {DeckGL} from '@deck.gl/react/maplibre';



<DeckGL

  layerFilter={({layer, viewport}) => (viewport.id === 'inset') === layer.id.startsWith('inset')}

>

  <OrthographicView id="inset" x="75%" width="25%" height="25%" />

  <ScatterplotLayer id="points" data={points} />

  <ScatterplotLayer id="inset-points" data={points} />

</DeckGL>;
```

## Attach the overlay to the host map[​](#attach-the-overlay-to-the-host-map "Direct link to Attach the overlay to the host map")

Inside a React Map GL `<Map>` (8.2 and later), the Mapbox and MapLibre roots find the map themselves:

```
<Map mapStyle={MAP_STYLE} initialViewState={INITIAL_VIEW_STATE}>

  <DeckGL interleaved>

    {/* Layer components, such as <ScatterplotLayer /> */}

  </DeckGL>

</Map>;
```

A root attaches only to a map of its kind: the MapLibre root to React Map GL's MapLibre `<Map>`, the Mapbox root to its Mapbox `<Map>`. An explicit `map` prop wins. If you attach the overlay yourself, as below, pass `map={null}` so it isn't added twice.

With other map components, or an earlier React Map GL, keep the host map in React state and pass it in `map`:

```
const [map, setMap] = useState<MapRef | null>(null);



<Map ref={setMap} mapStyle={MAP_STYLE} initialViewState={INITIAL_VIEW_STATE}>

  <DeckGL map={map} interleaved>

    {/* Layer components, such as <ScatterplotLayer /> */}

  </DeckGL>

</Map>;
```

On the Mapbox and MapLibre roots, `map` takes a Mapbox or MapLibre `Map`, or a React Map GL `MapRef`. On the Google Maps root it takes a `google.maps.Map`. With it, `DeckGL`:

* adds the overlay as soon as both exist, with `map.addControl` on Mapbox and MapLibre and `overlay.setMap(map)` on Google Maps. It does not wait for the map to load; `MapboxOverlay` and `MapLibreOverlay` wait for the style, and `GoogleMapsOverlay` for the map's rendering type, before they draw.
* adds the new overlay when it recreates the overlay because `interleaved` changed.
* moves the overlay when `map` changes, and removes it when `map` becomes `null` or `DeckGL` unmounts.

`DeckGL` sees the map only when a render passes it, so the state matters. A map created in an effect, as in the base map guides' manual examples, is set in state there.

Without `map`, attach the overlay yourself: keep the instance from `onDeckChange` in state, add it with `map.addControl` in an effect, and remove it with `map.removeControl` in the effect's cleanup. On Google Maps, call `overlay.setMap(map)` and `overlay.setMap(null)` instead. The effect must depend on the instance, because `onDeckChange` reports `null` and then a new instance when the overlay is recreated.

React Map GL's `useControl` hook, which the [`MapboxOverlay`](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md) page uses to add the overlay class, doesn't work with `DeckGL`. `useControl` creates its control once, when it mounts, and keeps it. `DeckGL` creates its own overlay, and a new one when `interleaved` changes, so `useControl` would hold the wrong instance.

## Props a map root takes[​](#provider-prop-boundary "Direct link to Props a map root takes")

A map root accepts supported deck.gl and overlay props, including layers, effects, picking callbacks, layer filtering, parameters, and `interleaved`. Do not pass map-owned values to it. `canvas`, `parent`, `device`, `viewState`, `initialViewState`, and `controller` belong to the host map. Some map roots exclude more props; see the base map guide.

Use a standalone root when the application needs `Deck` and its canvas. For a compatible custom overlay, use the native `createDeckGL` factory instead of trying to select a provider at render time. See [Using with custom overlays](https://deck.gl/next/docs/developer-guide/react/base-maps/using-with-custom-overlays.md).

## Reverse-controlled maps[​](#reverse-controlled-maps "Direct link to Reverse-controlled maps")

In a reverse-controlled map, deck.gl owns the camera and the base map follows it, for example in a minimap or in several views that each have a base map.

Render the map in [`<Html behind viewId>`](https://deck.gl/next/docs/api-reference/react/html.md), which places it in the view's area under the deck.gl canvas. React Map GL 8.2 and later follows the view's camera without props:

```
<Html behind viewId="minimap">

  <Map mapStyle={MAP_STYLE} />

</Html>;
```

With other map components, or an earlier React Map GL, use an [`<Html>` function child](https://deck.gl/next/docs/api-reference/react/html.md#children), which receives the view's view state to pass to the map as props. The map renders in the same frame as deck.gl, so it stays in step with the layers. The [MapLibre](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md#example-reverse-controlled) and [Mapbox](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#example-reverse-controlled) guides have an example.

Users pan and zoom the map through deck.gl's controller, which moves the camera that the map follows. A React Map GL map that follows the view takes no input of its own. A map that gets the view state from a function child needs `interactive={false}`, so it doesn't also handle that input. The map's controls, such as its attribution, stay above the canvas. MapLibre GL resizes the map with its element. Mapbox GL resizes it only when the window does, so call `map.resize()` after the view's size changes.

## Base map renderer and data provider[​](#base-map-renderer-and-data-provider "Direct link to Base map renderer and data provider")

The JavaScript library that renders the map is separate from the service that provides its data. For example, MapLibre GL JS can render tiles from many vector tile services, and Mapbox GL JS can render any source that serves Mapbox Vector Tiles. Follow the terms of use and attribution requirements of both the rendering library and the data provider.
