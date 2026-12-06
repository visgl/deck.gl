# Hooks

![From v10.0](https://img.shields.io/badge/from-v10.0-green.svg?style=flat-square)

Experimental. Components inside [`DeckGL`](deckgl.md) can read its views and `Deck` with these hooks. They work on the standalone root and on the [map roots](deckgl.md#map-root-properties), and throw outside `DeckGL`.

```tsx
import {useDeck, useProjection, useViewState} from '@deck.gl/react';
```

## `useViewState` {#useviewstate}

```tsx
useViewState<ViewStateT = MapViewState>(viewId?: string): ViewStateT | null
```

Returns a view's view state and re-renders the component when the view's camera changes. It is the view state deck.gl drew the view with: the app's `viewState`, or the controller's camera with `initialViewState`, with the overrides in the view's own [`viewState`](../core/view.md#viewstate) prop applied, and the view's [`padding`](../core/view.md#padding) when it has one. On a map root, it is the map's camera.

* `viewId` - The view's id. Default: the enclosing [`<Html>`](html.md)'s `viewId`, then the first view.

Returns `null` until deck.gl has rendered the view. For a view other than `MapView`, pass its view state type, such as `useViewState<OrbitViewState>('orbit')`.

```tsx
function Labels({data}) {
  const viewState = useViewState();
  // Show labels only when zoomed in
  return <TextLayer id="labels" data={data} visible={(viewState?.zoom ?? 0) > 10} />;
}

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
  <Labels data={cities} />
</DeckGL>;
```

With several views, pass the id of the view to read. A function child of [`<Html>`](html.md#children) receives the view state of its `viewId`'s view, for example to spread on a controlled base map.

## `useProjection` {#useprojection}

```tsx
useProjection(viewId?: string): Projection | null
```

Returns the projection of a view's camera and re-renders the component when the camera or the view's size changes.

* `viewId` - The view's id. Default: the enclosing [`<Html>`](html.md)'s `viewId`, then the first view.

Returns `null` until deck.gl has rendered the view. A `Projection` has:

* `project(position)` - The pixel of a position in the view's coordinates, such as `[longitude, latitude]`, from the top-left corner of the view's area.
* `unproject(pixel)` - The position under a pixel, `[x, y]` or `[x, y, depth]`, from the top-left corner of the view's area.

```tsx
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

To pin one element to a position, use `<Html position>`, which moves it with the camera without a React render.

## `useDeck` {#usedeck}

```tsx
useDeck<InstanceT = Deck>(): InstanceT | null
```

Returns the root's instance and re-renders the component once it exists: the `Deck` on the standalone root, and the overlay on a [map root](deckgl.md#map-root-properties), as [`onDeckChange`](deckgl.md#ondeckchange) and [`ref`](deckgl.md#ref) do. Returns `null` before then. On a map root, pass the overlay's type, such as `useDeck<MapboxOverlay>()`.

```tsx
function PickOnKey() {
  const deck = useDeck();
  useEffect(() => {
    if (!deck) return undefined;
    // Log the object at (100, 100) when P is pressed
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'p') console.log(deck.pickObject({x: 100, y: 100}));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deck]);
  return null;
}
```

## Source

[modules/react/src/dom/viewport-hooks.ts](https://github.com/visgl/deck.gl/tree/master/modules/react/src/dom/viewport-hooks.ts)
