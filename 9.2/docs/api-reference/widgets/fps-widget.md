# FpsWidget (Experimental)

deck.gl 9.2

(from v9.2)

Displays the measured frames per second (FPS) as reported by the attached `Deck` instance.

## Usage

```ts
import {Deck} from '@deck.gl/core';
import {_FpsWidget as FpsWidget} from '@deck.gl/widgets';

new Deck({
  widgets: [new FpsWidget({placement: 'top-right'})]
});
```

## Types

### `FpsWidgetProps`

The `FpsWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.2/docs/api-reference/core/widget.md#widgetprops).

## Source

[modules/widgets/src/fps-widget.tsx](https://github.com/visgl/deck.gl/tree/9.2-release/modules/widgets/src/fps-widget.tsx)
