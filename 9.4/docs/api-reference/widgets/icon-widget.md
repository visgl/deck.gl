# IconWidget

deck.gl 9.4

(from v9.3)

This widget renders a single icon button. Use it for simple actions that should live alongside the other built-in deck.gl widgets.

JavaScript:

```js
import {Deck} from '@deck.gl/core';
import {IconWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new IconWidget({
      icon: `./run.svg`,
      label: 'Run!',
      onClick: () => alert('Running!')
    })
  ]
});
```

TypeScript:

```ts
import {Deck} from '@deck.gl/core';
import {IconWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new IconWidget({
      icon: `./run.svg`,
      label: 'Run!',
      onClick: () => alert('Running!')
    })
  ]
});
```

React:

```tsx
import React from 'react';
import DeckGL, {IconWidget} from '@deck.gl/react';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  return (
    <DeckGL>
      <IconWidget
        icon="./run.svg"
        label="Run!"
        onClick={() => alert('Running!')}
      />
    </DeckGL>
  );
}
```

## Constructor

```ts
import {IconWidget, type IconWidgetProps} from '@deck.gl/widgets';
new IconWidget({} satisfies IconWidgetProps);
```

## Types

### `IconWidgetProps`

The `IconWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.4/docs/api-reference/core/widget.md#widgetprops) and:

#### `icon` (string, required)

Data URL used as the button icon mask.

#### `label` (string, optional)

Tooltip message displayed while hovering over the widget.

#### `tooltip` (string | HTMLElement | false, optional)

* Default: value of `label`

Custom tooltip content. Overrides the default label text in the tooltip. Pass `false` to disable.

#### `color` (string, optional)

CSS color applied to the icon.

#### `onClick` (function, optional)

```ts
() => void
```

Callback invoked when the button is clicked.

## Styles

The `IconWidget` uses the shared button theme variables described in the [styling guide](https://deck.gl/9.4/docs/api-reference/widgets/styling.md).

## Source

[modules/widgets/src/icon-widget.tsx](https://github.com/visgl/deck.gl/tree/9.4-release/modules/widgets/src/icon-widget.tsx)
