# ZoomWidget

deck.gl 9.4

(from v9.0)

This widget controls the zoom level of a deck.gl view. Click '+' to zoom in or '-' to zoom out by the configured `zoomStep`. Supports controlling Map and Globe views.

JavaScript:

```js
import {ZoomWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  initialViewState: {
    longitude: 0,
    latitude: 52,
    zoom: 4
  },
  controller: true,
  widgets: [
    new ZoomWidget({placement: 'top-left'})
  ]
});
```

TypeScript:

```ts
import {ZoomWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  initialViewState: {
    longitude: 0,
    latitude: 52,
    zoom: 4
  },
  controller: true,
  widgets: [
    new ZoomWidget({placement: 'top-left'})
  ]
});
```

React:

```tsx
import React from 'react';
import {DeckGL, ZoomWidget} from '@deck.gl/react';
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
      <ZoomWidget placement="top-left" />
    </DeckGL>
  );
}
```

React Controlled:

```tsx
import React, {useState, useCallback} from 'react';
import {DeckGL, ZoomWidget} from '@deck.gl/react';
import type {MapViewState} from '@deck.gl/core';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  const [viewState, setViewState] = useState<MapViewState>({
    longitude: 0,
    latitude: 52,
    zoom: 4
  });

  const onViewStateChange = useCallback(({viewState: vs}) => {
    setViewState(vs as MapViewState);
  }, []);

  return (
    <DeckGL viewState={viewState} onViewStateChange={onViewStateChange} controller>
      <ZoomWidget placement="top-left" />
    </DeckGL>
  );
}
```

## Constructor

```ts
import {ZoomWidget, type ZoomWidgetProps} from '@deck.gl/widgets';
new ZoomWidget({} satisfies ZoomWidgetProps);
```

## Types

### `ZoomWidgetProps`

The `ZoomWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.4/docs/api-reference/core/widget.md#widgetprops) and:

#### `orientation` (string, optional)

* Default: `'vertical'`

Widget button orientation. Valid options are `vertical` or `horizontal`.

#### `zoomAxis` (string, optional)

* Default: `'all'`

Which axes to apply zoom to. One of 'X', 'Y' or 'all'.
Only effective if the current view is an [OrthographicView](https://deck.gl/9.4/docs/api-reference/core/orthographic-view.md).

#### `zoomStep` (number, optional)

(from v9.4)

* Default: `1`

Zoom level delta applied by each button click.

#### `zoomInLabel` (string, optional)

* Default: `'Zoom In'`

Tooltip message displayed while hovering a mouse over the zoom in button.

#### `zoomInTooltip` (string | HTMLElement | false, optional)

* Default: value of `zoomInLabel`

Custom tooltip content for the zoom in button. Overrides the default label text in the tooltip. Pass `false` to disable.

#### `zoomOutLabel` (string, optional)

* Default: `'Zoom Out'`

Tooltip message displayed while hovering a mouse over the zoom out button.

#### `zoomOutTooltip` (string | HTMLElement | false, optional)

* Default: value of `zoomOutLabel`

Custom tooltip content for the zoom out button. Overrides the default label text in the tooltip. Pass `false` to disable.

#### `transitionDuration` (number, optional)

* Default: `200`

Zoom transition duration in milliseconds.

#### `onZoom` (Function, optional)

```ts
(params: {viewId: string; delta: number; zoom: number}) => void
```

* Default: `() => {}`

Callback when zoom buttons are clicked. Called for each viewport that will be zoomed.

- `viewId`: The view being zoomed
- `delta`: Zoom direction (+1 for zoom in, -1 for zoom out)
- `zoom`: The new zoom level
- `zoomX`: The new zoom level on X axis, if used with an `OrthographicView`.
- `zoomY`: The new zoom level on Y axis, if used with an `OrthographicView`.

## Styles

Learn more about how to replace icons in the [styling guide](https://deck.gl/9.4/docs/api-reference/widgets/styling.md#replacing-icons).

| Name              | Type                     | Default                                     |
| ----------------- | ------------------------ | ------------------------------------------- |
| `--icon-zoom-in`  | [SVG Data Url][data_url] | [Material Symbol Add][icon_zoom_in_url]     |
| `--icon-zoom-out` | [SVG Data Url][data_url] | [Material Symbol Remove][icon_zoom_out_url] |

[data_url]: https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url
[icon_zoom_in_url]: https://fonts.google.com/icons?selected=Material+Symbols+Rounded:add:FILL@0;wght@600;GRAD@0;opsz@40
[icon_zoom_out_url]: https://fonts.google.com/icons?selected=Material+Symbols+Rounded:remove:FILL@0;wght@600;GRAD@0;opsz@40

## Source

[modules/widgets/src/zoom-widget.tsx](https://github.com/visgl/deck.gl/tree/9.4-release/modules/widgets/src/zoom-widget.tsx)
