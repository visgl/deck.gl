# LoadingWidget (Experimental)

deck.gl 9.2

(from v9.2)

This widget shows a spinning indicator while any deck.gl layers are loading data.

## Usage

```ts
import {Deck} from '@deck.gl/core';
import {_LoadingWidget as LoadingWidget} from '@deck.gl/widgets';

new Deck({
  widgets: [new LoadingWidget()]
});
```

## Types

### `LoadingWidgetProps`

The `InfoWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.2/docs/api-reference/core/widget.md#widgetprops) and:

#### `label` (string, optional)

* Default: `'Loading data'`

Tooltip message displayed while hovering a mouse over the widget.

## Source

[modules/widgets/src/loading-widget.tsx](https://github.com/visgl/deck.gl/tree/9.2-release/modules/widgets/src/loading-widget.tsx)
