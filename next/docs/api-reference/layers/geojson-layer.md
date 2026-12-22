# GeoJsonLayer

<!-- -->

Edit on Codepen

The `GeoJsonLayer` renders [GeoJSON](http://geojson.org) formatted data as polygons, lines and points (circles, icons and/or texts).

`GeoJsonLayer` is a [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md). See the [sub layers](#sub-layers) that it renders.

<!-- -->

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';

import {GeoJsonLayer} from '@deck.gl/layers';



const layer = new GeoJsonLayer({

  id: 'GeoJsonLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart.geo.json',



  stroked: false,

  filled: true,

  pointType: 'circle+text',

  pickable: true,



  getFillColor: [160, 160, 180, 200],

  getLineColor: f => {

    const hex = f.properties.color?.replace(/^#/, '');

    if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return [0, 0, 0];

    const rgb = parseInt(hex, 16);

    return [rgb >> 16, (rgb >> 8) & 255, rgb & 255];

  },

  getLineWidth: 20,

  getPointRadius: 4,

  getText: f => f.properties.name,

  getTextSize: 12

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object && object.properties.name,

  layers: [layer]

});
```

```
import {Deck} from '@deck.gl/core';

import {GeoJsonLayer} from '@deck.gl/layers';

import type {Feature, Geometry} from 'geojson';



type PropertiesType = {

  name: string;

  color: string;

};



const layer = new GeoJsonLayer<PropertiesType>({

  id: 'GeoJsonLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart.geo.json',



  stroked: false,

  filled: true,

  pointType: 'circle+text',

  pickable: true,



  getFillColor: [160, 160, 180, 200],

  getLineColor: (f: Feature<Geometry, PropertiesType>): [number, number, number] => {

    const hex = f.properties.color?.replace(/^#/, '');

    if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return [0, 0, 0];

    const rgb = parseInt(hex, 16);

    return [rgb >> 16, (rgb >> 8) & 255, rgb & 255];

  },

  getText: (f: Feature<Geometry, PropertiesType>) => f.properties.name,

  getLineWidth: 20,

  getPointRadius: 4,

  getTextSize: 12

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object?.properties.name ?? null,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {GeoJsonLayer} from '@deck.gl/react/layers';

import type {Feature, Geometry} from 'geojson';



type PropertiesType = {

  name: string;

  color: string;

};



function App() {

  return (

    <DeckGL

      initialViewState={{

        longitude: -122.4,

        latitude: 37.74,

        zoom: 11

      }}

      controller

      getTooltip={({object}) => object?.properties.name ?? null}

    >

      <GeoJsonLayer<PropertiesType>

        id="GeoJsonLayer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart.geo.json"

        stroked={false}

        filled

        pointType="circle+text"

        pickable

        getFillColor={[160, 160, 180, 200]}

        getLineColor={(f: Feature<Geometry, PropertiesType>): [number, number, number] => {

          const hex = f.properties.color?.replace(/^#/, '');

          if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return [0, 0, 0];

          const rgb = parseInt(hex, 16);

          return [rgb >> 16, (rgb >> 8) & 255, rgb & 255];

        }}

        getText={(f: Feature<Geometry, PropertiesType>) => f.properties.name}

        getLineWidth={20}

        getPointRadius={4}

        getTextSize={12}

      />

    </DeckGL>

  );

}
```

## Installation[​](#installation "Direct link to Installation")

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers
```

```
import {GeoJsonLayer} from '@deck.gl/layers';

import type {GeoJsonLayerProps} from '@deck.gl/layers';



new GeoJsonLayer<FeaturePropertiesT>(...props: GeoJsonLayerProps<FeaturePropertiesT>[]);
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
```

```
new deck.GeoJsonLayer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md) and [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md) properties.

#### `data`[​](#data "Direct link to data")

The `GeoJSONLayer` accepts any of the following formats passed to the `data` prop:

* A valid GeoJSON `FeatureCollection`, `Feature`, `Geometry` or `GeometryCollection` object.
* An array of GeoJSON `Feature` objects.
* An URL or Promise that resolves to the above formats.
* loaders.gl's [flat GeoJSON format](https://loaders.gl/docs/modules/gis/api-reference/geojson-to-binary).

#### `pointType` (string, optional)[​](#pointtype "Direct link to pointtype")

* Default: `'circle'`

How to render `Point` and `MultiPoint` features in the data. Supported types are:

* `circle`
* `icon`
* `text`

To use more than one type, join the names with `+`, for example `pointType: 'icon+text'`.

### Fill Options[​](#fill-options "Direct link to Fill Options")

The following props control the solid fill of `Polygon` and `MultiPolygon` features, and the `Point` and `MultiPoint` features if `pointType` is `'circle'`.

#### `filled` (boolean, optional)[​](#filled "Direct link to filled")

* Default: `true`

Whether to draw filled polygons (solid fill) and points (circles). Note that for each polygon, only the area between the outer polygon and any holes will be filled. This prop is effective only when the polygon is NOT extruded.

With Deck's [`normalizedColors`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors), plain-array color accessors on a top-level GeoJsonLayer use 0–1 channels. This includes constants and callback results for fills, strokes, icons, and text colors. Omitted alpha is opaque. The layer converts these colors to bytes before forwarding them to its sublayers. Built-in defaults, typed arrays, and binary attributes keep their existing encoding.

#### `getFillColor` ([Accessor\<Color>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getfillcolor "Direct link to getfillcolor")

* Default: `[0, 0, 0, 255]`

The solid color of the polygon and points (circles). Format is `[r, g, b, [a]]`. Each channel is a number between 0-255 and `a` is 255 if not supplied.

* If an array is provided, it is used as the fill color for all features.
* If a function is provided, it is called on each feature to retrieve its fill color.

### Stroke Options[​](#stroke-options "Direct link to Stroke Options")

The following props control the `LineString` and `MultiLineString` features, the outline for `Polygon` and `MultiPolygon` features, and the outline for `Point` and `MultiPoint` features if `pointType` is `'circle'`.

#### `stroked` (boolean, optional)[​](#stroked "Direct link to stroked")

* Default: `true`

Whether to draw an outline around polygons and points (circles). Note that for complex polygons, both the outer polygon as well the outlines of any holes will be drawn.

#### `getLineColor` ([Accessor\<Color>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getlinecolor "Direct link to getlinecolor")

* Default: `[0, 0, 0, 255]`

The rgba color of a line is in the format of `[r, g, b, [a]]`. Each channel is a number between 0-255 and `a` is 255 if not supplied.

* If an array is provided, it is used as the line color for all features.
* If a function is provided, it is called on each feature to retrieve its line color.

#### `getLineWidth` ([Accessor\<number>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getlinewidth "Direct link to getlinewidth")

* Default: `1`

The width of a line, in units specified by `lineWidthUnits` (default meters).

* If a number is provided, it is used as the line width for all features.
* If a function is provided, it is called on each feature to retrieve its line width.

#### `lineWidthUnits` (string, optional)[​](#linewidthunits "Direct link to linewidthunits")

* Default: `'meters'`

The units of the line width, one of `'meters'`, `'common'`, and `'pixels'`. See [unit system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md#supported-units).

#### `lineWidthScale` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#linewidthscale "Direct link to linewidthscale")

* Default: `1`

A multiplier that is applied to all line widths.

#### `lineWidthMinPixels` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#linewidthminpixels "Direct link to linewidthminpixels")

* Default: `0`

The minimum line width in pixels. This prop can be used to prevent the line from getting too thin when zoomed out.

#### `lineWidthMaxPixels` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#linewidthmaxpixels "Direct link to linewidthmaxpixels")

* Default: Number.MAX_SAFE_INTEGER

The maximum line width in pixels. This prop can be used to prevent the line from getting too thick when zoomed in.

#### `lineCapRounded` (boolean, optional)[​](#linecaprounded "Direct link to linecaprounded")

* Default: `false`

Type of line caps. If `true`, draw round caps. Otherwise draw square caps.

#### `lineJointRounded` (boolean, optional)[​](#linejointrounded "Direct link to linejointrounded")

* Default: `false`

Type of line joint. If `true`, draw round joints. Otherwise draw miter joints.

#### `lineMiterLimit` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#linemiterlimit "Direct link to linemiterlimit")

* Default: `4`

The maximum extent of a joint in ratio to the stroke width. Only works if `lineJointRounded` is `false`.

#### `lineAntialiasing` (boolean, optional)[​](#lineantialiasing "Direct link to lineantialiasing")

* Default: `false`

If `true`, lines are rendered with smoothed edges. If `false`, they are rendered with rough edges. Antialiasing can cause artifacts where a line overlaps itself. Forwarded to the underlying [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md#antialiasing).

#### `lineBillboard` (boolean, optional)[​](#linebillboard "Direct link to linebillboard")

* Default: `false`

If `true`, extrude the line in screen space (width always faces the camera). If `false`, the width always faces up.

### 3D Options[​](#3d-options "Direct link to 3D Options")

The following props control the extrusion of `Polygon` and `MultiPolygon` features.

#### `extruded` (boolean, optional)[​](#extruded "Direct link to extruded")

Extrude Polygon and MultiPolygon features along the z-axis if set to true. The height of the drawn features is obtained using the `getElevation` accessor.

* Default: `false`

#### `wireframe` (boolean, optional)[​](#wireframe "Direct link to wireframe")

* Default: `false`

Whether to generate a line wireframe of the hexagon. The outline will have "horizontal" lines closing the top and bottom polygons and a vertical line (a "strut") for each vertex on the polygon.

Remarks:

* These lines are rendered with `GL.LINE` and will thus always be 1 pixel wide.
* Wireframe and solid extrusions are exclusive, you'll need to create two layers with the same data if you want a combined rendering effect.
* This is only effective if the `extruded` prop is set to true.

#### `getElevation` ([Accessor\<number>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getelevation "Direct link to getelevation")

* Default: `1000`

The elevation of a polygon feature (when `extruded` is true).

If a cartographic projection mode is used, height will be interpreted as meters, otherwise will be in unit coordinates.

* If a number is provided, it is used as the elevation for all polygon features.
* If a function is provided, it is called on each polygon feature to retrieve its elevation.

#### `elevationScale` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#elevationscale "Direct link to elevationscale")

* Default: `1`

Elevation multiplier. The final elevation is calculated by `elevationScale * getElevation(d)`. `elevationScale` is a handy property to scale all polygon elevation without updating the data.

#### `material` (Material, optional)[​](#material "Direct link to material")

* Default: `true`

This is an object that contains material props for [lighting effect](https://deck.gl/next/docs/api-reference/core/lighting-effect.md) applied on extruded polygons. Check [the lighting guide](https://deck.gl/next/docs/developer-guide/using-effects.md#material-settings) for configurable settings.

#### `_full3d` (boolean, optional)[​](#_full3d "Direct link to _full3d")

* Default: `false`

> Note: This prop is experimental

When true, polygon tesselation will be performed on the plane with the largest area, instead of the xy plane.

Remarks:

* Only use this if you experience issues rendering features that only change on the z axis.
* This prop is only effective with `XYZ` data.

### pointType<!-- -->:circle<!-- --> Options[​](#pointtype-options "Direct link to pointtype-options")

The following props are forwarded to a `ScatterplotLayer` if `pointType` is `'circle'`.

| Prop name              | Default value             | ScatterplotLayer equivalent                                                                                 |
| ---------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `getPointRadius`       | `1`                       | [getRadius](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#getradius)             |
| `pointRadiusUnits`     | `'meters'`                | [radiusUnits](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#radiusunits)         |
| `pointRadiusScale`     | `1`                       | [radiusScale](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#radiusscale)         |
| `pointRadiusMinPixels` | `0`                       | [radiusMinPixels](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#radiusminpixels) |
| `pointRadiusMaxPixels` | `Number.MAX_SAFE_INTEGER` | [radiusMaxPixels](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#radiusmaxpixels) |
| `pointAntialiasing`    | `true`                    | [antialiasing](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#antialiasing)       |
| `pointBillboard`       | `false`                   | [billboard](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md#billboard)             |

### pointType<!-- -->:icon<!-- --> Options[​](#pointtype-options-1 "Direct link to pointtype-options-1")

The following props are forwarded to an `IconLayer` if `pointType` is `'icon'`.

| Prop name            | Default value             | IconLayer equivalent                                                                               |
| -------------------- | ------------------------- | -------------------------------------------------------------------------------------------------- |
| `iconAtlas`          | `null`                    | [iconAtlas](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#iconatlas)           |
| `iconMapping`        | `{}`                      | [iconMapping](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#iconmapping)       |
| `getIcon`            | `f => f.properties.icon`  | [getIcon](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#geticon)               |
| `getIconSize`        | `1`                       | [getSize](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#getsize)               |
| `getIconColor`       | `[0, 0, 0, 255]`          | [getColor](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#getcolor)             |
| `getIconAngle`       | `0`                       | [getAngle](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#getangle)             |
| `getIconPixelOffset` | `[0, 0]`                  | [getPixelOffset](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#getpixeloffset) |
| `iconSizeUnits`      | `'pixels'`                | [sizeUnits](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#sizeunits)           |
| `iconSizeScale`      | `1`                       | [sizeScale](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#sizescale)           |
| `iconSizeMinPixels`  | `0`                       | [sizeMinPixels](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#sizeminpixels)   |
| `iconSizeMaxPixels`  | `Number.MAX_SAFE_INTEGER` | [sizeMaxPixels](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#sizemaxpixels)   |
| `iconBillboard`      | `true`                    | [billboard](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#billboard)           |
| `iconAlphaCutoff`    | `0.05`                    | [alphaCutoff](https://deck.gl/next/docs/api-reference/layers/icon-layer.md#alphacutoff)       |

### pointType<!-- -->:text<!-- --> Options[​](#pointtype-options-2 "Direct link to pointtype-options-2")

The following props are forwarded to a `TextLayer` if `pointType` is `'text'`.

| Prop name                  | Default value             | TextLayer equivalent                                                                                           |
| -------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `getText`                  | `f => f.properties.text`  | [getText](https://deck.gl/next/docs/api-reference/layers/text-layer.md#gettext)                           |
| `getTextColor`             | `[0, 0, 0, 255]`          | [getColor](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getcolor)                         |
| `getTextAngle`             | `0`                       | [getAngle](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getangle)                         |
| `getTextSize`              | `32`                      | [getSize](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getsize)                           |
| `getTextAnchor`            | `'middle'`                | [getTextAnchor](https://deck.gl/next/docs/api-reference/layers/text-layer.md#gettextanchor)               |
| `getTextAlignmentBaseline` | `'center'`                | [getAlignmentBaseline](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getalignmentbaseline) |
| `getTextPixelOffset`       | `[0, 0]`                  | [getPixelOffset](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getpixeloffset)             |
| `getTextBackgroundColor`   | `[255, 255, 255, 255]`    | [getBackgroundColor](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getbackgroundcolor)     |
| `getTextBorderColor`       | `[0, 0, 0, 255]`          | [getBorderColor](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getbordercolor)             |
| `getTextBorderWidth`       | `0`                       | [getBorderWidth](https://deck.gl/next/docs/api-reference/layers/text-layer.md#getborderwidth)             |
| `textSizeUnits`            | `'pixels'`                | [sizeUnits](https://deck.gl/next/docs/api-reference/layers/text-layer.md#sizeunits)                       |
| `textSizeScale`            | `1`                       | [sizeScale](https://deck.gl/next/docs/api-reference/layers/text-layer.md#sizescale)                       |
| `textSizeMinPixels`        | `0`                       | [sizeMinPixels](https://deck.gl/next/docs/api-reference/layers/text-layer.md#sizeminpixels)               |
| `textSizeMaxPixels`        | `Number.MAX_SAFE_INTEGER` | [sizeMaxPixels](https://deck.gl/next/docs/api-reference/layers/text-layer.md#sizemaxpixels)               |
| `textCharacterSet`         | ASCII chars 32-128        | [characterSet](https://deck.gl/next/docs/api-reference/layers/text-layer.md#characterset)                 |
| `textFontFamily`           | `'Monaco, monospace'`     | [fontFamily](https://deck.gl/next/docs/api-reference/layers/text-layer.md#fontfamily)                     |
| `textFontWeight`           | `'normal'`                | [fontWeight](https://deck.gl/next/docs/api-reference/layers/text-layer.md#fontweight)                     |
| `textLineHeight`           | `1`                       | [lineHeight](https://deck.gl/next/docs/api-reference/layers/text-layer.md#lineheight)                     |
| `textMaxWidth`             | `-1`                      | [maxWidth](https://deck.gl/next/docs/api-reference/layers/text-layer.md#maxwidth)                         |
| `textWordBreak`            | `'break-word'`            | [wordBreak](https://deck.gl/next/docs/api-reference/layers/text-layer.md#wordbreak)                       |
| `textBackground`           | `false`                   | [background](https://deck.gl/next/docs/api-reference/layers/text-layer.md#background)                     |
| `textBackgroundPadding`    | `[0, 0]`                  | [backgroundPadding](https://deck.gl/next/docs/api-reference/layers/text-layer.md#backgroundpadding)       |
| `textOutlineColor`         | `[0, 0, 0, 255]`          | [outlineColor](https://deck.gl/next/docs/api-reference/layers/text-layer.md#outlinecolor)                 |
| `textOutlineWidth`         | `0`                       | [outlineWidth](https://deck.gl/next/docs/api-reference/layers/text-layer.md#outlinewidth)                 |
| `textBillboard`            | `true`                    | [billboard](https://deck.gl/next/docs/api-reference/layers/text-layer.md#billboard)                       |
| `textFontSettings`         | `{}`                      | [fontSettings](https://deck.gl/next/docs/api-reference/layers/text-layer.md#fontsettings)                 |

## Sub Layers[​](#sub-layers "Direct link to Sub Layers")

The GeoJsonLayer renders the following sublayers:

* `polygons-fill` - a [SolidPolygonLayer](https://deck.gl/next/docs/api-reference/layers/solid-polygon-layer.md) rendering all the `Polygon` and `MultiPolygon` features.
* `polygons-stroke` - a [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md) rendering the outline of all the `Polygon` and `MultiPolygon` features. Only rendered if `stroked: true` and `extruded: false`.
* `linestrings` - a [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md) rendering all the `LineString` and `MultiLineString` features.
* `points-circle` - a [ScatterplotLayer](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md) rendering all the `Point` and `MultiPoint` features if `pointType` is `'circle'`.
* `points-icon` - an [IconLayer](https://deck.gl/next/docs/api-reference/layers/icon-layer.md) rendering all the `Point` and `MultiPoint` features if `pointType` is `'icon'`.
* `points-text` - a [TextLayer](https://deck.gl/next/docs/api-reference/layers/text-layer.md) rendering all the `Point` and `MultiPoint` features if `pointType` is `'text'`.

## Using binary data[​](#using-binary-data "Direct link to Using binary data")

This section is about the special requirements when [supplying attributes directly](https://deck.gl/next/docs/developer-guide/performance.md#supply-attributes-directly) to a `GeoJsonLayer`.

The most common way to supply binary data is to use the [flat GeoJSON format](https://loaders.gl/docs/modules/gis/api-reference/geojson-to-binary), this is done by default when using the [MVTLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-layer.md).

### Binary format details[​](#binary-format-details "Direct link to Binary format details")

In general this format is not intended to be human readable, and rather than being edited by hand should be generated with [geojsonToBinary](https://loaders.gl/docs/modules/gis/api-reference/geojson-to-binary). The purpose of this section is to help explain how this format works.

At the top level the data is grouped by geometry type, into points, lines and polygons:

```
import type {BinaryFeatureCollection} from '@loaders.gl/core/schema';



const data: BinaryFeatureCollection = {

  shape: 'binary-feature-collection',

  // points,

  // lines,

  // polygons

};
```

When the `GeoJsonLayer` detects this data structure it assumes it is dealing with binary data, rather than standard GeoJSON. Within each geometry type the data is laid out in a format that corresponds to the buffers that will be sent to the GPU.

#### Point geometries[​](#point-geometries "Direct link to Point geometries")

For GeoJSON features of type `Point` or `MultiPoint`, the positions are encoded as a flat interleaved array with associated properties grouped by point:

```
import type {BinaryPointFeature} from '@loaders.gl/core/schema';



data.points = {

  type: 'Point',

  positions: {value: new Float32Array([x0, y0, x1, y1, x2, y2, /* ... */]), size: 2}, // Use size=2 for xy and size=3 for xyz

  // featureIds

  // globalFeatureIds

  // numericProps

  // properties

} as BinaryPointFeature
```

#### LineString geometries[​](#linestring-geometries "Direct link to LineString geometries")

GeoJSON features of type `LineString` and `MultiLineString` are represented in a similar manner, with the addition of a `pathIndices` array, which contains a series of offsets into the `positions` array, specifying the vertex index where each line begins.

```
import type {BinaryLineFeature} from '@loaders.gl/core/schema';



data.lines = {

  type: 'LineString',

  positions: {value: new Float32Array([x0, y0, x1, y1, x2, y2, /* ... */]), size: 2}, // Use size=2 for xy and size=3 for xyz

  pathIndices: {value: new Uint16Array([0, 5, 7, /* ... */]), size: 1}, // First line contains vertex 0-4, second line contains vertex 5-6, ...

  // featureIds

  // globalFeatureIds

  // numericProps

  // properties

} as BinaryLineFeature
```

#### Polygon geometries[​](#polygon-geometries "Direct link to Polygon geometries")

Polygons are an extension of the idea introduced with lines, but instead of `pathIndices` the `polygonIndicies` array specifies the vertex index where each polygon starts. Because polygons can have holes, the offsets for the outer and inner rings are stored separately in the `primitivePolygonIndices` array.

```
import type {BinaryPolygonFeature} from '@loaders.gl/core/schema';



data.polygons = {

  positions: {value: new Float32Array([x0, y0, x1, y1, x2, y2, /* ... */]), size: 2}, // Use size=2 for xy and size=3 for xyz

  polygonIndices: {value: new Uint16Array([0, 100, /* ... */]), size: 1}, // First polygon contains vertex 0-99

  primitivePolygonIndices: {value: new Uint16Array([0, 60, 80, 100, /* ... */]), size: 1}, // First polygon has 2 holes, made of vertex 60-79 and vertex 80-99

  // featureIds

  // globalFeatureIds

  // numericProps

  // properties

} as BinaryPolygonFeature
```

#### Properties and numeric properties[​](#properties-and-numeric-properties "Direct link to Properties and numeric properties")

The `properties` field of each feature is stored in the `properties` array, for example:

```
data.points = {

  type: 'Point',

  // positions

  // featureIds

  // globalFeatureIds

  // numericProps

  properties: [{name: 'A'}, {name: 'B'}, /* ... */]

} as BinaryPointFeature
```

For performance, numeric properties are stored separately in typed arrays:

```
data.points = {

  type: 'Point',

  // positions

  // featureIds

  // globalFeatureIds

  numericProps: {

    population: {value: new Float32Array([value0, value1, /* ... */]), size: 1}

  },

  // properties

 } as BinaryPointFeature
```

Both `properties` and `numericProps` are specified per-vertex.

#### Feature IDs and global feature IDs[​](#feature-ids-and-global-feature-ids "Direct link to Feature IDs and global feature IDs")

Both `featureIds` and `globalFeatureIds` are specified per-vertex.

Feature ID is used to map each vertex to the corresponding element in the `properties` array. It increments within the current feature type.

Global feature ID refers to the feature index in the original `FeatureCollection`, and is unique across all types.

For example, consider a GeoJSON `FeatureCollection` contains the following features:

| Global feature ID | Feature ID | Feature type | Vertex count |
| ----------------- | ---------- | ------------ | ------------ |
| 0                 | 0          | Point        | 1            |
| 1                 | 0          | LineString   | 10           |
| 2                 | 0          | Polygon      | 5            |
| 3                 | 1          | MultiPoint   | 3            |
| 4                 | 2          | Point        | 1            |
| 5                 | 1          | Polygon      | 5            |

```
data.points = {

  type: 'Point',

  // positions

  featureIds: {value: new Uint16Array([0, 1, 1, 1, 2]), size: 1}, // this vertex belongs to the Nth point-type feature

  globalFeatureIds: {value: new Uint16Array([0, 3, 3, 3, 4]), size: 1}, // this vertex belongs to the Nth feature

  // numericProps

  // properties

 } as BinaryPointFeature
```

#### Example comparison[​](#example-comparison "Direct link to Example comparison")

```
import type {FeatureCollection} from 'geojson';

import type {BinaryPointFeature} from '@loaders.gl/core/schema';



const geojson: FeatureCollection = {

  type: 'FeatureCollection',

  features: [

    {

      id: 123,

      type: 'Feature',

      properties: {name: 'London', population: 10000000},

      geometry: {coordinates: [1.23, 4.56], type: 'Point'}

    }

  ]

};



const binary: BinaryPointFeature = {

  shape: 'binary-feature-collection',

  points: {

    positions: {value: new Float32Array([1,23, 4.56]), size: 2},

    properties: [{name: 'London'}],

    numericProps: {

      population: {value: new Float32Array([10000000]), size: 1}

    },

    featureIds: {value: new Uint16Array([0]), size: 1},

    globalFeatureIds: {value: new Uint16Array([0]), size: 1},

    fields: [{id: 123}]

  }

};
```

### Overriding attibutes[​](#overriding-attibutes "Direct link to Overriding attibutes")

In order to pass [pass attributes directly](https://deck.gl/next/docs/developer-guide/performance.md#supply-attributes-directly) directly to the sublayers, an optional `attributes` member can be added to the `points`, `lines` or `polygons`. For example to pass the `getWidth` attribute to the `PathLayer`:

```
{

  lines: {

    // ...

    attributes: {

      getWidth: {value: new Float32Array([1, 2, 3, /* ... */]), size: 1}

    }

  }

}
```

## Remarks[​](#remarks "Direct link to Remarks")

* Geometry transition can be enabled with `props.transitions: {geometry: <transition_settings>}`.
* Input data must adhere to the [GeoJSON specification](https://tools.ietf.org/html/rfc7946). Most GIS software support exporting to GeoJSON format. You may validate your data with free tools such as [this](https://geojson.io/).
* The GeoJsonLayer renders 3D geometries if each feature's `coordinates` contain 3D points.

## Source[​](#source "Direct link to Source")

[modules/layers/src/geojson-layer](https://github.com/visgl/deck.gl/tree/master/modules/layers/src/geojson-layer)
