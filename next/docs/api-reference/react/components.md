# Components

![From v10.0](https://img.shields.io/badge/from-v10.0-green.svg?style=flat-square)

`@deck.gl/react` has a component for every layer, view, widget and effect that deck.gl ships. Each subpath matches a deck.gl module, and each component has the deck.gl class's name:

| Import                              | Components                            | Install                       |
| ----------------------------------- | ------------------------------------- | ----------------------------- |
| `@deck.gl/react/core`               | Every view                            | `@deck.gl/core`               |
| `@deck.gl/react/core`               | `LightingEffect`, `PostProcessEffect` | `@deck.gl/core`               |
| `@deck.gl/react/layers`             | Every layer                           | `@deck.gl/layers`             |
| `@deck.gl/react/geo-layers`         | Every layer                           | `@deck.gl/geo-layers`         |
| `@deck.gl/react/aggregation-layers` | Every layer                           | `@deck.gl/aggregation-layers` |
| `@deck.gl/react/mesh-layers`        | Every layer                           | `@deck.gl/mesh-layers`        |
| `@deck.gl/react/widgets`            | Every widget                          | `@deck.gl/widgets`            |

Install the deck.gl package behind each subpath you use.

## Props and rendering[​](#props-and-rendering "Direct link to Props and rendering")

A component takes the props of the class's constructor and builds a new instance on every render. It renders that instance as a [native element](https://deck.gl/next/docs/api-reference/react/native-elements.md). deck.gl matches the new layer with the previous one by `id` and updates only what changed.

```
import {MapView} from '@deck.gl/react/core';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import {ZoomWidget} from '@deck.gl/react/widgets';



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <MapView id="main" />

  <ScatterplotLayer id="points" data={points} getPosition={d => d.position} />

  <ZoomWidget id="zoom" placement="top-right" />

</DeckGL>;
```

## Ids[​](#ids "Direct link to Ids")

deck.gl matches each new layer, view, widget and effect with the previous one that has the same `id`, and keeps the matched one's state: a layer's GPU buffers and loaded data, a widget's DOM. Without an `id`, an instance keeps deck.gl's default, its class name, which every instance of the class shares. So the renderer gives a component or [native element](https://deck.gl/next/docs/api-reference/react/native-elements.md) without an `id` one from its place in the React tree:

```
<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  {/* ScatterplotLayer/roads and ScatterplotLayer/rivers */}

  {['roads', 'rivers'].map(key => (

    <ScatterplotLayer key={key} data={DATA[key]} getPosition={d => d.position} />

  ))}

</DeckGL>
```

The generated id is the class's default id, then, from the top of `DeckGL` down, each element's `key`, or `#` and its index among its siblings, separated by `/`. Keys are escaped, so `key="a/b"` gives `a%2Fb`, and no two elements can get the same id. A component that renders a single unkeyed element adds nothing, so `<ScatterplotLayer key="roads" />`, or your own `<Roads key="roads" />` that renders one, gives `ScatterplotLayer/roads`. An element alone at the top of `DeckGL` keeps deck.gl's default id. The id lasts as long as React keeps the element mounted.

deck.gl effects take no `id`. A `LightingEffect` has the id `lighting-effect`, and a `PostProcessEffect` takes its id from its effect definition. An effect component uses that id as the base, so two effects of one kind can render together. A [`<deckEffect>`](https://deck.gl/next/docs/api-reference/react/native-elements.md#deckeffect) keeps its effect's id.

A widget or effect gets its id in place, and keeps it if you later pass the same instance in a `widgets` or `effects` prop.

An `id` you pass is always kept, even one that equals the class's default, such as `<MapView id="MapView" />` or `<ZoomWidget id="zoom" />`.

### When you need an id[​](#when-you-need-an-id "Direct link to When you need an id")

* **Lists that change.** As in any React list, give each element a `key`, or give it an `id`. Without either, inserting, removing or reordering items moves the index-based ids. Each layer then takes over another layer's state and recomputes its attributes, and a `TileLayer` fetches its tiles again. A conditional element, such as `{show && <ScatterplotLayer ... />}`, keeps its siblings' ids, because React keeps its place.
* **Code that refers to an id.** A `layerFilter`, picking results (`info.layer.id`), `getTooltip`, a view state keyed by view id, a view's `viewState: {id}`, a widget's `viewId`, `deck.getViewports()` and `onViewStateChange`'s `viewId` all use the final id. A generated id is predictable, but it changes when you move the element, so give these an explicit `id`.
* **Elements that must match a prop entry.** A `views`, `widgets` or `effects` prop entry on `DeckGL` replaces the element with the same final id. An element without an `id` has a generated one, so to replace it from a prop, give both the same explicit `id`. A `layers` prop entry never replaces a layer element.

Outside production builds, the renderer warns when two layers, views, widgets or effects reach deck.gl with the same id, and names both. For example, an explicit `id` can equal a generated one, or a `layers` prop entry can share an id with a layer element.

## Types[​](#types "Direct link to Types")

Props are checked against the class's props type, such as `ScatterplotLayerProps`. Layer components take the same type parameters as the class:

* The data type is inferred from `data`, or passed explicitly: `<ScatterplotLayer<Point> ... />`.

* `GeoJsonLayer` and `MVTLayer` take the feature properties type: `<GeoJsonLayer<{population: number}> ... />`.

* The second type parameter types extension props, as in deck.gl:

  ```
  <ScatterplotLayer<Point, DataFilterExtensionProps<Point>>

    id="points"

    data={points}

    extensions={[new DataFilterExtension()]}

    getFilterValue={d => d.size}

  />
  ```

* Every layer component takes `beforeId` and `slot`, which the Mapbox and MapLibre overlays read in interleaved mode, with no type argument: `<PathLayer id="trails" beforeId="labels" />`. Other roots ignore them. The type is `MapLayerProps` from `@deck.gl/react`.

The types need TypeScript 5.3 or later. Before TypeScript 6.0, also set `skipLibCheck: true` in your `tsconfig.json`.

## Effects[​](#effects "Direct link to Effects")

`LightingEffect` takes its lights as props, keyed by name:

```
<LightingEffect ambient={new AmbientLight({intensity: 1})} sun={new DirectionalLight({direction: [-1, -3, -1]})} />
```

`PostProcessEffect` takes a luma.gl effect definition and optional per-frame inputs.

```
import {vignetteEffect} from '@luma.gl/engine/effects';



<PostProcessEffect definition={vignetteEffect} uniforms={{vignette: {radius: 0.5}}} />;
```

## Custom classes[​](#custom-classes "Direct link to Custom classes")

Make JSX components for custom classes using one of the provided factories:

```
import {

  createEffectComponent,

  createLayerComponent,

  createViewComponent,

  createWidgetComponent

} from '@deck.gl/react';



export const FlowLayer = createLayerComponent(DeckFlowLayer);

export const MinimapView = createViewComponent(DeckMinimapView);

export const LegendWidget = createWidgetComponent(DeckLegendWidget);

export const OutlineEffect = createEffectComponent(DeckOutlineEffect);
```

| Factory                                        | Takes                                                  | The component                                                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createLayerComponent(LayerClass)`             | A layer class                                          | Keeps the class's type parameters, so `<FlowLayer<Flow> ... />` types the accessors                                                                                                 |
| `createViewComponent(ViewClass)`               | A view class                                           | Passes children through                                                                                                                                                             |
| `createWidgetComponent(WidgetClass, options?)` | A widget class whose constructor takes a props object  | With the experimental `render` option, renders a custom widget's UI with React. See [React Widgets](https://deck.gl/next/docs/developer-guide/custom-widgets/react-widgets.md) |
| `createEffectComponent(EffectClass)`           | An effect class whose constructor takes a props object |                                                                                                                                                                                     |

React DevTools shows each component under the class's `layerName`, or its class name.

The factories call `new Class(props)`. A class whose constructor takes other arguments, as `new PostProcessEffect(definition, options)` does, has no factory: create the instance yourself and render it with a [native element](https://deck.gl/next/docs/api-reference/react/native-elements.md).

## Limitations[​](#limitations "Direct link to Limitations")

* deck.gl receives JSX children, and the props rendered with them, in a task after React commits the render. Code that draws or captures each frame right after a render, such as a video exporter, should pass its layers, views and widgets as `DeckGL` props, such as [`layers`](https://deck.gl/next/docs/api-reference/core/deck.md#layers), with no JSX children. deck.gl then receives them in that commit. See [#11748](https://github.com/visgl/deck.gl/issues/11748).

## Source[​](#source "Direct link to Source")

[modules/react/src/wrappers](https://github.com/visgl/deck.gl/tree/master/modules/react/src/wrappers)
