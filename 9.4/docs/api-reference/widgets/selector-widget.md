# SelectorWidget

deck.gl 9.4

(from v9.3)

This widget renders an icon button that opens a popover menu of selectable options. Each option provides an icon and an optional label, and the button updates to reflect the current selection.

JavaScript:

```js
import {Deck} from '@deck.gl/core';
import {SelectorWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

const deck = new Deck({
  widgets: [
    new SelectorWidget({
      initialValue: 'single',
      options: [
        {
          value: 'single',
          label: 'Single view',
          icon: './single.svg'
        },
        {
          value: 'split-horizontal',
          label: 'Split views horizontal',
          icon: './split-h.svg'
        },
        {
          value: 'split-vertical',
          label: 'Split views vertical',
          icon: './split-v.svg'
        }
      ],
      onChange: value => updateViews(value)
    })
  ]
});
```

TypeScript:

```ts
import {Deck} from '@deck.gl/core';
import {SelectorWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

type ViewLayout = 'single' | 'split-horizontal' | 'split-vertical';

const deck = new Deck({
  widgets: [
    new SelectorWidget<ViewLayout>({
      initialValue: 'single',
      options: [
        {
          value: 'single',
          label: 'Single view',
          icon: './single.svg'
        },
        {
          value: 'split-horizontal',
          label: 'Split views horizontal',
          icon: './split-h.svg'
        },
        {
          value: 'split-vertical',
          label: 'Split views vertical',
          icon: './split-v.svg'
        }
      ],
      onChange: value => updateViews(value)
    })
  ]
});
```

React:

```tsx
import React from 'react';
import DeckGL, {SelectorWidget} from '@deck.gl/react';
import '@deck.gl/widgets/stylesheet.css';

type ViewLayout = 'single' | 'split-horizontal' | 'split-vertical';

function App() {
  return (
    <DeckGL>
      <SelectorWidget<ViewLayout>
        initialValue="single"
        options={[
          {
            value: 'single',
            label: 'Single view',
            icon: './single.svg'
          },
          {
            value: 'split-horizontal',
            label: 'Split views horizontal',
            icon: './split-h.svg'
          },
          {
            value: 'split-vertical',
            label: 'Split views vertical',
            icon: './split-v.svg'
          }
        ]}
        onChange={value => updateViews(value)}
      />
    </DeckGL>
  );
}
```

## Constructor

```ts
import {SelectorWidget, type SelectorWidgetProps} from '@deck.gl/widgets';
new SelectorWidget<ValueT>({} satisfies SelectorWidgetProps<ValueT>);
```

## Types

### `SelectorWidgetProps`

The `SelectorWidget` accepts the generic [`WidgetProps`](https://deck.gl/9.4/docs/api-reference/core/widget.md#widgetprops) and:

#### `options` (`SelectorWidgetOption[]`, required)

Selectable options displayed in the popover menu.

#### `initialValue` (any, optional)

* Default: value of the first option

Initial selected value. If it does not match any option, the first option is displayed.

#### `onChange` (function, optional)

```ts
(value: ValueT) => void
```

Callback invoked when a new option is selected.

### `SelectorWidgetOption`

#### `value` (any, required)

Value returned from `onChange` when this option is selected.

#### `icon` (string, required)

Data URL used as the option icon mask.

#### `label` (string, optional)

Text shown in the menu and used as the button's `aria-label` and styled [tooltip](https://deck.gl/9.4/docs/api-reference/widgets/tooltips.md) when selected.

#### `tooltip` (string | HTMLElement | false, optional)

* Default: value of `label`

Custom tooltip content. Overrides the default label text in the tooltip. Pass `false` to disable.

## Styles

The `SelectorWidget` uses the shared button and menu theme variables described in the [styling guide](https://deck.gl/9.4/docs/api-reference/widgets/styling.md).

## Source

[modules/widgets/src/selector-widget.tsx](https://github.com/visgl/deck.gl/tree/9.4-release/modules/widgets/src/selector-widget.tsx)
