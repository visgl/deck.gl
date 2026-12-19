# JSONConverter

> NOTE: This component is only intended to support **official deck.gl API props** via JSON. In particular, it is not intended to evolve an implementation of alternate JSON schemas. Support for such schemas should be developed independently, perhaps using the source code of this component as a base. See the [JSON Layers RFC](https://github.com/visgl/deck.gl/blob/master/dev-docs/RFCs/v6.1/json-layers-rfc.md) for more on this.

Converts a JSON description of a deck.gl visualization into properties that can be passed to the `Deck` component.

Requirements on the JSON description:

* Must be an object, or a string containing one. Its top-level keys, such as `layers`, `views` and `initialViewState`, become `Deck` props.
* Each layer is an object with an `@@type` field naming its layer class, as described in the [Conversion Reference](https://deck.gl/next/docs/api-reference/json/conversion-reference.md#classes-and-using-type).

## Usage[​](#usage "Direct link to Usage")

Suppose `us-map.json` describes one view and one layer:

```
{

  "initialViewState": {"longitude": -98, "latitude": 39, "zoom": 3},

  "views": [{"@@type": "MapView", "controller": true}],

  "layers": [

    {

      "@@type": "ScatterplotLayer",

      "data": [{"name": "Denver", "lng": -104.99, "lat": 39.74}],

      "getPosition": "@@=[lng, lat]",

      "getRadius": 50000,

      "getFillColor": [0, 128, 255]

    }

  ]

}
```

The app registers every class the JSON names, converts the JSON, and passes the result to `Deck`:

```
import {JSONConverter} from '@deck.gl/json';

import {Deck, MapView} from '@deck.gl/core';

import {ScatterplotLayer} from '@deck.gl/layers';



import json from './us-map.json';



const configuration = {

  classes: {MapView, ScatterplotLayer}

};



const jsonConverter = new JSONConverter({configuration});



const deck = new Deck({canvas: 'deck-canvas'});



deck.setProps(jsonConverter.convert(json));
```

`configuration` accepts the same single plain-object shape as [`JSONConfiguration`](https://deck.gl/next/docs/api-reference/json/json-configuration.md). You can also add more entries later with `jsonConverter.mergeConfiguration({...})`.

## Properties[​](#properties "Direct link to Properties")

#### `configuration` (JSONConfiguration | object)[​](#configuration "Direct link to configuration")

The classes, functions, constants and enumerations that the JSON can name. Pass a [`JSONConfiguration`](https://deck.gl/next/docs/api-reference/json/json-configuration.md) or the plain object you would give its constructor.

## Methods[​](#methods "Direct link to Methods")

#### `convert`[​](#convert "Direct link to convert")

```
const props = jsonConverter.convert(json);
```

* `json` (object | string) - a parsed JSON object, or a JSON string to parse.

Returns the converted object. Pass it to [`deck.setProps()`](https://deck.gl/next/docs/api-reference/core/deck.md): each top-level key, such as `layers` or `initialViewState`, becomes a `Deck` prop. If `json` is empty (`null`, `undefined` or `''`), returns the previous result. Throws an error if any other value does not parse to an object.

`convert` remembers its last input. Calling it again with the same object returns the previous result without converting, so pass a new object or string after you edit the JSON.

#### `mergeConfiguration`[​](#mergeconfiguration "Direct link to mergeconfiguration")

```
jsonConverter.mergeConfiguration({classes: {HexagonLayer}});
```

Adds entries to the current configuration. Catalogs such as `classes` and `functions` are merged by name. Hooks such as `postProcessConvertedJson` are replaced.

## Configuration[​](#configuration "Direct link to Configuration")

See the [JSONConfiguration](https://deck.gl/next/docs/api-reference/json/json-configuration.md) fields, and the [Conversion Reference](https://deck.gl/next/docs/api-reference/json/conversion-reference.md) for how JSON names each entry.
