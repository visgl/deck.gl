# Hooks

![From v10.0](https://img.shields.io/badge/from-v10.0-green.svg?style=flat-square)

Experimental. Components inside [`DeckGL`](https://deck.gl/next/docs/api-reference/react/deckgl.md) can read its views and `Deck` with these hooks. They work on the standalone root and on the [map roots](https://deck.gl/next/docs/api-reference/react/deckgl.md#map-root-properties), and throw outside `DeckGL`.

```
import {useAfterRender, useDeck, useProjection, useViewState} from '@deck.gl/react';
```

## `useViewState`[​](#useviewstate "Direct link to useviewstate")

```
useViewState<ViewStateT = MapViewState>(viewId?: string): ViewStateT | null

useViewState<ViewStateT = MapViewState, SelectedT>(

  select: (viewState: ViewStateT) => SelectedT,

  viewId?: string

): SelectedT | null
```

Returns a view's view state and re-renders the component when the camera changes. The view state matches the frame deck.gl last drew. It includes the view's own [`viewState`](https://deck.gl/next/docs/api-reference/core/view.md#viewstate) overrides and its [`padding`](https://deck.gl/next/docs/api-reference/core/view.md#padding). On a map root, it is the map's camera.

* `select` (function, optional) - Derives a value from the view state. The hook then returns that value, and re-renders the component only when it changes, compared with `Object.is`.
* `viewId` (string, optional) - The view's id. Default: the enclosing [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md)'s `viewId`, then the first view.

Returns `null` until deck.gl has rendered the view. For a view other than `MapView`, pass its view state type, such as `useViewState<OrbitViewState>('orbit')`.

Without `select`, the component renders on every frame in which the camera moves. Pass `select` when the component needs a value that changes less often, such as a zoom threshold:

```
function Labels({data}) {

  // Renders when the camera crosses zoom 10, not on every camera change

  const zoomedIn = useViewState(viewState => viewState.zoom > 10);

  return <TextLayer id="labels" data={data} visible={Boolean(zoomedIn)} />;

}



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <Labels data={cities} />

</DeckGL>;
```

A `select` that returns a new object or array on each call renders on every camera change. Return a number, string or boolean.

An [`<Html>` function child](https://deck.gl/next/docs/api-reference/react/html.md#children) receives the same view state.

To write a value that changes on every frame to the DOM, use [`useAfterRender`](#useafterrender), which does not render the component.

## `useProjection`[​](#useprojection "Direct link to useprojection")

```
useProjection(viewId?: string): Projection | null
```

Returns the projection of a view's camera and re-renders the component when the camera or the view's size changes.

* `viewId` (string, optional) - The view's id. Default: the enclosing [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md)'s `viewId`, then the first view.

Returns `null` until deck.gl has rendered the view. A `Projection` has:

* `project(position)` - The pixel of a position in the view's coordinates, such as `[longitude, latitude]`, from the top-left corner of the view's area.
* `unproject(pixel)` - The position under a pixel, `[x, y]` or `[x, y, depth]`, from the top-left corner of the view's area.

```
function Route({path}: {path: [number, number][]}) {

  const projection = useProjection();

  if (!projection) {

    return null;

  }

  const points = path.map(position => projection.project(position).join(',')).join(' ');

  return (

    <svg width="100%" height="100%">

      <polyline points={points} fill="none" stroke="orange" />

    </svg>

  );

}



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <Html>

    <Route path={ROUTE} />

  </Html>

</DeckGL>;
```

To pin one element to a position, use [`<Html position>`](https://deck.gl/next/docs/api-reference/react/html.md#position). It moves with the camera without a React render.

## `useAfterRender`[​](#useafterrender "Direct link to useafterrender")

```
useAfterRender<ViewStateT = MapViewState>(

  callback: (frame: {viewport: Viewport; viewState: ViewStateT}) => void,

  viewId?: string

): void
```

Calls `callback` after each frame deck.gl draws, before the browser shows it, without rendering the component. Use it to write to the DOM or a ref at frame rate.

* `callback` (function) - Receives the view's [`Viewport`](https://deck.gl/next/docs/api-reference/core/viewport.md) and view state in the frame deck.gl just drew. The latest function is used, so it needs no dependency list.
* `viewId` (string, optional) - The view's id. Default: the enclosing [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md)'s `viewId`, then the first view.

The callback is not called before deck.gl first draws the view. It is also called once when the component mounts, or `viewId` changes, after a frame has been drawn. deck.gl draws only when something changed, so the callback does not run on an idle screen.

```
function Coordinates() {

  const ref = useRef<HTMLDivElement>(null);

  useAfterRender(({viewState}) => {

    if (ref.current) {

      ref.current.textContent = `${viewState.longitude.toFixed(4)}, ${viewState.latitude.toFixed(4)}`;

    }

  });

  return <div ref={ref} />;

}



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <Html>

    <Coordinates />

  </Html>

</DeckGL>;
```

Do not call `setState` in the callback. For a value React renders, use [`useViewState`](#useviewstate) with `select`.

## `useDeck`[​](#usedeck "Direct link to usedeck")

```
useDeck<InstanceT = Deck>(): InstanceT | null
```

Returns the root's instance and re-renders the component once it exists: the `Deck` on the standalone root, and the overlay on a [map root](https://deck.gl/next/docs/api-reference/react/deckgl.md#map-root-properties), as [`onDeckChange`](https://deck.gl/next/docs/api-reference/react/deckgl.md#ondeckchange) and [`ref`](https://deck.gl/next/docs/api-reference/react/deckgl.md#ref) do. Returns `null` before then. On a map root, pass the overlay's type, such as `useDeck<MapboxOverlay>()`.

```
function PickOnKey() {

  const deck = useDeck();

  useEffect(() => {

    if (!deck) return undefined;

    // Log the object at (100, 100) when P is pressed. On a map root, the overlay picks with

    // `pickObject` instead.

    const onKeyDown = (event: KeyboardEvent) => {

      if (event.key === 'p') deck.pickObjectAsync({x: 100, y: 100}).then(console.log);

    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);

  }, [deck]);

  return null;

}
```

## Source[​](#source "Direct link to Source")

[modules/react/src/dom/viewport-hooks.ts](https://github.com/visgl/deck.gl/tree/master/modules/react/src/dom/viewport-hooks.ts)
