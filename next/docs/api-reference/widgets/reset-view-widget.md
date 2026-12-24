# ResetViewWidget

deck.gl 10.0 (prerelease)

(from v9.2)

This widget resets the view state of a deck.gl viewport to its initial state. The user clicks the widget to return to the initial view.

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';
import {ResetViewWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  initialViewState: {
    longitude: 0,
    latitude: 52,
    zoom: 4
  },
  controller: true,
  widgets: [
    new ResetViewWidget({
      initialViewState: {
        longitude: -20,
        latitude: 15,
        zoom: 0
      }
    })
  ]
});
```

```
import {Deck} from '@deck.gl/core';
import {ResetViewWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  initialViewState: {
    longitude: 0,
    latitude: 52,
    zoom: 4
  },
  controller: true,
  widgets: [
    new ResetViewWidget({
      initialViewState: {
        longitude: -20,
        latitude: 15,
        zoom: 0
      }
    })
  ]
});
```

```
import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {ResetViewWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  return (
    <DeckGL
      initialViewState={{
        longitude: 0,
        latitude: 52,
        zoom: 4
      }}
      controller
    >
      <ResetViewWidget
        initialViewState={{
          longitude: -20,
          latitude: 15,
          zoom: 0
        }}
      />
    </DeckGL>
  );
}
```

## Constructor

```
import {ResetViewWidget, type ResetViewWidgetProps} from '@deck.gl/widgets';
new ResetViewWidget({} satisfies ResetViewWidgetProps);
```

## Types

### `ResetViewWidgetProps`

The `ResetViewWidget` accepts the generic [`WidgetProps`](https://deck.gl/next/docs/api-reference/core/widget.md#widgetprops) and:

#### `label` (string, optional)

* Default: `'Reset View'`

Tooltip message displayed while hovering a mouse over the widget.

#### `tooltip` (string | HTMLElement | false, optional)

* Default: value of `label`

Custom tooltip content. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

#### `initialViewState` (ViewState, optional)

* Default: `deck.props.initialViewState`

The initial view state to reset the view to.

#### `onReset` (Function, optional)

```
(params: {viewId: string; viewState: Record<string, unknown>}) => void
```

* Default: `() => {}`

Callback when the reset view button is clicked.

* `viewId`: The view being reset
* `viewState`: The view state being reset to

## Styles

Learn more about how to replace icons in the [styling guide](https://deck.gl/next/docs/api-reference/widgets/styling.md#replacing-icons).

| Name | Type | Default |
| - | - | - |
| `--icon-reset-view` | [SVG Data Url](https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url) | \[Material Symbol Reset Focus]\[icon_reset_view] |

## Source

[modules/widgets/src/reset-view-widget.tsx](https://github.com/visgl/deck.gl/tree/master/modules/widgets/src/reset-view-widget.tsx)
