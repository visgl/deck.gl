# SplitterWidget (Experimental)

deck.gl 9.2

(from v9.2)

This widget renders a draggable splitter line across the deck.gl canvas to divide two views. It supports both vertical and horizontal orientations, allowing users to compare two views (e.g., two map or globe views) by dragging the splitter handle.

## Usage

```ts
import {_SplitterWidget as SplitterWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';
import {MapView} from '@deck.gl/core';

const deck = new Deck({
  views: [
    new MapView({id: 'view1', /* view settings */}),
    new MapView({id: 'view2', /* view settings */})
  ],
  layers: [
    // layers for view1 and view2
  ],
  widgets: [
    new SplitterWidget({
      viewId1: 'view1',
      viewId2: 'view2',
      orientation: 'vertical',
      initialSplit: 0.5,
      onChange: split => console.log('Split:', split),
      onDragStart: () => console.log('Drag started'),
      onDragEnd: () => console.log('Drag ended')
    })
  ]
});
```

### `SplitterWidgetProps`

The `SplitterWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.2/docs/api-reference/core/widget.md#widgetprops) and:

#### `viewId1` (string, required)

* Default: `''`

The `id` of the first (resizable) view.

#### `viewId2` (string, required)

* Default: `''`

The `id` of the second view to compare against.

#### `orientation` ('vertical' | 'horizontal', optional)

* Default: `'vertical'`

Orientation of the splitter line. Use `vertical` for side-by-side comparison or `horizontal` for top-bottom.

#### `initialSplit` (number, optional)

* Default: `0.5`

Initial split ratio (between 0 and 1) for the first view.

#### `onChange` (Function, optional)

```ts
(newSplit: number) => void
```

* Default: `() => {}`

Callback invoked during dragging with the updated split ratio.

#### `onDragStart` (Function, optional)

```ts
() => void
```

* Default: `() => {}`

Callback invoked when the user begins dragging the splitter.

#### `onDragEnd` (Function, optional)

```ts
() => void
```

* Default: `() => {}`

Callback invoked when the user releases the splitter.

## Source

[modules/widgets/src/splitter-widget.tsx](https://github.com/visgl/deck.gl/tree/9.2-release/modules/widgets/src/splitter-widget.tsx)
