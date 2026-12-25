# ScaleWidget (Experimental)

deck.gl 9.2

(from v9.2)

This widget displays a dynamic cartographic scale bar that updates as the map view changes. It shows a horizontal line with end tick marks and a distance label, reflecting the current map scale based on zoom level and latitude.

## Usage

```ts
import {_ScaleWidget as ScaleWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';

const deck = new Deck({
  widgets: [new ScaleWidget({placement: 'bottom-left', label: 'Scale'})]
});
```

# Types

### `ResetViewWidgetProps`

The `ResetViewWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.2/docs/api-reference/core/widget.md#widgetprops) and:

#### `label` (string, optional)

* Default: `'Scale'`

Tooltip label for the widget.

## Source

[modules/widgets/src/scale-widget.tsx](https://github.com/visgl/deck.gl/tree/9.2-release/modules/widgets/src/scale-widget.tsx)
