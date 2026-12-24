# IconWidget

deck.gl 10.0 (prerelease)

(from v9.3)

This widget renders a single icon button. Use it for simple actions that should live alongside the other built-in deck.gl widgets.

* JavaScript
* TypeScript
* React

```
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

```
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

```
import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {IconWidget} from '@deck.gl/react/widgets';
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

```
import {IconWidget, type IconWidgetProps} from '@deck.gl/widgets';
new IconWidget({} satisfies IconWidgetProps);
```

## Types

### `IconWidgetProps`

The `IconWidget` accepts the generic [`WidgetProps`](https://deck.gl/next/docs/api-reference/core/widget.md#widgetprops) and:

#### `icon` (string, required)

Data URL used as the button icon mask.

#### `label` (string, optional)

Tooltip message displayed while hovering over the widget.

#### `tooltip` (string | HTMLElement | false, optional)

* Default: value of `label`

Custom tooltip content. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

#### `color` (string, optional)

CSS color applied to the icon.

#### `onClick` (function, optional)

```
() => void
```

Callback invoked when the button is clicked.

## Styles

The `IconWidget` uses the shared button theme variables described in the [styling guide](https://deck.gl/next/docs/api-reference/widgets/styling.md).

## Source

[modules/widgets/src/icon-widget.tsx](https://github.com/visgl/deck.gl/tree/master/modules/widgets/src/icon-widget.tsx)
