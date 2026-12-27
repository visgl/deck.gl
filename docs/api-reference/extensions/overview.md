# @deck.gl/extensions

Layer extensions are bonus features that you can optionally add to the core deck.gl layers. These features are not included in the layers by default because one or more of the following reasons:

- They do not work consistently for all layers, but still valuable for some;
- While they optimize for specific use cases, there is an unnecessary performance overhead for users who don't need them;
- Once separated from the core layer code, they can be tree shaken. Applications can have smaller bundle sizes by only including the features they need.

This module contains the following extensions:

- [BrushingExtension](./brushing-extension.md)
- [ClipExtension](./clip-extension.md)
- [CollisionFilterExtension](./collision-filter-extension.md)
- [DataFilterExtension](./data-filter-extension.md)
- [FillStyleExtension](./fill-style-extension.md)
- [Fp64Extension](./fp64-extension.md)
- [MaskExtension](./mask-extension.md)
- [PathStyleExtension](./path-style-extension.md)
- [TerrainExtension](./terrain-extension.md)

For instructions on authoring your own layer extensions, visit [developer guide](../../developer-guide/custom-layers/layer-extensions.md).


## Using extensions

An extension adds features to a layer, as a subclass does. Choose the extensions of a layer and their constructor options when you create it. Do not add, remove or change them later. To turn an extension on or off, use the props that it adds:

```js
import {ScatterplotLayer} from '@deck.gl/layers';
import {DataFilterExtension} from '@deck.gl/extensions';

new ScatterplotLayer({
  id: 'stations',
  data,
  getPosition: d => d.coordinates,
  extensions: [new DataFilterExtension({filterSize: 1})],

  // props added by DataFilterExtension
  getFilterValue: d => d.exits,
  filterRange: [1000, 5000],
  filterEnabled: isFilterOn // can change at any time
});
```

| Extension | To turn it off |
| --- | --- |
| [BrushingExtension](./brushing-extension.md) | [`brushingEnabled: false`](./brushing-extension.md#brushingenabled) |
| [CollisionFilterExtension](./collision-filter-extension.md) | [`collisionEnabled: false`](./collision-filter-extension.md#collisionenabled) |
| [DataFilterExtension](./data-filter-extension.md) | [`filterEnabled: false`](./data-filter-extension.md#filterenabled) |
| [FillStyleExtension](./fill-style-extension.md) | [`fillPatternEnabled: false`](./fill-style-extension.md#fillpatternenabled) |
| [MaskExtension](./mask-extension.md) | [`maskId: ''`](./mask-extension.md#maskid) |
| [PathStyleExtension](./path-style-extension.md) | [`getDashArray: [0, 0]`](./path-style-extension.md#getdasharray) and [`getOffset: 0`](./path-style-extension.md#getoffset) |

`ClipExtension`, `Fp64Extension` and `TerrainExtension` are always on.

If `getDashArray` or `getOffset` is a function, replace it with one that returns `[0, 0]` or `0`, and change its [`updateTriggers`](../core/layer.md#updatetriggers):

```js
getDashArray: isDashed ? d => d.dashArray : () => [0, 0],
updateTriggers: {getDashArray: isDashed}
```

A layer still pays for an extension that is turned off. For example, `getFilterValue` is called for each object when `filterEnabled` is `false`. Leave out extensions that a layer never uses.

To add or remove an extension, or to change its constructor options, give the layer a new [`id`](../core/layer.md#id). deck.gl then creates a new layer and calculates all of its attributes again.


## Installation

### Install from NPM

```bash
npm install deck.gl
# or
npm install @deck.gl/core @deck.gl/layers @deck.gl/extensions
```

```js
import {DataFilterExtension} from '@deck.gl/extensions';
new DataFilterExtension({});
```

### Include the Standalone Bundle

```html
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<!-- or -->
<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/extensions@^10.0.0/dist.min.js"></script>
```

```js
new deck.DataFilterExtension({});
```
