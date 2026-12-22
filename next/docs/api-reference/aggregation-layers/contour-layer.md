# ContourLayer

![webgpu](https://img.shields.io/badge/webgpu-supported-blue.svg?style=flat-square)

<!-- -->

Edit on Codepen

The `ContourLayer` aggregates data into iso-lines or iso-bands for a given threshold and cell size. `Isoline` represents collection of line segments that separate the area above and below a given threshold. `Isoband` represents a collection of polygons (filled) that fill the area containing values in a given threshold range. To generate an `Isoline` single threshold value is needed, to generate an `Isoband` an array with two values needed. Data is first aggregated using given cell size and resulting scalar field is used to run [Marching Squares](https://en.wikipedia.org/wiki/Marching_squares) algorithm that generates a set of vertices to form Isolines or Isobands. In below documentation `Isoline` and `Isoband` is referred as `contour`.

<!-- -->

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';

import {ContourLayer} from '@deck.gl/aggregation-layers';



const layer = new ContourLayer({

  id: 'ContourLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf-bike-parking.json',



  cellSize: 200,

  contours: [

    {threshold: 1, color: [255, 0, 0], strokeWidth: 2, zIndex: 1},

    {threshold: [3, 10], color: [55, 0, 55], zIndex: 0},

    {threshold: 5, color: [0, 255, 0], strokeWidth: 6, zIndex: 2},

    {threshold: 15, color: [0, 0, 255], strokeWidth: 4, zIndex: 3}

  ],

  getPosition: d => d.COORDINATES,

  getWeight: d => d.SPACES,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object && `threshold: ${object.contour.threshold}`,

  layers: [layer]

});
```

```
import {Deck} from '@deck.gl/core';

import {ContourLayer} from '@deck.gl/aggregation-layers';

import type {ContourLayerPickingInfo} from '@deck.gl/aggregation-layers';



type BikeRack = {

  ADDRESS: string;

  SPACES: number;

  COORDINATES: [longitude: number, latitude: number];

};



const layer = new ContourLayer<BikeRack>({

  id: 'ContourLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf-bike-parking.json',



  cellSize: 200,

  contours: [

    {threshold: 1, color: [255, 0, 0], strokeWidth: 2, zIndex: 1},

    {threshold: [3, 10], color: [55, 0, 55], zIndex: 0},

    {threshold: 5, color: [0, 255, 0], strokeWidth: 6, zIndex: 2},

    {threshold: 15, color: [0, 0, 255], strokeWidth: 4, zIndex: 3}

  ],

  getPosition: (d: BikeRack) => d.COORDINATES,

  getWeight: (d: BikeRack) => d.SPACES,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}: ContourLayerPickingInfo) => object && `threshold: ${object.contour.threshold}`,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {ContourLayer} from '@deck.gl/react/aggregation-layers';

import type {ContourLayerPickingInfo} from '@deck.gl/aggregation-layers';



type BikeRack = {

  ADDRESS: string;

  SPACES: number;

  COORDINATES: [longitude: number, latitude: number];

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

      getTooltip={({object}: ContourLayerPickingInfo) =>

        object && `threshold: ${object.contour.threshold}`

      }

    >

      <ContourLayer<BikeRack>

        id="ContourLayer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf-bike-parking.json"

        cellSize={200}

        contours={[

          {threshold: 1, color: [255, 0, 0], strokeWidth: 2, zIndex: 1},

          {threshold: [3, 10], color: [55, 0, 55], zIndex: 0},

          {threshold: 5, color: [0, 255, 0], strokeWidth: 6, zIndex: 2},

          {threshold: 15, color: [0, 0, 255], strokeWidth: 4, zIndex: 3}

        ]}

        getPosition={(d: BikeRack) => d.COORDINATES}

        getWeight={(d: BikeRack) => d.SPACES}

        pickable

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

npm install @deck.gl/core @deck.gl/layers @deck.gl/aggregation-layers
```

```
import {ContourLayer} from '@deck.gl/aggregation-layers';

import type {ContourLayerProps, ContourLayerPickingInfo} from '@deck.gl/aggregation-layers';



new ContourLayer<DataT>(...props: ContourLayerProps<DataT>[]);
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/aggregation-layers@^10.0.0/dist.min.js"></script>
```

```
new deck.ContourLayer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md) properties.

### Aggregation Options[​](#aggregation-options "Direct link to Aggregation Options")

#### `cellSize` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#cellsize "Direct link to cellsize")

* Default: `1000`

Size of each cell in meters

In geospatial views, this size represents locally approximated ground meters. The viewport's distance scale is evaluated at the center of the data bounds and applied uniformly to all bins. Projection distortion may vary across the dataset, so ground dimensions away from that anchor are approximate. Panning does not change the bin definitions.

#### `gpuAggregation` (boolean, optional)[​](#gpuaggregation "Direct link to gpuaggregation")

* Default: true

When set to `true` and the browser supports it, aggregation is performed on GPU.

In the right context, enabling GPU aggregation can significantly speed up your application. However, depending on the nature of input data and required application features, there are pros and cons in leveraging this functionality. See [CPU vs GPU aggregation](https://deck.gl/next/docs/api-reference/aggregation-layers/overview.md#cpu-vs-gpu-aggregation) for an in-depth discussion.

#### `aggregation` (string, optional)[​](#aggregation "Direct link to aggregation")

* Default: `'SUM'`

Defines the operation used to aggregate all data object weights to calculate a cell's value. Valid values are:

* `'SUM'`: The sum of weights across all points that fall into a cell.
* `'MEAN'`: The mean weight across all points that fall into a cell.
* `'MIN'`: The minimum weight across all points that fall into a cell.
* `'MAX'`: The maximum weight across all points that fall into a cell.
* `'COUNT'`: The number of points that fall into a cell.

`getWeight` and `aggregation` together determine the elevation value of each cell.

### Render Options[​](#render-options "Direct link to Render Options")

#### `contours` (object\[], optional)[​](#contours "Direct link to contours")

* Default: `[{threshold: 1}]`

Array of objects with following keys

* `threshold` (number | number\[2]) :

  * Isolines: `threshold` value must be a single number, Isolines are generated based on this threshold value.
  * Isobands: `threshold` value must be an array of two numbers. Isobands are generated using `[threshold[0], threshold[1])` as threshold range, i.e area that has values `>= threshold[0]` and `< threshold[1]` are rendered with corresponding color. NOTE: `threshold[0]` is inclusive and `threshold[1]` is not inclusive.

* `color` (Color, optional) : RGBA color array to be used to render the contour, if not specified a default value of `[255, 255, 255, 255]` is used. When a three component RGB array specified, a default value of 255 is used for Alpha.

* `strokeWidth` (number, optional) : Applicable for `Isoline`s only, width of the Isoline in pixels, if not specified a default value of `1` is used.

* `zIndex` (number, optional) : Defines z order of the contour. Contour with higher `zIndex` value is rendered above contours with lower `zIndex` values. When visualizing overlapping contours, `zIndex` along with `zOffset` (defined below) can be used to precisely layout contours. This also avoids z-fighting rendering issues. If not specified a unique value from `0` to `n` (number of contours) is assigned.

NOTE: Like any other layer prop, a shallow comparison is performed on `contours` prop to determine if it is changed. This prop should be set to an array object, that changes only when contours need to be changed.

#### `zOffset` (number, optional)[​](#zoffset "Direct link to zoffset")

* Default: `0.005`

A very small z offset that is added for each vertex of a contour (Isoline or Isoband). This is needed to control the layout of contours, especially when rendering overlapping contours. Imagine a case where an Isoline is specified which is overlapped with an Isoband. To make sure the Isoline is visible we need to render this above the Isoband.

### Data Accessors[​](#data-accessors "Direct link to Data Accessors")

#### `getPosition` ([Accessor\<Position>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional)[​](#getposition "Direct link to getposition")

* Default: `object => object.position`

Method called to retrieve the position of each object.

#### `getWeight` ([Accessor\<number>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional)[​](#getweight "Direct link to getweight")

* Default: `1`

The weight of each object.

* If a number is provided, it is used as the weight for all objects.
* If a function is provided, it is called on each object to retrieve its weight.

## Picking[​](#picking "Direct link to Picking")

The [PickingInfo.object](https://deck.gl/next/docs/developer-guide/interactivity.md#the-pickinginfo-object) field returned by hover/click events of this layer represents a path (isoline) or a polygon (isoband). The object contains the following fields:

* `contour` (object) - one of the contour configurations passed to the `contours` prop.

## Sub Layers[​](#sub-layers "Direct link to Sub Layers")

The `ContourLayer` renders the following sublayers:

* `lines` - For Isolines, rendered by [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md)
* `bands` - For Isobands, rendered by [SolidPolygonLayer](https://deck.gl/next/docs/api-reference/layers/solid-polygon-layer.md)

## Compute aggregation[​](#compute-aggregation "Direct link to Compute aggregation")

On a WebGPU device, `gpuAggregation: true` aggregates points in a compute shader for all five `aggregation` operations. Contours are still generated on the CPU, so they update a frame or more after each change. Previous contours remain visible until the new results arrive. [DataFilterExtension](https://deck.gl/next/docs/api-reference/extensions/data-filter-extension.md), [ClipExtension](https://deck.gl/next/docs/api-reference/extensions/clip-extension.md), and [BrushingExtension](https://deck.gl/next/docs/api-reference/extensions/brushing-extension.md) filter input points before aggregation. They also support [borrowed GPU columns](https://deck.gl/next/docs/api-reference/aggregation-layers/aggregator.md#gpu-column-extensions). With accessor inputs, PathStyleExtension, FillStyleExtension, and MaskExtension can style contours while binning remains on the GPU. Unknown extensions select CPU aggregation.

Set the experimental `gpuGeometry` prop to `true` to generate isolines from the bin buffer and draw them without readback. This path supports numeric thresholds, with picking disabled and no line sublayer overrides or rendering extensions. Isobands and other configurations use CPU contour geometry.

ContourLayer also accepts [GPU column inputs](https://deck.gl/next/docs/api-reference/aggregation-layers/aggregator.md#gpu-column-inputs), which need `dataBounds`.

## Source[​](#source "Direct link to Source")

[modules/aggregation-layers/src/contour-layer](https://github.com/visgl/deck.gl/tree/master/modules/aggregation-layers/src/contour-layer)
