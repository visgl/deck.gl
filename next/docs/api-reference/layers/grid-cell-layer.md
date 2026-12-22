# GridCellLayer

![webgpu](https://img.shields.io/badge/webgpu-supported-blue.svg?style=flat-square)

<!-- -->

Edit on Codepen

The `GridCellLayer` can render a grid-based heatmap. It is a variation of the [ColumnLayer](https://deck.gl/next/docs/api-reference/layers/column-layer.md). It takes the constant width / height of all cells and bottom-left coordinate of each cell. This is the primitive layer rendered by [GridLayer](https://deck.gl/next/docs/api-reference/aggregation-layers/grid-layer.md) after aggregation. Unlike the GridLayer, it renders one column for each data object.

<!-- -->

* Classic accessors
* Arrow inputs

- JavaScript
- TypeScript
- React

```
import {Deck} from '@deck.gl/core';

import {GridCellLayer} from '@deck.gl/layers';



const layer = new GridCellLayer({

  id: 'GridCellLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/hexagons.json',



  cellSize: 200,

  extruded: true,

  elevationScale: 5000,

  getElevation: d => d.value,

  getFillColor: d => [48, 128, d.value * 255, 255],

  getPosition: d => d.centroid,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object && `height: ${object.value * 5000}m`,

  layers: [layer]

});
```

```
import {Deck, PickingInfo} from '@deck.gl/core';

import {GridCellLayer} from '@deck.gl/layers';

import type {PickingInfo} from '@deck.gl/core';



type DataType = {

  value: number;

  centroid: [longitude: number, latitude: number];

};



const layer = new GridCellLayer<DataType>({

  id: 'GridCellLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/hexagons.json',



  cellSize: 200,

  extruded: true,

  elevationScale: 5000,

  getElevation: (d: DataType) => d.value,

  getFillColor: (d: DataType) => [48, 128, d.value * 255, 255],

  getPosition: (d: DataType) => d.centroid,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}: PickingInfo<DataType>) => object && `height: ${object.value * 5000}m`,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {GridCellLayer} from '@deck.gl/react/layers';

import type {PickingInfo} from '@deck.gl/core';



type DataType = {

  value: number;

  centroid: [longitude: number, latitude: number];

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

      getTooltip={({object}: PickingInfo<DataType>) => object && `height: ${object.value * 5000}m`}

    >

      <GridCellLayer<DataType>

        id="GridCellLayer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/hexagons.json"

        cellSize={200}

        extruded

        elevationScale={5000}

        getElevation={(d: DataType) => d.value}

        getFillColor={(d: DataType) => [48, 128, d.value * 255, 255]}

        getPosition={(d: DataType) => d.centroid}

        pickable

      />

    </DeckGL>

  );

}
```

```
import {Field, FixedSizeList, Float32, vectorFromArray} from 'apache-arrow';

import {GridCellLayer} from '@deck.gl/layers';



const positionType = new FixedSizeList(2, new Field('value', new Float32()));

const positions = vectorFromArray([[-122.4, 37.74]], positionType);



const layer = new GridCellLayer({

  getPosition: positions,

  getElevation: vectorFromArray([100], new Float32())

});
```

See [Using with Arrow](https://deck.gl/next/docs/developer-guide/using-with-arrow.md) for column layouts and mixed inputs.

## Installation[​](#installation "Direct link to Installation")

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers
```

```
import {GridCellLayer} from '@deck.gl/layers';

import type {GridCellLayerProps} from '@deck.gl/layers';



new GridCellLayer<DataT>(...props: GridCellLayerProps<DataT>[]);
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
```

```
new deck.GridCellLayer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md) properties.

### Render Options[​](#render-options "Direct link to Render Options")

#### `cellSize` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#cellsize "Direct link to cellsize")

* Default: `1000`

Size of each grid cell in meters

#### `coverage` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#coverage "Direct link to coverage")

* Default: `1`

Cell size scale factor. The size of cell is calculated by `cellSize * coverage`.

#### `elevationScale` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#elevationscale "Direct link to elevationscale")

* Default: `1`

Elevation multiplier. The elevation of cell is calculated by `elevationScale * getElevation(d)`. `elevationScale` is a handy property to scale all cell elevations without updating the data.

#### `extruded` (boolean, optional)[​](#extruded "Direct link to extruded")

* Default: `true`

Whether to enable grid elevation. If set to false, all grid will be flat.

#### `material` (Material, optional)[​](#material "Direct link to material")

* Default: `true`

This is an object that contains material props for [lighting effect](https://deck.gl/next/docs/api-reference/core/lighting-effect.md) applied on extruded polygons. Check [the lighting guide](https://deck.gl/next/docs/developer-guide/using-effects.md#material-settings) for configurable settings.

### Data Accessors[​](#data-accessors "Direct link to Data Accessors")

#### `getPosition` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getposition "Direct link to getposition")

* Default: `x => x.position`

Method called to retrieve the bottom-left corner (`[minX, minY]`) of each cell.

An Arrow vector supplies one value per object. See [position columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#positions-and-other-vectors) for requirements.

#### `getColor` ([Accessor\<Color>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getcolor "Direct link to getcolor")

* Default: `[255, 0, 255, 255]`

The rgba color of each object, in `r, g, b, [a]`. Each component is in the 0-255 range.

* If an array is provided, it is used as the color for all objects.
* If a function is provided, it is called on each object to retrieve its color.

#### `getElevation` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getelevation "Direct link to getelevation")

* Default: `1000`

The elevation of each cell in meters.

* If a number is provided, it is used as the elevation for all objects.
* If a function is provided, it is called on each object to retrieve its elevation.

An Arrow vector supplies one value per object. See [scalar columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#scalars) for requirements.

## GPUVector inputs 🧪[​](#gpuvector-inputs-unstable "Direct link to GPUVector inputs 🧪")

> GPU buffer layouts are internal to layer implementations and can change in future releases.

GPUVector props let applications supply caller-owned GPU buffers to the rendering path. This is particularly useful when applications compute rendering attributes on the GPU.

GridCellLayer accepts the [ColumnLayer GPUVector props](https://deck.gl/next/docs/api-reference/layers/column-layer.md#gpuvector-inputs-unstable).

## Source[​](#source "Direct link to Source")

[modules/layers/src/column-layer/grid-cell-layer.ts](https://github.com/visgl/deck.gl/tree/master/modules/layers/src/column-layer/grid-cell-layer.ts)
