# ClipExtension

The `ClipExtension` adds support for clipping rendered layers by rectangular bounds.

Clipping works with rendering primitives in `@deck.gl/layers` and `@deck.gl/mesh-layers`. Composite layers inherit support from their sublayers. Both clipping modes compose with `BrushingExtension`. Custom layers must expose the [extension shader hooks](https://deck.gl/next/docs/developer-guide/custom-layers/layer-extensions.md#webgpu-shader-plugins).

```
import {GeoJsonLayer} from '@deck.gl/layers';

import {ClipExtension} from '@deck.gl/extensions';



const layer = new GeoJsonLayer({

  // Natural Earth countries dataset includes Antarctica, which renders stretched further to south in MapView with viewState normalization disabled

  data: 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_admin_0_countries.geojson',

  // clip rendered layer by Mercator bounds

  extensions: [new ClipExtension()],

  clipBounds: [-180, -85.051129, 180, 85.051129],

});
```

## Installation[​](#installation "Direct link to Installation")

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/extensions
```

```
import {ClipExtension} from '@deck.gl/extensions';

new ClipExtension();
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/extensions@^10.0.0/dist.min.js"></script>
```

```
new deck.ClipExtension();
```

## Constructor[​](#constructor "Direct link to Constructor")

```
new ClipExtension();
```

## Layer Properties[​](#layer-properties "Direct link to Layer Properties")

When added to a layer via the `extensions` prop, the `ClipExtension` adds the following properties to the layer:

#### `clipBounds` (number\[4])[​](#clipbounds "Direct link to clipbounds")

Rectangular bounds to be used for clipping the rendered region.

Supported format: `[left, bottom, right, top]`

To clip a region that crosses the antimeridian, set `left` more than 180° greater than `right`. For example, use `[170, -20, -170, 20]`. deck.gl changes the order of other reversed edges. Use two layers if the region is 180° wide or wider. Outside a `CustomProjectionView`, also use two layers if `clipByInstance` is `true`.

In a [CustomProjectionView](https://deck.gl/next/docs/api-reference/core/custom-projection-view.md), specify the bounds in the source coordinates of the layer. The layer clips to the projected outline of the bounds. The projection can rotate the outline and curve its edges. The outline has a maximum of 64 vertices. On a strongly curved edge, the outlines of adjacent tiles can differ by more than half a pixel.

If the CRS wraps at the antimeridian, use two layers to clip a region that crosses it. For example, use `[170, -20, 180, 20]` for one layer and `[-180, -20, -170, 20]` for the other layer. If one layer spans the seam, deck.gl warns once and skips clipping for that layer. This applies to both wrapped bounds such as `[170, -20, -170, 20]` and continuous bounds such as `[170, -20, 190, 20]`.

#### `clipByInstance` (boolean, optional)[​](#clipbyinstance "Direct link to clipbyinstance")

`clipByInstance` controls whether an object is clipped by its anchor (e.g. icon, point) or by its geometry (e.g. path, polygon). If not specified, it is deduced from whether there is an attribute called `instancePositions`. This behavior can be overridden if:

* the anchor attribute goes by some other name
* to clip an anchored layer by geometry, like the text layer

## Source[​](#source "Direct link to Source")

[modules/extensions/src/clip](https://github.com/visgl/deck.gl/tree/master/modules/extensions/src/clip)
