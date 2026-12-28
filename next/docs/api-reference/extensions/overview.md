# @deck.gl/extensions

deck.gl 10.0 (prerelease)

Layer extensions are bonus features that you can optionally add to the core deck.gl layers. These features are not included in the layers by default because one or more of the following reasons:

* They do not work consistently for all layers, but still valuable for some;
* While they optimize for specific use cases, there is an unnecessary performance overhead for users who don't need them;
* Once separated from the core layer code, they can be tree shaken. Applications can have smaller bundle sizes by only including the features they need.

This module contains the following extensions:

* [BrushingExtension](https://deck.gl/next/docs/api-reference/extensions/brushing-extension.md)
* [ClipExtension](https://deck.gl/next/docs/api-reference/extensions/clip-extension.md)
* [CollisionFilterExtension](https://deck.gl/next/docs/api-reference/extensions/collision-filter-extension.md)
* [DataFilterExtension](https://deck.gl/next/docs/api-reference/extensions/data-filter-extension.md)
* [FillStyleExtension](https://deck.gl/next/docs/api-reference/extensions/fill-style-extension.md)
* [Fp64Extension](https://deck.gl/next/docs/api-reference/extensions/fp64-extension.md)
* [MaskExtension](https://deck.gl/next/docs/api-reference/extensions/mask-extension.md)
* [PathStyleExtension](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md)
* [TerrainExtension](https://deck.gl/next/docs/api-reference/extensions/terrain-extension.md)

For instructions on authoring your own layer extensions, visit [developer guide](https://deck.gl/next/docs/developer-guide/custom-layers/layer-extensions.md).

## Using extensions

An extension adds features to a layer, as a subclass does. Choose the extensions of a layer and their constructor options when you [create](https://deck.gl/next/docs/developer-guide/using-layers.md#layer-id) it. Do not add, remove or change them later. To turn an extension on or off, use the props that it adds:

```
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
| - | - |
| [BrushingExtension](https://deck.gl/next/docs/api-reference/extensions/brushing-extension.md) | [`brushingEnabled: false`](https://deck.gl/next/docs/api-reference/extensions/brushing-extension.md#brushingenabled) |
| [CollisionFilterExtension](https://deck.gl/next/docs/api-reference/extensions/collision-filter-extension.md) | [`collisionEnabled: false`](https://deck.gl/next/docs/api-reference/extensions/collision-filter-extension.md#collisionenabled) |
| [DataFilterExtension](https://deck.gl/next/docs/api-reference/extensions/data-filter-extension.md) | [`filterEnabled: false`](https://deck.gl/next/docs/api-reference/extensions/data-filter-extension.md#filterenabled) |
| [FillStyleExtension](https://deck.gl/next/docs/api-reference/extensions/fill-style-extension.md) | [`fillPatternEnabled: false`](https://deck.gl/next/docs/api-reference/extensions/fill-style-extension.md#fillpatternenabled) |
| [MaskExtension](https://deck.gl/next/docs/api-reference/extensions/mask-extension.md) | [`maskId: ''`](https://deck.gl/next/docs/api-reference/extensions/mask-extension.md#maskid) |
| [PathStyleExtension](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md) | [`getDashArray: [0, 0]`](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md#getdasharray) and [`getOffset: 0`](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md#getoffset). See [Turning off dashes and offsets](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md#turning-off-dashes-and-offsets) |

`ClipExtension`, `Fp64Extension` and `TerrainExtension` are always on.

deck.gl calculates the [attributes](https://deck.gl/next/docs/developer-guide/custom-layers/attribute-management.md#introduction-to-vertex-attributes) of most extensions even when they are off. For example, it calls `getFilterValue` for each object when `filterEnabled` is `false`. Leave out extensions that a layer never uses.

To add or remove an extension, or to change its constructor options, give the layer a new [`id`](https://deck.gl/next/docs/api-reference/core/layer.md#id). deck.gl then creates a new layer and calculates all of its attributes again.

## Installation

### Install from NPM

```
npm install deck.gl
# or
npm install @deck.gl/core @deck.gl/layers @deck.gl/extensions
```

```
import {DataFilterExtension} from '@deck.gl/extensions';
new DataFilterExtension({});
```

### Include the Standalone Bundle

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<!-- or -->
<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/extensions@^10.0.0/dist.min.js"></script>
```

```
new deck.DataFilterExtension({});
```
