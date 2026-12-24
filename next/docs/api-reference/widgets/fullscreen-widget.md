# FullscreenWidget

deck.gl 10.0 (prerelease)

(from v9.0)

This widget enlarges deck.gl to fill the full screen. Click the widget to enter or exit full screen. When native fullscreen is unavailable or the browser rejects the request, such as on iPhone, the widget expands the existing container to fill the visible viewport. Browser controls remain visible. Use the same button to return to the original layout.

Place the widget inside the fullscreen container so the exit button stays visible. On browsers without popover support, use a container outside transformed or clipping ancestors.

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';
import {FullscreenWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new FullscreenWidget({placement: 'top-left'})
  ]
});
```

```
import {Deck} from '@deck.gl/core';
import {FullscreenWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new FullscreenWidget({placement: 'top-left'})
  ]
});
```

```
import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {FullscreenWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  return (
    <DeckGL>
      <FullscreenWidget placement="top-left" />
    </DeckGL>
  );
}
```

## Constructor

```
import {FullscreenWidget, type FullscreenWidgetProps} from '@deck.gl/widgets';
new FullscreenWidget({} satisfies FullscreenWidgetProps);
```

## Types

### `FullscreenWidgetProps`

The `FullscreenWidget` accepts the generic [`WidgetProps`](https://deck.gl/next/docs/api-reference/core/widget.md#widgetprops) and:

#### `container` (HTMLElement, optional)

* Default: `undefined`

A [compatible DOM element](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullScreen#Compatible_elements) which should be made full screen. By default, the element that holds the deck.gl canvas is made full screen. With [`MapboxOverlay`](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md#using-widgets) or [`MapLibreOverlay`](https://deck.gl/next/docs/api-reference/maplibre/overview.md#using-widgets), a widget with `viewId: 'mapbox'` or `viewId: 'maplibre'` makes the map container full screen. More generally, a widget mounted outside that element, as with [`_container`](https://deck.gl/next/docs/api-reference/core/widget.md#_container), makes the closest element that holds both the canvas and the widget full screen.

#### `enterLabel` (string, optional)

* Default: `'Enter Fullscreen'`

Tooltip message displayed while hovering a mouse over the widget when out of fullscreen.

#### `enterTooltip` (string | HTMLElement | false, optional)

* Default: value of `enterLabel`

Custom tooltip content for the enter fullscreen button. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

#### `exitLabel` (string, optional)

* Default: `'Exit Fullscreen'`

Tooltip message displayed while hovering a mouse over the widget when fullscreen.

#### `exitTooltip` (string | HTMLElement | false, optional)

* Default: value of `exitLabel`

Custom tooltip content for the exit fullscreen button. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

#### `onFullscreenChange` (Function, optional)

```
(fullscreen: boolean) => void
```

* Default: `() => {}`

Callback when fullscreen state changes (via user click or browser fullscreen events).

## Styles

Learn more about how to replace icons in the [styling guide](https://deck.gl/next/docs/api-reference/widgets/styling.md#replacing-icons).

| Name | Type | Default |
| - | - | - |
| `--icon-fullscreen-enter` | [SVG Data Url](https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url) | [Material Symbol Fullscreen](https://fonts.google.com/icons?selected=Material+Symbols+Rounded:fullscreen:FILL@0;wght@400;GRAD@0;opsz@40) |
| `--icon-fullscreen-exit` | [SVG Data Url](https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url) | [Material Symbol Fullscreen Exit](https://fonts.google.com/icons?selected=Material+Symbols+Rounded:fullscreen_exit:FILL@0;wght@400;GRAD@0;opsz@40) |

## Source

[modules/widgets/src/fullscreen-widget.tsx](https://github.com/visgl/deck.gl/tree/master/modules/widgets/src/fullscreen-widget.tsx)
