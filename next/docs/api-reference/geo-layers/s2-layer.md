# S2Layer

<!-- -->

Edit on Codepen

The `S2Layer` renders filled and/or stroked polygons based on the [S2](http://s2geometry.io/) geospatial indexing system.

`S2Layer` is a [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md).

<!-- -->

* Classic accessors
* Arrow inputs

- JavaScript
- TypeScript
- React

```
import {Deck} from '@deck.gl/core';

import {S2Layer} from '@deck.gl/geo-layers';



const layer = new S2Layer({

  id: 'S2Layer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.s2cells.json',

  

  extruded: true,

  getS2Token: d => d.token,

  getFillColor: d => [d.value * 255, (1 - d.value) * 255, (1 - d.value) * 128],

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

  getTooltip: ({object}) => object && `${object.token} value: ${object.value}`,

  layers: [layer]

});
```

```
import {Deck, PickingInfo} from '@deck.gl/core';

import {S2Layer} from '@deck.gl/geo-layers';



type DataType = {

  token: string;

  value: number;

};



const layer = new S2Layer<DataType>({

  id: 'S2Layer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.s2cells.json',

  

  extruded: true,

  getS2Token: (d: DataType) => d.token,

  getFillColor: (d: DataType) => [d.value * 255, (1 - d.value) * 255, (1 - d.value) * 128],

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

  getTooltip: ({object}: PickingInfo<DataType>) => object && `${object.token} value: ${object.value}`,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {S2Layer} from '@deck.gl/react/geo-layers';

import type {PickingInfo} from '@deck.gl/core';



type DataType = {

  token: string;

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

        object && `${object.token} value: ${object.value}`

      }

    >

      <S2Layer<DataType>

        id="S2Layer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/sf.s2cells.json"

        extruded

        getS2Token={(d: DataType) => d.token}

        getFillColor={(d: DataType) => [d.value * 255, (1 - d.value) * 255, (1 - d.value) * 128]}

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

import {S2Layer} from '@deck.gl/geo-layers';



const cells = vectorFromArray(['89c25'], new Utf8());



const layer = new S2Layer({

  getS2Token: cells,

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
import {S2Layer} from '@deck.gl/geo-layers';

import type {S2LayerProps} from '@deck.gl/geo-layers';



new S2Layer<DataT>(...props: S2LayerProps<DataT>[]);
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
new deck.S2Layer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md), [CompositeLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md), and [PolygonLayer](https://deck.gl/next/docs/api-reference/layers/polygon-layer.md) properties, plus the following:

### Data Accessors[​](#data-accessors "Direct link to Data Accessors")

#### `getS2Token` (Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#gets2token "Direct link to gets2token")

Called for each data object to retrieve the identifier of the S2 cell. May return one of the following:

* A string that is the cell's hex token
* A string that is the Hilbert quad key (containing `/`)
* A [Long](https://www.npmjs.com/package/long) object that is the cell's id

Check [S2 Cell](http://s2geometry.io/devguide/s2cell_hierarchy) for more details.

* default: `object => object.token`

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

The `S2Layer` renders the following sublayers:

* `cell` - a [PolygonLayer](https://deck.gl/next/docs/api-reference/layers/polygon-layer.md) rendering all S2 cells.

## Source[​](#source "Direct link to Source")

[modules/geo-layers/src/s2-layer](https://github.com/visgl/deck.gl/tree/master/modules/geo-layers/src/s2-layer)
