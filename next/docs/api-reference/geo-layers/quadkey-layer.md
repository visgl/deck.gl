# QuadkeyLayer

<!-- -->

Edit on Codepen

The `QuadkeyLayer` renders filled and/or stroked polygons based on the [Quadkey](https://towardsdatascience.com/geospatial-indexing-with-quadkeys-d933dff01496) geospatial indexing system.

`QuadkeyLayer` is a [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md).

<!-- -->

* Classic accessors
* Arrow inputs

- JavaScript
- TypeScript
- React

```
import {Deck} from '@deck.gl/core';

import {QuadkeyLayer} from '@deck.gl/geo-layers';



const layer = new QuadkeyLayer({

  id: 'QuadkeyLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.quadkeys.json',

  

  extruded: true,

  getQuadkey: d => d.quadkey,

  getFillColor: d => [d.value * 128, (1 - d.value) * 255, (1 - d.value) * 255, 180],

  getElevation: d => d.value,

  elevationScale: 1000,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object && `${object.quadkey} value: ${object.value}`,

  layers: [layer]

});
```

```
import {Deck, PickingInfo} from '@deck.gl/core';

import {QuadkeyLayer} from '@deck.gl/geo-layers';



type DataType = {

  quadkey: string;

  value: number;

};



const layer = new QuadkeyLayer<DataType>({

  id: 'QuadkeyLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.quadkeys.json',

  

  extruded: true,

  getQuadkey: (d: DataType) => d.quadkey,

  getFillColor: (d: DataType) => [d.value * 128, (1 - d.value) * 255, (1 - d.value) * 255, 180],

  getElevation: (d: DataType) => d.value,

  elevationScale: 1000,

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}: PickingInfo<DataType>) => object && `${object.quadkey} value: ${object.value}`,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {QuadkeyLayer} from '@deck.gl/react/geo-layers';

import type {PickingInfo} from '@deck.gl/core';



type DataType = {

  quadkey: string;

  value: number;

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

      getTooltip={({object}: PickingInfo<DataType>) =>

        object && `${object.quadkey} value: ${object.value}`

      }

    >

      <QuadkeyLayer<DataType>

        id="QuadkeyLayer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.quadkeys.json"

        extruded

        getQuadkey={(d: DataType) => d.quadkey}

        getFillColor={(d: DataType) => [

          d.value * 128,

          (1 - d.value) * 255,

          (1 - d.value) * 255,

          180

        ]}

        getElevation={(d: DataType) => d.value}

        elevationScale={1000}

        pickable

      />

    </DeckGL>

  );

}
```

```
import {Utf8, vectorFromArray} from 'apache-arrow';

import {QuadkeyLayer} from '@deck.gl/geo-layers';



const cells = vectorFromArray(['120'], new Utf8());



const layer = new QuadkeyLayer({

  getQuadkey: cells,

  getFillColor: [255, 140, 0]

});
```

See [Using with Arrow](https://deck.gl/next/docs/developer-guide/using-with-arrow.md) for column layouts and mixed inputs.

## Installation[​](#installation "Direct link to Installation")

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers @deck.gl/geo-layers
```

```
import {QuadkeyLayer} from '@deck.gl/geo-layers';

import type {QuadkeyLayerProps} from '@deck.gl/geo-layers';



new QuadkeyLayer<DataT>(...props: QuadkeyLayerProps<DataT>[]);
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/geo-layers@^10.0.0/dist.min.js"></script>
```

```
new deck.QuadkeyLayer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md), [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md), and [PolygonLayer](https://deck.gl/next/docs/api-reference/layers/polygon-layer.md) properties, plus the following:

### Data Accessors[​](#data-accessors "Direct link to Data Accessors")

#### `getQuadkey` (Accessor | arrow.Vector, optional)[​](#getquadkey "Direct link to getquadkey")

Called for each data object to retrieve the quadkey string identifier.

* default: `object => object.quadkey`

Each Arrow row supplies one identifier or a list of identifiers for one source feature. See [cell identifier columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#cell-identifiers) for supported encodings and picking behavior.

#### `getFillColor` (constant | Accessor | arrow.Vector, optional)[​](#getfillcolor "Direct link to getfillcolor")

* Default: `[0, 0, 0, 255]`

The fill color of each source feature. Accepts a constant, a row callback (Accessor), or an Arrow column in source-feature order. A value applies to all cells belonging to that feature. See [cell color columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#cell-styling) for requirements.

#### `getLineColor` (constant | Accessor | arrow.Vector, optional)[​](#getlinecolor "Direct link to getlinecolor")

* Default: `[0, 0, 0, 255]`

The outline color of each source feature. Accepts a constant, a row callback (Accessor), or an Arrow column in source-feature order. A value applies to all cells belonging to that feature. See [cell color columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#cell-styling) for requirements.

#### `getLineWidth` (constant | Accessor | arrow.Vector, optional)[​](#getlinewidth "Direct link to getlinewidth")

* Default: `1`

The outline width of each source feature. Accepts a constant, a row callback (Accessor), or an Arrow column in source-feature order. A value applies to all cells belonging to that feature. See [cell style columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#cell-styling) for requirements.

#### `getElevation` (constant | Accessor | arrow.Vector, optional)[​](#getelevation "Direct link to getelevation")

* Default: `1000`

The elevation of each source feature. Accepts a constant, a row callback (Accessor), or an Arrow column in source-feature order. A value applies to all cells belonging to that feature. See [cell style columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#cell-styling) for requirements.

## Sub Layers[​](#sub-layers "Direct link to Sub Layers")

The `QuadkeyLayer` renders the following sublayers:

* `cell` - a [PolygonLayer](https://deck.gl/next/docs/api-reference/layers/polygon-layer.md) rendering all quadkey cells.

## Source[​](#source "Direct link to Source")

[modules/geo-layers/src/quadkey-layer](https://github.com/visgl/deck.gl/tree/master/modules/geo-layers/src/quadkey-layer)
