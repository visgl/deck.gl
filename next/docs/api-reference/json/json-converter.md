# JSONConverter

> NOTE: This component is only intended to support **official deck.gl API props** via JSON. In particular, it is not intended to evolve an implementation of alternate JSON schemas. Support for such schemas should be developed independently, perhaps using the source code of this component as a base. See the [JSON Layers RFC](https://github.com/visgl/deck.gl/blob/master/dev-docs/RFCs/v6.1/json-layers-rfc.md) for more on this.

Converts a JSON description of a deck.gl visualization into properties that can be passed to the `Deck` component.

Requirements on the JSON description:

* Expected to contain at minimum "layers" and "initialViewState" fields.
* Each layer is an object with an `@@type` field naming its layer class, as described in the [Conversion Reference](https://deck.gl/next/docs/api-reference/json/conversion-reference.md#classes-and-using-type).

## Usage[​](#usage "Direct link to Usage")

```
import {JSONConverter} from '@deck.gl/json';

import {MapView} from '@deck.gl/core';

import {ScatterplotLayer} from '@deck.gl/layers';



import json from './us-map.json';



const configuration = {

  classes: {MapView, ScatterplotLayer}

};



const jsonConverter = new JSONConverter({configuration});



const deck = new Deck({

  canvas: 'deck-canvas',

  json

});



deck.setProps(jsonConverter.convert(json));
```

`configuration` accepts the same single plain-object shape as [`JSONConfiguration`](https://deck.gl/next/docs/api-reference/json/json-configuration.md). You can also add more entries later with `jsonConverter.mergeConfiguration({...})`.

## Properties[​](#properties "Direct link to Properties")

#### `json` (object | string)[​](#json "Direct link to json")

A JSON string or a parsed JSON structure. All properties in this object, after processing, are passed to a [Deck](https://deck.gl/next/docs/api-reference/core/deck.md) instance as props.

## Configuration[​](#configuration "Direct link to Configuration")

See more details in the [Configuration Reference](https://deck.gl/next/docs/api-reference/json/conversion-reference.md) section.
