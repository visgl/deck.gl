# FullscreenWidget

deck.gl 9.4

(from v9.0)

This widget enlarges deck.gl to fill the full screen. Click the widget to enter or exit full screen.

JavaScript:

```js
import {Deck} from '@deck.gl/core';
import {FullscreenWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new FullscreenWidget({placement: 'top-left'})
  ]
});
```

TypeScript:

```ts
import {Deck} from '@deck.gl/core';
import {FullscreenWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new FullscreenWidget({placement: 'top-left'})
  ]
});
```

React:

```tsx
import React from 'react';
import {DeckGL, FullscreenWidget} from '@deck.gl/react';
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

```ts
import {FullscreenWidget, type FullscreenWidgetProps} from '@deck.gl/widgets';
new FullscreenWidget({} satisfies FullscreenWidgetProps);
```

## Types

### `FullscreenWidgetProps`

The `FullscreenWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.4/docs/api-reference/core/widget.md#widgetprops) and:

#### `container` (HTMLElement, optional)

* Default: `undefined`

A [compatible DOM element](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullScreen#Compatible_elements) which should be made full screen. By default, the map container element will be made full screen.

#### `enterLabel` (string, optional)

* Default: `'Enter Fullscreen'`

Tooltip message displayed while hovering a mouse over the widget when out of fullscreen.

#### `enterTooltip` (string | HTMLElement | false, optional)

* Default: value of `enterLabel`

Custom tooltip content for the enter fullscreen button. Overrides the default label text in the tooltip. Pass `false` to disable.

#### `exitLabel` (string, optional)

* Default: `'Exit Fullscreen'`

Tooltip message displayed while hovering a mouse over the widget when fullscreen.

#### `exitTooltip` (string | HTMLElement | false, optional)

* Default: value of `exitLabel`

Custom tooltip content for the exit fullscreen button. Overrides the default label text in the tooltip. Pass `false` to disable.

#### `onFullscreenChange` (Function, optional)

```ts
(fullscreen: boolean) => void
```

* Default: `() => {}`

Callback when fullscreen state changes (via user click or browser fullscreen events).

## Styles

Learn more about how to replace icons in the [styling guide](https://deck.gl/9.4/docs/api-reference/widgets/styling.md#replacing-icons).

| Name                      | Type                     | Default                                                      |
| ------------------------- | ------------------------ | ------------------------------------------------------------ |
| `--icon-fullscreen-enter` | [SVG Data Url][data_url] | [Material Symbol Fullscreen][icon_fullscreen_enter_url]      |
| `--icon-fullscreen-exit`  | [SVG Data Url][data_url] | [Material Symbol Fullscreen Exit][icon_fullscreen_exit_url] |

[data_url]: https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url
[icon_fullscreen_enter_url]: https://fonts.google.com/icons?selected=Material+Symbols+Rounded:fullscreen:FILL@0;wght@400;GRAD@0;opsz@40
[icon_fullscreen_exit_url]: https://fonts.google.com/icons?selected=Material+Symbols+Rounded:fullscreen_exit:FILL@0;wght@400;GRAD@0;opsz@40

## Source

[modules/widgets/src/fullscreen-widget.tsx](https://github.com/visgl/deck.gl/tree/9.4-release/modules/widgets/src/fullscreen-widget.tsx)
