# Migrating from the previous API

This page lists the changes to make when you move an app from the deck.gl 9 React API to the React
renderer. deck.gl 10 publishes the previous API as `@deck.gl/react/legacy`, and the renderer as
`@deck.gl/react`. See [From `@deck.gl/react` 9](#from-deckglreact-9). Start with
[Write JSX](#write-jsx), which shows the syntax you end up with.

## Requirements

- React 19.2 or later.
- deck.gl 10.
- TypeScript 5.3 or later, if you use TypeScript.
- A client module: in an app that uses React Server Components, import `DeckGL` from a
  `'use client'` module. See [Render on the client](../../get-started/using-with-react.md#using-deckgl-with-ssr).

## Write JSX

Import the root, and import a component for each deck.gl class from the subpath named after its
deck.gl module. Install the deck.gl package behind each subpath you import.

```tsx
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

| Subpath | Components |
| --- | --- |
| `/core` | The views, `LightingEffect` and `PostProcessEffect` |
| `/layers`, `/geo-layers`, `/aggregation-layers`, `/mesh-layers` | Every layer in that deck.gl module |
| `/widgets` | Every widget in `@deck.gl/widgets` |

Components can sit at any depth inside your own components, which can use hooks and context.
Props are checked against the class, and layer components take its type parameters. For a custom
class, make a component once with `createLayerComponent`, `createViewComponent`,
`createWidgetComponent` or `createEffectComponent`, exported from the root. To render an instance
you built yourself, use `<deckLayer layer={layer} />`, `<deckView>`, `<deckWidget>` or
`<deckEffect>`. See [Components](../../api-reference/react/components.md) and
[Native elements](../../api-reference/react/native-elements.md).

## From `@deck.gl/react` 9

### Run the codemod

A [jscodeshift](https://github.com/facebook/jscodeshift) transform makes the edits below that need no judgment:

```bash
curl -L https://codeload.github.com/visgl/deck.gl/tar.gz/master | tar -xz --strip-components=3 deck.gl-master/scripts/codemods/v10
npx jscodeshift --parser tsx -t v10/index.cjs src
```

The first line downloads the [deck.gl 10 codemods](https://github.com/visgl/deck.gl/tree/master/scripts/codemods/v10) into a `v10` folder.

It changes the `DeckGL` import, imports layer, view and widget components for classes used as JSX, moves a react-map-gl map child into `<Html behind>` and HTML elements into `<Html>`, replaces `ref.current.deck`, and removes the `ContextProvider` prop. It prints the file and line of what it leaves for you: function children, expressions and components it does not recognize among `DeckGL`'s children, maps inside a view, classes used both as JSX and with `new`, classes from `deck.gl` used as JSX, refs it can't follow, and removed exports such as `useWidget`. It also prints each `<Html>` it gives `pointerEvents="none"`, for you to check. Format the result with your own formatter.

### Change the imports

The root is a named export. Import layers, views and widgets from the `@deck.gl/react` subpaths
instead of the deck.gl modules; the JSX stays the same.

<!-- snippet-check: skip -->
```tsx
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

The root takes the same deck.gl props, renders the same wrapper and canvas, and orders the
`layers` and `views` props against JSX the same way. See
[Root DOM and sizing](../../api-reference/react/deckgl.md#root-dom-and-sizing).

For a `MapboxOverlay` or `MapLibreOverlay`, import `DeckGL` from `/mapbox` or `/maplibre` and
attach the overlay to the map you create. See [Using with maps](using-with-maps.md).

### Removed props reset

Removing a prop now resets it to deck.gl's default. `@deck.gl/react` 9 kept the last value for most
props. A prop set to `undefined`, such as `onLoad={debug ? onLoad : undefined}`, also gets the
default, where `@deck.gl/react` 9 stored the `undefined` and could crash calling it; deck.gl handles
that case itself ([deck.gl#10906](https://github.com/visgl/deck.gl/pull/10906)). A few props only apply when deck.gl is created, and changing them later has no effect; see
[Props that only apply at creation](../../api-reference/react/deckgl.md#props-that-only-apply-at-creation).

### Replace `DeckGLRef`

The root's `ref` receives the `Deck` instance, or the overlay on a map root. Picking calls stay
the same; replace `deckRef.current.deck` with `deckRef.current`:

```tsx
// Before
const deckRef = useRef<DeckGLRef>(null);
deckRef.current?.pickObject({x, y});

// After
const deckRef = useRef<Deck>(null);
deckRef.current?.pickObject({x, y});
```

To re-render when the instance is created or torn down, store it in state with `onDeckChange`.
In place of `DeckGLContext`, components inside `DeckGL` can read the instance with
[`useDeck`](../../api-reference/react/hooks.md#usedeck), and a view's view state with
[`useViewState`](../../api-reference/react/hooks.md#useviewstate).

### Replace HTML and function children

HTML children and function children become [`<Html>`](../../api-reference/react/html.md). A
function child of `<Html>` receives the view state of its view, like the `viewState` argument of a
`DeckGL` function child:

```tsx
// Before
<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  <MapView id="minimap" x="75%" width="25%" height="25%">
    {({viewport}) => <span className="label">Zoom {viewport.zoom.toFixed(1)}</span>}
  </MapView>
</DeckGL>

// After
<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  <MapView id="minimap" x="75%" width="25%" height="25%" />
  <Html viewId="minimap" pointerEvents="none">
    {viewState => <span className="label">Zoom {viewState.zoom.toFixed(1)}</span>}
  </Html>
</DeckGL>
```

Content in `<Html>` takes pointer input, so buttons and links work. That input no longer reaches
deck.gl, as it did in `@deck.gl/react` 9: a pan or zoom does not start on the content, and the
hover ends when the pointer moves onto it. Set `pointerEvents="none"` on content that only shows
something, such as a label or a marker.

To pin content to a position, which needed `viewport.project` in a function child, use the
`position` prop. It moves with the camera without a React render:

```tsx
// Before
<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  {({viewport}) => {
    const [x, y] = viewport.project([-122.45, 37.78]);
    return <div className="marker" style={{position: 'absolute', left: x, top: y}} />;
  }}
</DeckGL>

// After
<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  <Html position={[-122.45, 37.78]} pointerEvents="none">
    <div className="marker" />
  </Html>
</DeckGL>
```

### Read events on a map root

On a map root the map receives input first, which changes two things for an app that had `<Map>`
as a child of `DeckGL`:

- A callback's `event.srcEvent` is the map's event. The browser event is
  `event.srcEvent.originalEvent` on Mapbox and MapLibre, and `event.srcEvent.domEvent` on Google
  Maps.
- The map's own gestures run. Shift-drag starts a box zoom on Mapbox and MapLibre, for example;
  turn a gesture off with the map's prop, such as `boxZoom={false}`.

```tsx
// Before
<DeckGL onClick={(info, event) => select(info, event.srcEvent.shiftKey)} />

// After
<DeckGL onClick={(info, event) => select(info, event.srcEvent.originalEvent.shiftKey)} />
```

### Remove unsupported children

- **HTML and function children.** `DeckGL` children may only be deck.gl components, native
  elements, and components that render them. Wrap HTML in
  [`<Html>`](../../api-reference/react/html.md). See [Replace HTML and function children](#replace-html-and-function-children).
- **react-map-gl `<Map>` as a child.** To let the map own the camera, use a map root. To keep
  deck.gl owning the camera, render the map in an `<Html behind>` function child, which passes it
  the view state as `/legacy` did. See
  [Reverse-controlled maps](using-with-maps.md#reverse-controlled-maps).
- **`useWidget`.** Make a component for a custom widget with `createWidgetComponent`.
- **A custom `Deck` class.** For a custom overlay, use
  [`createDeckGL`](../../api-reference/react/deckgl.md#custom-compatible-overlays).

Nesting a layer inside a view no longer draws it in that view only, as `@deck.gl/react/legacy` did. See
[Tree shape and deck.gl output](../../api-reference/react/native-elements.md#tree-shape-and-deckgl-output).
