# PathStyleExtension

import {PathStyleExtensionDemo, PathStyleDashModeDemo} from '@site/src/doc-demos/extensions';

The `PathStyleExtension` adds dashes and offsets to the [PathLayer](../layers/path-layer.md) and composite layers that render paths, such as [PolygonLayer](../layers/polygon-layer.md) and [GeoJsonLayer](../layers/geojson-layer.md). It can also dash [ScatterplotLayer](../layers/scatterplot-layer.md) outlines and [TextLayer](../layers/text-layer.md) backgrounds.

<PathStyleExtensionDemo />

## Installation

To install the dependencies from NPM:

```bash
npm install deck.gl
# or
npm install @deck.gl/core @deck.gl/layers @deck.gl/extensions
```

```js
import {PathStyleExtension} from '@deck.gl/extensions';
new PathStyleExtension({});
```

To use pre-bundled scripts:

```html
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<!-- or -->
<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/extensions@^10.0.0/dist.min.js"></script>
```

```js
new deck.PathStyleExtension({});
```

## Constructor

```js
new PathStyleExtension({dash, dashMode, offset});
```

* `dash` (boolean) - add the ability to draw dashed lines. Default `false`.
* `dashMode` (string) - where the dash pattern starts over. `'segment'` restarts it at every vertex; `'path'` runs it continuously along the whole path. Setting `dashMode` also enables `dash`. Default `'segment'`. See [Choosing a dash mode](#choosing-a-dash-mode).
* `offset` (boolean) - add the ability to offset lines from their path. Default `false`.
* `highPrecisionDash` (boolean) - **deprecated**, use `dashMode: 'path'` instead.
* `_dashSourceDistance` (boolean) - **experimental**, use cumulative source distances for dash phase and spacing. Requires `dashMode: 'path'`. Default `false`. See [`_getDashSourceDistances`](#_getdashsourcedistances).

## Layer Properties

When added to a layer via the `extensions` prop, the `PathStyleExtension` adds the following properties to the layer:

#### `getDashArray` ([Accessor&lt;number[2]&gt;](../../developer-guide/using-layers.md#accessors)) {#getdasharray}

The dash pattern to draw each path with: `[dashSize, gapSize]`, measured in [`dashUnits`](#dashunits). With the default units, `[4, 5]` on a 10 pixel wide path draws 20 pixel dashes separated by 25 pixel gaps.

* If an array is provided, it is used as the dash pattern for all paths.
* If a function is provided, it is called on each path to retrieve its dash pattern. Return `[0, 0]` to draw a solid line.
* If not specified, all paths are drawn as solid lines.

#### `_getDashSourceDistances` ([Accessor&lt;NumericArray&gt;](../../developer-guide/using-layers.md#accessors), optional) {#_getdashsourcedistances}

* Default: `null`

**Experimental.** With `_dashSourceDistance` and `dashUnits: 'meters'`, supply cumulative distances in meters along the original path and use the same distance on both sides of a cut. For binary data, align `data.attributes._getDashSourceDistances` with `data.startIndices`.

#### `dashUnits` (string, optional) {#dashunits}

* Default: `'widths'`

The units of `getDashArray`:

* `'widths'` - multiples of *half* the stroke width. Dashes grow and shrink with the line.
* `'pixels'` - screen pixels. Dashes keep their size on screen as you zoom. Approximate when the view is pitched.
* `'meters'` - meters on the ground. Use for real-world spacing such as lane markings.
* `'common'` - deck.gl [common space](../../developer-guide/coordinate-systems.md#supported-units) units.

Only applies to `PathLayer` and its composites. `ScatterplotLayer` and `TextLayer` always use `'widths'`.

#### `dashJustified` (boolean, optional) {#dashjustified}

* Default: `false`

If `true`, stretch or shrink the gaps so the pattern starts and ends on half a dash. In `'segment'` mode this fits the pattern to every segment, so each corner lands on a dash. In `'path'` mode it fits the pattern to the path's two ends. Leave it off when gap spacing must be exact.

Only applies to `PathLayer` and its composites.

#### `dashGapPickable` (boolean, optional) {#dashgappickable}

* Default: `false`

If `true`, the gaps between dashes are pickable. If `false`, only the dashes are pickable.

#### `getOffset` ([Accessor&lt;number&gt;](../../developer-guide/using-layers.md#accessors)) {#getoffset}

The distance to shift each path sideways, in multiples of the stroke width. Positive values shift to the right of the path's direction and negative values to the left. `0` centers the line on its path.

* If a number is provided, it is used as the offset for all paths.
* If a function is provided, it is called on each path to retrieve its offset.

To offset by a fixed distance, divide it by the width: a 4 pixel wide line with `getOffset: 2` sits 8 pixels to the right.

## Remarks

### Choosing a dash mode

`dashMode` decides where the pattern starts over.

<PathStyleDashModeDemo />

* `'path'` runs one pattern along the whole path, the same way MapLibre and SVG draw dashes. Adding or removing vertices does not change how it looks, so dense, simplified, or resampled data stays consistent. Use it for routes, GPS traces, and most other lines.
* `'segment'` restarts the pattern at every vertex. Use it when each segment is a shape of its own, such as building outlines whose corners should each land on a dash (with `dashJustified`). A segment shorter than one dash has no room for a gap and draws solid.

`'path'` mode measures each path on the CPU and uses one more vertex attribute.

### Turning off dashes and offsets

To turn off dashes, set `getDashArray` to `[0, 0]`. To turn off the offset, set `getOffset` to `0`.

If either prop is a function, replace it with a function that returns that value, and change its [`updateTriggers`](../core/layer.md#updatetriggers). [Why Doesn't My Layer Update with New Props?](../../developer-guide/using-layers.md#why-doesnt-my-layer-update-with-new-props) explains why functions need this.

```js
getDashArray: isDashed ? d => d.dashArray : () => [0, 0],
updateTriggers: {getDashArray: isDashed}
```

In `'path'` mode, the layer still measures each path on the CPU when dashes are off.

### Coming from MapLibre or SVG

| To get | MapLibre | SVG | deck.gl |
| --- | --- | --- | --- |
| Dashes that scale with the line | `line-dasharray: [2, 1]` | — | `getDashArray: [4, 2]` |
| Dashes with a fixed screen size | — | `stroke-dasharray="20 10"` | `getDashArray: [20, 10]`, `dashUnits: 'pixels'` |
| A pattern that runs continuously | Always | Always | `dashMode: 'path'` |
| A line shifted to one side | `line-offset: 8` (pixels) | — | `getOffset: 2` on a 4 pixel line |

Three differences cause most surprises:

* deck.gl defaults to `'segment'` mode, so dashes restart at every vertex. Set `dashMode: 'path'` to match other tools.
* `'widths'` measures dashes in *half* stroke widths. MapLibre measures in full widths, so double MapLibre values.
* `getOffset` is in stroke widths, not pixels.

### Troubleshooting

* **A dashed line draws solid, or dashes only appear when zoomed in.** In `'segment'` mode each segment restarts the pattern, and a segment shorter than one dash never reaches a gap. Dense data such as GPS traces hits this often. Use `dashMode: 'path'`.
* **The pattern changes when the data is simplified or resampled.** Same cause. Use `dashMode: 'path'`.
* **Gaps are uneven with `dashJustified`.** In `'segment'` mode each segment is fitted separately. Use `dashMode: 'path'` to fit the whole path at once.
* **Dashes grow and shrink as I zoom.** With `widthUnits: 'meters'`, the line and its `'widths'` dashes both scale with the map. Use `dashUnits: 'pixels'` to keep dashes the same size on screen.

## Limitations

* `getDashArray` takes a single dash and gap. Dash-dot patterns are not supported.
* `ScatterplotLayer` and `TextLayer` support `getDashArray` and `dashGapPickable` only.
* In `dashMode: 'path'`, dash positions are measured in the projection of the first view that draws the layer. To show the same dashed path in a `MapView` and a `GlobeView`, create one layer per view and filter each with `layerFilter`. See [GlobeView limitations](../core/globe-view.md#limitations).
* WebGL2 guarantees 16 vertex attributes and `PathLayer` already uses 13. A dash pattern, `'path'` mode, and an offset use one each, so enabling all three leaves no room for another extension that adds attributes.
* `_getDashSourceDistances` requires one distance per tessellated vertex. A count mismatch, a split, or loop padding makes deck.gl warn and use rendered distances for that row. GPU-only paths fall back to segment dashes.
* With source distances, `dashJustified` fits the pattern to the distance from the start of the original path to the end of the row. Each row can thus have a different dash length, the phase can jump at a cut, and a row after a cut can start in a gap.
* With source distances, `dashUnits` other than `'meters'` can cause phase jumps at vertices where the projection scale changes.
* The GPU stores source distances as 32-bit floats. Rounding can cause a dash phase jump at a cut, especially for long source paths with short dash periods.

## Source

[modules/extensions/src/path-style](https://github.com/visgl/deck.gl/tree/master/modules/extensions/src/path-style)

The design of `dashMode` and `dashUnits` is described in the [path dash RFC](https://github.com/visgl/deck.gl/blob/master/dev-docs/RFCs/v9.4/path-dash-rfc.md).
