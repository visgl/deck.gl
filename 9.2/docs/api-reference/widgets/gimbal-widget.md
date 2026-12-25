# GimbalWidget

deck.gl 9.2

(from v9.2)

Visualizes the orientation of an `OrbitView` using nested circles. Clicking resets `rotationOrbit` and `rotationX` to `0`.

## Usage

```ts
import {Deck} from '@deck.gl/core';
import {GimbalWidget} from '@deck.gl/widgets';

new Deck({
  widgets: [new GimbalWidget()]
});
```

## Types

### `GimbalWidgetProps`

The `GimbalWidgetProps` accepts the generic [`WidgetProps`](https://deck.gl/9.2/docs/api-reference/core/widget.md#widgetprops) and:

#### `label` (string, optional)

* Default: `'Gimbal'`

Tooltip message displayed while hovering a mouse over the widget.

#### `strokeWidth` (number, optional)

* Default: `1.5`

Width of gimbal lines.

#### `transitionDuration` (number, optional)

* Default: `200`

View state transition duration in milliseconds.

## Styles

| Name | Default |
| ---- | ------- |
| `--icon-gimbal-outer-color` | `rgb(68, 92, 204)` |
| `--icon-gimbal-inner-color` | `rgb(240, 92, 68)` |

## Source

[modules/widgets/src/gimbal-widget.tsx](https://github.com/visgl/deck.gl/tree/9.2-release/modules/widgets/src/gimbal-widget.tsx)
