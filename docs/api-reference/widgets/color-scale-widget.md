# _LegendWidget 🧪

import {ColorScaleWidgetDemo} from '@site/src/doc-demos/widgets';

<ColorScaleWidgetDemo />

Displays experimental legends for supplied scales and SQL color accessors on visible layers. The widget discovers
scales from drawable layers and their composite parents in the widget's view. It
updates after accessor evaluation completes. The legend appears when a scale resolves. It shows category swatches, numeric intervals,
or a continuous ramp with labels beside the scales. Hover over a ramp or quantile bin to see its value or range, color, and scale type.

```ts
import {_LegendWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

const widgets = [new _LegendWidget()];
```

Pass `widgets` to Deck or DeckGL alongside layers using SQL color scales.
The legend starts expanded. Select its heading to collapse or reopen it.

## Constructor

```ts
import {_LegendWidget, type LegendWidgetProps} from '@deck.gl/widgets';

new _LegendWidget({categoricalLayout: 'wrap'} satisfies LegendWidgetProps);
```

## Types

### `ColorScaleWidgetProps` {#colorscalewidgetprops}

The widget accepts the generic [`WidgetProps`](../core/widget.md#widgetprops) and these options.

#### `label` (string, optional) {#label}

* Default: `'Legend'`

Heading displayed above the scales.

#### `placement` (WidgetPlacement, optional) {#placement}

* Default: `'bottom-right'`

Position of the legend within its view.

#### `viewId` (string | null, optional) {#viewid}

* Default: `null`

Limits the legend to the specified view. Use `null` to include scales from all views.

#### `scales` (`Readonly<Record<string, ResolvedScale>>`, optional) {#scales}

Resolved color scales keyed by display label. Supply this prop to display scales
from a query or another source. For example, `queryArrowSQLWithMetadata` returns
resolved scales in its per-column metadata. An empty record hides the legend.
Omit the prop to discover scales from visible layers.

#### `precision` (number, optional) {#precision}

* Default: `2`

Starting number of significant digits for numeric labels and hover values, from 1 to 21.
The legend uses more digits when needed to distinguish nearby breaks.

#### `categoricalLayout` ('vertical' | 'wrap', optional) {#categoricallayout}

* Default: `'vertical'`

Use `'vertical'` to show one swatch per row. Use `'wrap'` to place swatches
side by side and start a new row when they run out of space.

## Source

[modules/widgets/src/color-scale-widget.tsx](https://github.com/visgl/deck.gl/tree/10.0-release/modules/widgets/src/color-scale-widget.tsx)
