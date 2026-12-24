# ThemeWidget

deck.gl 10.0 (prerelease)

(from v9.2)

This widget changes the theme of deck.gl between light mode and dark mode. Click the widget to toggle the theme.

info

* The `ThemeWidget` is mainly intended for minimal applications and to help developers test theme changes. More advanced applications that already support theming in their non-Deck UI will likely want to control change of deck themes using the same mechanism that is used for the remainder of their UI.

- JavaScript
- TypeScript
- React
- React Controlled

```
import {ThemeWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new ThemeWidget({placement: 'top-left'})
  ]
});
```

```
import {ThemeWidget} from '@deck.gl/widgets';
import {Deck} from '@deck.gl/core';
import '@deck.gl/widgets/stylesheet.css';

new Deck({
  widgets: [
    new ThemeWidget({placement: 'top-left'})
  ]
});
```

```
import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {ThemeWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  return (
    <DeckGL>
      <ThemeWidget placement="top-left" />
    </DeckGL>
  );
}
```

```
import React, {useState} from 'react';
import {DeckGL} from '@deck.gl/react';
import {ThemeWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';

function App() {
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');

  return (
    <DeckGL>
      <ThemeWidget
        placement="top-left"
        themeMode={themeMode}
        onThemeModeChange={setThemeMode}
      />
    </DeckGL>
  );
}
```

## Constructor

```
import {ThemeWidget, type ThemeWidgetProps} from '@deck.gl/widgets';
new ThemeWidget({} satisfies ThemeWidgetProps);
```

## Types

### `ThemeWidgetProps`

The `ThemeWidget` accepts the generic [`WidgetProps`](https://deck.gl/next/docs/api-reference/core/widget.md#widgetprops) and:

#### `lightModeTheme` (object, optional)

* Default: Light Glass Theme

Styles for light mode theme.

#### `darkModeTheme` (object, optional)

* Default: Dark Glass Theme

Styles for dark mode theme.

#### `initialThemeMode` (`'auto' | 'light' | 'dark'`)

* Default: `'auto'`

Set the initial theme for uncontrolled usage. `'auto'` inspects `window.matchMedia('(prefers-color-scheme: dark)')`.

#### `themeMode` (`'light' | 'dark'`, optional)

Controlled theme mode. When provided, the widget is in controlled mode and this prop determines the current theme. Use with `onThemeModeChange` to handle user interactions.

#### `onThemeModeChange` (Function, optional)

```
(newMode: 'light' | 'dark') => void
```

* Default: `() => {}`

Callback when the user clicks the theme toggle button.

#### `lightModeLabel` (string, optional)

* Default: `'Light Mode'`

Tooltip message displayed while hovering a mouse over the widget when light mode is available.

#### `lightModeTooltip` (string | HTMLElement | false, optional)

* Default: value of `lightModeLabel`

Custom tooltip content when in light mode. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

#### `darkModeLabel` (string, optional)

* Default: `'Dark Mode'`

Tooltip message displayed while hovering a mouse over the widget when dark mode is available.

#### `darkModeTooltip` (string | HTMLElement | false, optional)

* Default: value of `darkModeLabel`

Custom tooltip content when in dark mode. Overrides the default label text in the tooltip. Pass `false` to disable. With `@deck.gl/react`, it also takes React content.

## Styles

| Name | Type | Default |
| - | - | - |
| `--icon-sun` | [SVG Data Url](https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url) | [Material Symbol Light Mode](https://fonts.google.com/icons?selected=Material+Symbols+Rounded:light_mode:FILL@0;wght@400;GRAD@0;opsz@40) |
| `--icon-moon` | [SVG Data Url](https://developer.mozilla.org/en-US/docs/Web/CSS/url#using_a_data_url) | [Material Symbol Dark Mode](https://fonts.google.com/icons?selected=Material+Symbols+Rounded:dark_mode:FILL@0;wght@400;GRAD@0;opsz@40) |

## Source

[modules/widgets/src/theme-widget.tsx](https://github.com/visgl/deck.gl/tree/master/modules/widgets/src/theme-widget.tsx)
