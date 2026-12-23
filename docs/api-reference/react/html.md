# Html

![From v10.0](https://img.shields.io/badge/from-v10.0-green.svg?style=flat-square)

Experimental. Renders HTML inside [`DeckGL`](deckgl.md): over the canvas, in one view's area, pinned to a position, or behind the canvas.

```tsx
import {Html} from '@deck.gl/react';
```

`DeckGL` children are deck.gl elements, so HTML can't be a direct child. `<Html>` renders its children with `react-dom` into an element beside the canvas, with the context of the tree around it. deck.gl places the element after each frame it draws, so pinned content moves with the camera in the same frame, without a React render. It works on the standalone root and on the [map roots](deckgl.md#map-root-properties).

## Usage

```tsx
import {DeckGL, Html, useViewState} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';

function ZoomLabel() {
  // Reads the enclosing <Html>'s view
  const viewState = useViewState();
  return <span>Zoom {viewState?.zoom.toFixed(1)}</span>;
}

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  <MapView id="main" />
  <MapView id="minimap" x="75%" y="75%" width="25%" height="25%" />

  {/* Pinned to a position, and centered on it */}
  <Html position={[-122.45, 37.78]} center>
    <div className="marker">San Francisco</div>
  </Html>

  {/* In the minimap's area */}
  <Html viewId="minimap">
    <ZoomLabel />
  </Html>
</DeckGL>;
```

## Properties

#### `children` (ReactNode | Function, optional) {#children}

The content. It renders in its own React root, with the context of the tree around `<Html>`. An error it throws reaches the error boundaries around `DeckGL`.

A function receives the view's view state from [`useViewState`](hooks.md#useviewstate) and renders again when the camera changes. It first renders once deck.gl has drawn the view. Use it for content that reads the camera:

```tsx
<Html>{viewState => <span className="zoom">Zoom {viewState.zoom.toFixed(1)}</span>}</Html>
```

A React Map GL 8.2 `<Map>` follows the view's camera without a function. See [Reverse-controlled maps](../../developer-guide/react/using-with-maps.md#reverse-controlled-maps). Use a function for a base map that doesn't read the view, such as a Google map or an earlier React Map GL:

```tsx
<Html behind>
  {viewState => <Map {...viewState} mapStyle={MAP_STYLE} interactive={false} />}
</Html>
```

#### `viewId` (string, optional) {#viewid}

Places the element in the named view. By default, `<Html>` uses the nearest enclosing [view component](components.md#props-and-rendering) or [`<deckView>`](native-elements.md#deckview). With no enclosing view, it covers the whole canvas. An explicit `viewId` takes precedence.

```tsx
import {MapView} from '@deck.gl/react/core';

<MapView id="inset" width="25%" height="25%">
  <Html>Inset map</Html>
</MapView>
```

The [view hooks](hooks.md) inside `<Html>` read this view when they are called without a `viewId`.

#### `position` (number[], optional) {#position}

Pins the element's top-left corner to a position in the view's coordinates, such as `[longitude, latitude]` or `[longitude, latitude, altitude]`. It moves with the camera.

#### `center` (boolean, optional) {#center}

With `position`, centers the element on the position instead.

#### `behind` (boolean, optional) {#behind}

Puts the element before the canvas, so deck.gl draws over it. Use it for a base map that follows a deck.gl view. The element has no z-index, so a map's controls, which have one, stay above the canvas.

#### `pointerEvents` (string, optional) {#pointerevents}

CSS `pointer-events` of the content. Default: `'auto'`, so buttons, links and inputs work. The element itself covers its view and never takes input, so the canvas gets input everywhere but on the content.

Set it to `'none'` for content that should not block the canvas, such as a label over a pickable layer.

#### `className` (string, optional) {#classname}

Class name of the element. The content renders inside one more element within it, so a child selector such as `.overlay > .label` does not match the content; use a descendant selector.

#### `style` (object, optional) {#style}

More inline styles of the element. `<Html>` sets its `position`, `left`, `top`, `width`, `height` and `transform`.

## Remarks

- The element is hidden until deck.gl has drawn its view, and its children first mount then, so content that measures itself sees its laid-out size. If the view goes away, the children keep their state in a hidden [`Activity`](https://react.dev/reference/react/Activity), and their effects run again when the view returns. React 19.0 and 19.1 have no `Activity`, so there the children stay rendered, with their effects, while the element is hidden.
- On a [map root](deckgl.md#map-root-properties), deck.gl draws only after its overlay is added to the map. Add the overlay with the [`map`](deckgl.md#map) prop, or from a component outside `<Html>`: an effect inside `<Html>` that adds it never runs, and the map stays empty.
- Elements without `behind` stack in the order they were mounted, below deck.gl's widgets. Elements mounted in one render follow the tree order. To change the stacking later, such as after reordering `<Html>` siblings, set `zIndex` in `style`.
- Inside a `Suspense` boundary that shows its fallback, the element is hidden too, and its children keep their state.
- On the server, `<Html>` renders nothing.
- To place content in a React render, such as an SVG overlay, project positions with [`useProjection`](hooks.md#useprojection).

## Source

[modules/react/src/dom/html.tsx](https://github.com/visgl/deck.gl/blob/master/modules/react/src/dom/html.tsx)
