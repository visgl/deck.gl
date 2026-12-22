# Migrating from the previous API

This page lists the changes to make when you move an app from the deck.gl 9 React API to the React renderer. In deck.gl 10, `@deck.gl/react` is the renderer, and the previous API is removed. See [From `@deck.gl/react` 9](#from-deckglreact-9). Start with [Write JSX](#write-jsx), which shows the syntax you end up with.

## Requirements[​](#requirements "Direct link to Requirements")

* React 19 or later.
* deck.gl 10.
* TypeScript 5.3 or later, if you use TypeScript. Before TypeScript 6.0, set `skipLibCheck: true` in your `tsconfig.json`.
* A client module: in an app that uses React Server Components, import `DeckGL` from a `'use client'` module. See [Render on the client](https://deck.gl/next/docs/get-started/using-with-react.md#using-deckgl-with-ssr).

## Write JSX[​](#write-jsx "Direct link to Write JSX")

Import the root, and import a component for each deck.gl class from the subpath named after its deck.gl module. Install the deck.gl package behind each subpath you import.

```
import {DeckGL} from '@deck.gl/react';

import {MapView} from '@deck.gl/react/core';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import {ZoomWidget} from '@deck.gl/react/widgets';



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <MapView id="main" />

  <ScatterplotLayer id="points" data={data} getPosition={d => d.position} />

  <ZoomWidget id="zoom" />

</DeckGL>;
```

| Subpath                                                         | Components                                          |
| --------------------------------------------------------------- | --------------------------------------------------- |
| `/core`                                                         | The views, `LightingEffect` and `PostProcessEffect` |
| `/layers`, `/geo-layers`, `/aggregation-layers`, `/mesh-layers` | Every layer in that deck.gl module                  |
| `/widgets`                                                      | Every widget in `@deck.gl/widgets`                  |

Components can sit at any depth inside your own components, which can use hooks and context. Props are checked against the class, and layer components take its type parameters. For a custom class, make a component once with `createLayerComponent`, `createViewComponent`, `createWidgetComponent` or `createEffectComponent`, exported from the root. To render an instance you built yourself, use `<deckLayer layer={layer} />`, `<deckView>`, `<deckWidget>` or `<deckEffect>`. See [Components](https://deck.gl/next/docs/api-reference/react/components.md) and [Native elements](https://deck.gl/next/docs/api-reference/react/native-elements.md).

## From `@deck.gl/react` 9[​](#from-deckglreact-9 "Direct link to from-deckglreact-9")

### Find what to change[​](#find-what-to-change "Direct link to Find what to change")

TypeScript reports most of the changes below. To find the rest, search your source for these:

| Search for                                                                                           | Section                                                                   |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `import DeckGL from`, and imports of layers, views or widgets from deck.gl modules                   | [Change the imports](#change-the-imports)                                 |
| `pickObject`, `pickObjects`, `pickMultipleObjects`, `onBeforeRender`, `onAfterRender`, custom layers | [Choose the GPU device](#choose-the-gpu-device)                           |
| `DeckGLRef`, `.current.deck`, `DeckGLContext`                                                        | [Replace `DeckGLRef`](#replace-deckglref)                                 |
| HTML elements, function children and `<Map>` inside `<DeckGL>` or a view                             | [Replace HTML and function children](#replace-html-and-function-children) |
| `srcEvent` in `DeckGL` callbacks, on a map root                                                      | [Read events on a map root](#read-events-on-a-map-root)                   |
| `ContextProvider`, `useWidget`, a custom `Deck` class                                                | [Remove unsupported children](#remove-unsupported-children)               |

### Change the imports[​](#change-the-imports "Direct link to Change the imports")

The root is a named export. Import layers, views and widgets from the `@deck.gl/react` subpaths instead of the deck.gl modules; the JSX stays the same.

```
// Before

import DeckGL from '@deck.gl/react';

import {MapView} from '@deck.gl/core';

import {ScatterplotLayer} from '@deck.gl/layers';

import {ZoomWidget} from '@deck.gl/react';



// After

import {DeckGL} from '@deck.gl/react';

import {MapView} from '@deck.gl/react/core';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import {ZoomWidget} from '@deck.gl/react/widgets';
```

The root takes the same deck.gl props, renders the same wrapper and canvas, and orders the `layers` and `views` props against JSX the same way. See [Root DOM and sizing](https://deck.gl/next/docs/api-reference/react/deckgl.md#root-dom-and-sizing).

For a `MapboxOverlay` or `MapLibreOverlay`, import `DeckGL` from `/mapbox` or `/maplibre` and attach the overlay to the map you create. See [Using with maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md).

### Choose the GPU device[​](#choose-the-gpu-device "Direct link to Choose the GPU device")

`DeckGL` renders with WebGPU where the browser supports it, and with WebGL2 elsewhere. The map roots keep WebGL2. On WebGPU:

* Picking is asynchronous. Use `pickObjectAsync` in place of `pickObject`, and `pickObjectsAsync` in place of `pickObjects`. `pickMultipleObjects`, which picks objects hidden behind each other at a point, has no asynchronous form; request WebGL2 to keep it.
* `onBeforeRender` and `onAfterRender` get no `gl`.
* Custom layers and extensions need WGSL shaders.

To keep WebGL2, set `deviceProps={{type: 'webgl'}}` on `DeckGL`. See [Device selection and migration](https://deck.gl/next/docs/developer-guide/webgpu.md#device-selection-and-migration).

### Removed props reset[​](#removed-props-reset "Direct link to Removed props reset")

Removing a prop now resets it to deck.gl's default. `@deck.gl/react` 9 kept the last value for most props. A prop set to `undefined`, such as `onLoad={debug ? onLoad : undefined}`, also gets the default, where `@deck.gl/react` 9 stored the `undefined` and could crash calling it; deck.gl handles that case itself ([deck.gl#10906](https://github.com/visgl/deck.gl/pull/10906)). A few props only apply when deck.gl is created, and changing them later has no effect; see [Props that only apply at creation](https://deck.gl/next/docs/api-reference/react/deckgl.md#props-that-only-apply-at-creation).

### Replace `DeckGLRef`[​](#replace-deckglref "Direct link to replace-deckglref")

The root's `ref` receives the `Deck` instance, or the overlay on a map root. Replace `deckRef.current.deck` with `deckRef.current`, and pick asynchronously on the standalone root (see [Choose the GPU device](#choose-the-gpu-device)):

```
// Before

const deckRef = useRef<DeckGLRef>(null);

const info = deckRef.current?.pickObject({x, y});

const canvas = deckRef.current?.deck?.getCanvas();



// After

const deckRef = useRef<Deck>(null);

const info = await deckRef.current?.pickObjectAsync({x, y});

const canvas = deckRef.current?.getCanvas();
```

To re-render when the instance is created or torn down, store it in state with `onDeckChange`. In place of `DeckGLContext`, components inside `DeckGL` can read the instance with [`useDeck`](https://deck.gl/next/docs/api-reference/react/hooks.md#usedeck), and a view's view state with [`useViewState`](https://deck.gl/next/docs/api-reference/react/hooks.md#useviewstate).

### Replace HTML and function children[​](#replace-html-and-function-children "Direct link to Replace HTML and function children")

HTML children and function children become [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md). A function child of `<Html>` receives the view state of its view, like the `viewState` argument of a `DeckGL` function child:

```
// Before

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <MapView id="minimap" x="75%" width="25%" height="25%">

    {({viewport}) => <span className="label">Zoom {viewport.zoom.toFixed(1)}</span>}

  </MapView>

</DeckGL>;



// After

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <MapView id="minimap" x="75%" width="25%" height="25%" />

  <Html viewId="minimap" pointerEvents="none">

    {viewState => <span className="label">Zoom {viewState.zoom.toFixed(1)}</span>}

  </Html>

</DeckGL>
```

Content in `<Html>` takes pointer input, so buttons and links work. That input no longer reaches deck.gl, as it did in `@deck.gl/react` 9: a pan or zoom does not start on the content, and the hover ends when the pointer moves onto it. Set `pointerEvents="none"` on content that only shows something, such as a label or a marker. Keep the default on content that scrolls, shows a `title` tooltip or styles `:hover`, which need the pointer.

`<Html>` renders its content inside its own elements, so a CSS child selector that matched an HTML child of `DeckGL`, such as `.map-container > .legend`, no longer matches. Use a descendant selector, or set `className` on `<Html>`.

To pin content to a position, which needed `viewport.project` in a function child, use the `position` prop. It moves with the camera without a React render:

```
// Before

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  {({viewport}) => {

    const [x, y] = viewport.project([-122.45, 37.78]);

    return <div className="marker" style={{position: 'absolute', left: x, top: y}} />;

  }}

</DeckGL>;



// After

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <Html position={[-122.45, 37.78]} pointerEvents="none">

    <div className="marker" />

  </Html>

</DeckGL>
```

### Read events on a map root[​](#read-events-on-a-map-root "Direct link to Read events on a map root")

On a map root the map receives input first, which changes two things for an app that had `<Map>` as a child of `DeckGL`:

* A callback's `event.srcEvent` is the map's event. The browser event is `event.srcEvent.originalEvent` on Mapbox and MapLibre, and `event.srcEvent.domEvent` on Google Maps.
* The map's own gestures run. Shift-drag starts a box zoom on Mapbox and MapLibre, for example; turn a gesture off with the map's prop, such as `boxZoom={false}`.

```
// Before

<DeckGL onClick={(info, event) => select(info, event.srcEvent.shiftKey)} />;



// After

<DeckGL onClick={(info, event) => select(info, event.srcEvent.originalEvent.shiftKey)} />
```

### Remove unsupported children[​](#remove-unsupported-children "Direct link to Remove unsupported children")

* **HTML and function children.** `DeckGL` children may only be deck.gl components, native elements, and components that render them. Wrap HTML in [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md). See [Replace HTML and function children](#replace-html-and-function-children).
* **react-map-gl `<Map>` as a child.** To let the map own the camera, use a map root. To keep deck.gl owning the camera, render the map in `<Html behind>`. React Map GL 8.2 and later follows the view's camera there; with an earlier version, use an `<Html>` function child, which passes it the view state as the previous API did. See [Reverse-controlled maps](https://deck.gl/next/docs/developer-guide/react/using-with-maps.md#reverse-controlled-maps).
* **`useWidget`.** Make a component for a custom widget with `createWidgetComponent`.
* **A custom `Deck` class.** For a custom overlay, use [`createDeckGL`](https://deck.gl/next/docs/api-reference/react/deckgl.md#custom-compatible-overlays).
