# Conversion Reference

| Prefix                        | Description                                                                                                                     | Example usage                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `@@type`                      | Interpret a string as a JavaScript class or React component, resolving in the JSONConfiguration.                                | `"@@type": "ScatterplotLayer"`    |
| `@@function`                  | Call a function registered in the JSONConfiguration, passing the object's other keys as its argument, and use the return value. | `"@@function": "calculateRadius"` |
| `@@=`                         | Interpret the rest of the string as a function, parsing unquoted character strings as identifiers                               | `"@@=[lng, lat]"`                 |
| `@@#`                         | Interpret the rest of the string as a constant, resolving in the JSON configuration                                             | `"@@#MapController"`              |
| `@@#<enum-name>.<enum-value>` | Interpret the rest of the string as a enumeration, resolving in the JSON configuration                                          | `"@@#GL.ONE"`                     |

The @deck.gl/json framework inspects the "raw" parsed JSON data structure before supplying it to deck.gl as props. This conversion process replaces certain objects in the structure with instances of objects.

For each value in the JSON, `JSONConverter.convert()` does one of the following:

1. An object with `@@type` becomes a class instance, such as `new ScatterplotLayer({...})`. Its other keys are converted first and become the constructor props.
2. An object with `@@function` is replaced by the return value of the named function.
3. A string starting with `@@=` becomes an accessor function.
4. A string starting with `@@#` is replaced by a constant or enumeration value.
5. Everything else, such as numbers, plain strings and plain objects like `{"sql": "..."}`, is kept as is.

## Classes and using `@@type`[​](#classes-and-using-type "Direct link to classes-and-using-type")

Conversion happens by default for classes. For example, when this configuration of classes is passed to a `JSONConverter`–

```
const configuration = {

  classes: Object.assign({}, require('@deck.gl/layers'), require('@deck.gl/aggregation-layers'))

};
```

and used to resolve this JSON object–

```
{

  "layers": [

    {

      "@@type": "ScatterplotLayer",

      "data": ...,

      "getFillColor": [0, 128, 255],

      "getRadius": 1

    }

  ]

}
```

it will replace the layers descriptor with

```
{

  layers: [

    new ScatterplotLayer({

      data: [/* ... */],

      getFillColor: [0, 128, 255],

      getRadius: 1

    })

  ]

}
```

A warning will be raised if the named layer is not registered, and the object is replaced with `null`.

Whenever the `JSONConverter` component finds the `@@type` field, it looks into the "class catalog" like that in the configuration object above. These classes can be layers, views, or other objects, provided the classes have been registered.

## React components and using `@@type` (experimental)[​](#react-components-and-using-type-experimental "Direct link to react-components-and-using-type-experimental")

Conversion happens by default for react components. For example, when this configuration of classes is passed to a `JSONConverter`–

```
import React from 'react';



import TestComponent from '@/components/test';



const configuration = {

  React,

  reactComponents: {

    TestComponent

  }

};
```

and used to resolve this JSON object–

```
{

  "@@type": "TestComponent",

  // props for the component

  "color": [0, 128, 255],

  "anotherProp": 1

}
```

it will replace it with a React component.

```
{

  $$typeof: Symbol(react.element),

  key: null,

  props: {

    color: [0, 128, 255],

    anotherProp: 1

  },

  // ...

}
```

You can use it directly to render a react component.

A warning will be raised if the named react component is not registered.

## Functions and using `@@function`[​](#functions-and-using-function "Direct link to functions-and-using-function")

Any JavaScript function can be passed. For example, when this configuration of functions is passed to a `JSONConverter`–

```
function calculateRadius({base, exponent}) {

  return Math.pow(base, exponent);

}



const configuration = {

  // ...

  functions: {calculateRadius}

};
```

and used to resolve this JSON object–

```
{

  "layers": [

    {

      "@@type": "ScatterplotLayer",

      "data": ...,

      "getFillColor": [0, 128, 255],

      "getRadius": {

        "@@function": "calculateRadius",

        "base": 2,

        "exponent": 3

      }

    }

  ]

}
```

it will replace the layers descriptor with

```
{

  layers: [

    new ScatterplotLayer({

      data: [/* ... */],

      getFillColor: [0, 128, 255],

      getRadius: 8

    })

  ]

}
```

A warning will be raised if the function is not registered.

Whenever the `JSONConverter` component finds the `@@function` field, it looks into the "function catalog" like that in the configuration object above.

### Constants and using the `@@#` prefix[​](#constants-and-using-the--prefix "Direct link to constants-and-using-the--prefix")

A map of constants that should be made available to the JSON string resolver. This is also helpful to evaluate a prop that does not need to be instantiated. The `@@#` prefix on an constant triggers this lookup.

For example, when this configuration is passed to `JSONConverter`:

```
import {MapController} from '@deck.gl/core';



const configuration = {

  // ...

  constants: {

    MapController

  }

};
```

and used to resolve in this JSON object:

```
{

  "controller": "@@#MapController",

  "layers": [

    {

      "@@type": "ScatterplotLayer",

      "data": ...,

      ...

    }

  ]

}
```

will replace the constants' value with the value provided in configuration declaration:

```
{

  controller: MapController, // MapController class from '@deck.gl/core'

  layers: [

    new ScatterplotLayer({

      data: [/* ... */],

      // ...

    })

  ]

}
```

Whenever the `JSONConverter` component finds a string prefixed with `@@#`, it looks into a "constants catalog" first and then the "enumerations catalog".

### Enumerations and using the `@@#` prefix[​](#enumerations-and-using-the--prefix "Direct link to enumerations-and-using-the--prefix")

Often deck.gl visualizations require access to particular enumerations. For this reason, a configuration object can also contain a map of enumerations that should be made available to the @deck.gl/json string resolver. The `@@#` prefix on an enumeration triggers this lookup.

For example, supply a named set of radius units in the `JSONConverter` configuration.

```
import {ScatterplotLayer} from '@deck.gl/layers';



const configuration = {

  classes: {ScatterplotLayer},

  enumerations: {

    RadiusUnits: {METERS: 'meters', PIXELS: 'pixels'}

  }

};
```

The following JSON creates a scatterplot with `radiusUnits` set to `'meters'`.

```
{

  "layers": [

    {

      "@@type": "ScatterplotLayer",

      "data": [],

      "radiusUnits": "@@#RadiusUnits.METERS"

    }

  ]

}
```

## Functions and using the `@@=` prefix[​](#functions-and-using-the--prefix "Direct link to functions-and-using-the--prefix")

Functions are parsed from value strings with a `@@=` prefix.

```
    "layers": [{

        "@@type": "HexagonLayer",

        "data": [

            {"lat":0,"lng":0},

            {"lat":0,"lng":0},

            {"lat":0,"lng":0},

            {"lat":1.2,"lng":1.2},

            {"lat":1.2,"lng":1.2},

            {"lat":1.2,"lng":1.2}

        ],

        "getPosition": "@@=[lng, lat]",
```

In this case, a function is generated of the format `(datum) => [datum["lng"], datum["lat"]]`, reading from the JSON data rows.

Passing `@@=-` will simply return a function of the format `(datum) => (datum)`. For example, if data were an array of coordinates (e.g., `[[0, 1], [0, 5]]`), passing `@@=-` would return those values.

Expressions cannot call functions: `"@@=Math.round(value)"` throws an error during conversion, so JSON cannot run code. If you need logic that an expression cannot express, register your accessor function in `constants` and refer to it with `@@#`, for example `"getRadius": "@@#getStationRadius"`.

`@@=` expressions can use arithmetic (`+`, `-`, `*`, `/`, `%`), comparisons (`>`, `<=`, `===`), `&&`, `||`, `!`, the `? :` conditional, array literals such as `[lng, lat]`, and dot paths such as `properties.height`. A dot path returns `undefined` if a step along the way is missing, instead of throwing. For example, the following are all valid functions–

```
"getPosition": "@@=[lng, lat, altitudeMeters]",

"getFillColor": "@@=[color / 255, 200, 20]",

"getLineColor": "@@=value > 10 ? [255, 0, 0] : [0, 255, 200]",
```

Each would be evaluated to an expression equivalent to–

```
datum => [datum.lng, datum.lat, datum.altitudeMeters]

datum => [datum.color / 255, 200, 20]

datum => datum.value > 10 ? [255, 0, 0] : [0, 255, 200]
```

## Arrow data and SQL[​](#arrow-data-and-sql "Direct link to Arrow data and SQL")

When a layer's data is an [Apache Arrow](https://deck.gl/next/docs/developer-guide/using-with-arrow.md) table, deck.gl can compute layer values with SQL instead of JavaScript. Two props carry SQL:

* [`query`](https://deck.gl/next/docs/api-reference/core/layer.md#query) - a SQL string that selects, filters or groups the rows the layer draws.
* [SQL accessors](https://deck.gl/next/docs/api-reference/core/layer.md#sql-accessor-inputs) - an accessor value of the form `{"sql": "..."}` that computes one value per row.

Both are plain JSON values, so they need no `@@` prefix. `JSONConverter` passes them to the layer unchanged, and the layer runs the SQL after its data loads.

```
{

  "@@type": "ScatterplotLayer",

  "data": "stations.arrow",

  "getPosition": {"sql": "FLOAT64x2(longitude, latitude)"},

  "getFillColor": {"sql": "SCALE_COLOR(visits, DOMAIN(visits), PALETTE('viridis'))"},

  "getRadius": 200

}
```

The layer still needs its `data` to load as an Arrow table, and JSON text cannot hold one. The application has to supply it, for example by setting `data` in a `preProcessClassProps` hook or by configuring a loader that reads the URL as Arrow. See [`query`](https://deck.gl/next/docs/api-reference/core/layer.md#query) for the data inputs SQL accepts.

`@@=` and `{"sql": "..."}` look alike but work differently:

|              | `@@=` expression                            | `{"sql": "..."}` accessor        |
| ------------ | ------------------------------------------- | -------------------------------- |
| Example      | `"@@=[lng, lat]"`                           | `{"sql": "FLOAT64x2(lng, lat)"}` |
| Language     | JavaScript-like expression                  | SQL expression                   |
| Converted by | `JSONConverter`, into a JavaScript function | the layer, after `data` loads    |
| Reads from   | one row object at a time                    | the loaded Arrow table           |

Use `@@=` when `data` is an array of JSON objects. Use `{"sql": "..."}` when `data` is an Arrow table.
