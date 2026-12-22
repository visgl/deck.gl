# React Widgets

Rendering widget UI with [React](https://react.dev/) lets you build deck.gl widgets with the same components, hooks and state management as the rest of a React application. This guide walks through rendering a custom widget's UI with React using [`@deck.gl/react`](https://deck.gl/next/docs/api-reference/react/overview.md).

We recommend that users writing their own widgets be familiar with the `Widget` base class. Consider reviewing the [Universal Widgets](https://deck.gl/next/docs/developer-guide/custom-widgets/universal-widgets.md) guide first.

## Two Ways to Use React with Widgets[​](#two-ways-to-use-react-with-widgets "Direct link to Two Ways to Use React with Widgets")

There are two distinct patterns, and it is important to pick the right one:

1. **Wrap a universal widget in a React component.** The widget renders its own UI (with DOM APIs or [Preact](https://deck.gl/next/docs/developer-guide/custom-widgets/preact-widgets.md)); React only manages its lifecycle and props. This is how the widgets exported from `@deck.gl/react/widgets` are made, and it takes one line:

   ```
   import {createWidgetComponent} from '@deck.gl/react';

   import {SwitchWidget as DeckSwitchWidget} from './switch-widget';



   export const SwitchWidget = createWidgetComponent(DeckSwitchWidget);
   ```

   `SwitchWidget` is the toggle from [Managing Widget State](https://deck.gl/next/docs/developer-guide/custom-widgets/universal-widgets.md#managing-widget-state), which renders its own button. Render it inside `DeckGL` like any other widget component: `<SwitchWidget onChange={setOn} />`. Use this whenever the widget already exists or should also work outside React. See [Custom classes](https://deck.gl/next/docs/api-reference/react/components.md#custom-classes).

2. **Render a custom widget's UI with React.** The widget class keeps everything that touches deck.gl, and React renders its UI into the widget's root element. This is the subject of the rest of this guide. It suits a widget written for a React application.

Rendering with React is for your own widgets. The built-in widgets keep their own UI; customize them through their props and [themes](https://deck.gl/next/docs/api-reference/widgets/styling.md).

## Why Render Widget UI with React?[​](#why-render-widget-ui-with-react "Direct link to Why Render Widget UI with React?")

Widget UI implemented with React leverages the strengths of React's component model, allowing:

* **Easy Composition:** Reuse your application's component library and design system inside the widget.
* **Shared State:** Read application state from React context or a store directly in the widget UI.
* **Declarative UI:** Define your UI in a predictable and straightforward manner using JSX.

## Writing a React Widget[​](#writing-a-react-widget "Direct link to Writing a React Widget")

### Prerequisites[​](#prerequisites "Direct link to Prerequisites")

Ensure your deck.gl project includes the `@deck.gl/react` package, which provides the `DeckGL` component and the [`createWidgetComponent`](https://deck.gl/next/docs/api-reference/react/components.md#custom-classes) factory.

```
npm install @deck.gl/react
```

### Example: Creating a Widget UI with React[​](#example-creating-a-widget-ui-with-react "Direct link to Example: Creating a Widget UI with React")

Below is a step-by-step example of a widget that rotates the map with two buttons.

#### Define Your Widget Class[​](#define-your-widget-class "Direct link to Define Your Widget Class")

Start by creating the widget class, which must extend the [`Widget`](https://deck.gl/next/docs/api-reference/core/widget.md) base class. The class is responsible for everything that touches deck.gl: view state, events, and lifecycle. It has no React code.

```
import {Widget, FlyToInterpolator} from '@deck.gl/core';

import type {WidgetProps, WidgetPlacement} from '@deck.gl/core';



export type RotateWidgetProps = WidgetProps & {

  /** Widget positioning within the view. Default 'top-right'. */

  placement?: WidgetPlacement;

  /** View to attach to and interact with. Required when using multiple views. Default `null`. */

  viewId?: string | null;

  /** Degrees to rotate per click. Default 90. */

  step?: number;

  /** Called after each rotation. */

  onRotate?: (params: {viewId: string; bearing: number}) => void;

};



export class RotateWidget extends Widget<RotateWidgetProps> {

  static defaultProps: Required<RotateWidgetProps> = {

    ...Widget.defaultProps,

    id: 'rotate',

    placement: 'top-right',

    viewId: null,

    step: 90,

    onRotate: () => {}

  };



  className = 'deck-widget-rotate';

  placement: WidgetPlacement = 'top-right';



  constructor(props: RotateWidgetProps) {

    super(props);

    this.setProps(this.props);

  }



  setProps(props: Partial<RotateWidgetProps>) {

    this.placement = props.placement ?? this.placement;

    this.viewId = props.viewId ?? this.viewId;

    super.setProps(props);

  }



  onRenderHTML(rootElement: HTMLElement) {

    // The UI outside React, if the class is also used from plain JavaScript

    rootElement.textContent = '';

  }



  rotate(delta: number) {

    for (const viewId of this.viewIds) {

      const viewState = this.getViewState(viewId);

      const bearing = (((viewState.bearing as number) ?? 0) + delta) % 360;

      this.setViewState(viewId, {

        ...viewState,

        bearing,

        transitionDuration: 300,

        transitionInterpolator: new FlyToInterpolator()

      });

      this.props.onRotate({viewId, bearing});

    }

  }

}
```

Remarks:

* `onRenderHTML` is abstract in `Widget` and must be implemented. The React component below replaces it; it only runs when the class is used without React.
* Define `onRenderHTML` and `onRemove` as methods, not arrow-function fields, so the React component can extend them.
* The `rotate` method uses the [view state helpers](https://deck.gl/next/docs/developer-guide/custom-widgets/universal-widgets.md#controlling-the-view) on the base class, so it works with both controlled and uncontrolled view state.

#### Create a Widget Component with `render`[​](#create-a-widget-component-with-render "Direct link to create-a-widget-component-with-render")

Make a component from the widget class with `createWidgetComponent`, and pass a `render` function. React renders what it returns into the widget's root element. `render` receives the widget deck.gl keeps, so the UI can call its methods, and the widget's current props:

```
import {createWidgetComponent} from '@deck.gl/react';

import {RotateWidget as DeckRotateWidget} from './rotate-widget';



export const RotateWidget = createWidgetComponent(DeckRotateWidget, {

  render: ({widget, props}) => (

    <>

      <button type="button" style={{pointerEvents: 'auto'}} onClick={() => widget.rotate(-props.step)}>

        Rotate CCW

      </button>

      <button type="button" style={{pointerEvents: 'auto'}} onClick={() => widget.rotate(props.step)}>

        Rotate CW

      </button>

    </>

  )

});
```

The `render` option is experimental.

Render the component inside `DeckGL`. Its props are typed with the `RotateWidgetProps` the class takes, so `<RotateWidget step={45} />` is type checked:

```
import type {MapViewState} from '@deck.gl/core';

import {DeckGL} from '@deck.gl/react';

import {RotateWidget} from './rotate-widget-component';



const INITIAL_VIEW_STATE: MapViewState = {longitude: -122.4, latitude: 37.8, zoom: 11};



export function App() {

  return (

    <DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

      <RotateWidget id="rotate" step={45} />

    </DeckGL>

  );

}
```

The base class creates the root element as for any widget, so the `deck-widget` class, the widget's own class name, `props.className` and `props.style` are applied, and the widget sits in the shared widget container at its `placement`. The UI renders with the context of the tree around `DeckGL`, so it can read your application's context, theme provider or store, and an error thrown while rendering it reaches the error boundaries around `DeckGL`. New props reach the widget and the UI, which updates in place and keeps its state.

Remarks:

* deck.gl keeps the first widget with each `id` and passes it the props of each new one. Give the component an `id`.
* Widget containers have `pointer-events: none` so they do not block interaction with the map. Interactive elements must set `pointer-events: auto`.

To attach the widget to one view of several, set its [`viewId`](https://deck.gl/next/docs/api-reference/core/widget.md#viewid). Nesting the component inside a view component does not attach it to that view.

```
<DeckGL views={[new MapView({id: 'main'}), new MapView({id: 'minimap', /* ... */})]}>

  <RotateWidget id="rotate" viewId="minimap" />

</DeckGL>
```

#### Reading Widget State in React[​](#reading-widget-state-in-react "Direct link to Reading Widget State in React")

Widget lifecycle methods run outside React. To reflect deck.gl state in your JSX, mirror it into React state from the widget's callbacks:

```
const [bearing, setBearing] = useState(0);



<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <RotateWidget id="rotate" onRotate={params => setBearing(params.bearing)} />

</DeckGL>;
```

For state that changes every frame (for example the current zoom), subclass the widget and override `onViewportChange` to call a setter passed through props, and throttle updates as needed.

### Styling Your React Component[​](#styling-your-react-component "Direct link to Styling Your React Component")

#### Adding Inline Styles[​](#adding-inline-styles "Direct link to Adding Inline Styles")

Pass inline styles through the component's `style` prop, as for a universal widget. The base class applies them to the widget's root element:

```
<RotateWidget id="rotate" style={{backgroundColor: 'blue', color: 'white'}} />
```

#### Adding CSS Classes[​](#adding-css-classes "Direct link to Adding CSS Classes")

Alternatively, pass a `className` along with styles in your stylesheet. Elements inside the UI can take classes as usual.

```
import './style.css';



<RotateWidget id="rotate" className="custom-rotate-widget" />;
```

```
/* style.css */

.custom-rotate-widget {

  padding: 10px;

  background-color: #333;

  color: white;

}
```

#### Applying the deck.gl Widget Design System[​](#applying-the-deckgl-widget-design-system "Direct link to Applying the deck.gl Widget Design System")

deck.gl ships a widget stylesheet that the built-in widgets rely on. You can reuse its classes and CSS variables so your widget matches the built-in ones and follows the application's theme. See [Styling Widgets](https://deck.gl/next/docs/api-reference/widgets/styling.md) for the full list of variables.

```
import '@deck.gl/widgets/stylesheet.css';



export const RotateWidget = createWidgetComponent(DeckRotateWidget, {

  render: ({widget}) => (

    <div className="deck-widget-button-group horizontal">

      <div className="deck-widget-button">

        <button type="button" className="deck-widget-icon-button" aria-label="Rotate counter-clockwise" onClick={() => widget.rotate(-90)}>

          ↺

        </button>

      </div>

      <div className="deck-widget-button">

        <button type="button" className="deck-widget-icon-button" aria-label="Rotate clockwise" onClick={() => widget.rotate(90)}>

          ↻

        </button>

      </div>

    </div>

  )

});
```

```
/* style.css */

.deck-widget-rotate {

  --button-size: 36px;

}
```

To show themed tooltips on your buttons, apply the `deck-widget-tooltip` class to your tooltip element, see [Widget Tooltips](https://deck.gl/next/docs/api-reference/widgets/tooltips.md#writing-tooltips-in-custom-widgets).
