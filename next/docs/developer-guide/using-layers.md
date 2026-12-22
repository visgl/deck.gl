# Using Layers

The "Layer" is a core concept of deck.gl. A deck.gl layer is a packaged visualization type that takes a collection of datums, associate each with positions, colors, shapes, extrusions, etc., and renders them on a map.

deck.gl provides an extensive [layer catalog](https://deck.gl/next/docs/api-reference/layers.md) and is designed to compose many layers together to form complex visuals.

## Constructing a Layer Instance[​](#constructing-a-layer-instance "Direct link to Constructing a Layer Instance")

A layer is instantiated with one or more "properties" object:

<!-- -->

* JavaScript
* TypeScript

```
import {ScatterplotLayer} from '@deck.gl/layers';



const layer = new ScatterplotLayer({

  id: 'bart-stations',

  data: [

    {name: 'Colma', passengers: 4214, coordinates: [-122.466233, 37.684638]},

    {name: 'Civic Center', passengers: 24798, coordinates: [-122.413756,37.779528]},

    // ...

  ],

  stroked: false,

  filled: true,

  getPosition: d => d.coordinates,

  getRadius: d => Math.sqrt(d.passengers),

  getFillColor: [255, 200, 0]

});
```

```
import {ScatterplotLayer} from '@deck.gl/layers';



type BartStation = {

  name: string;

  passengers: number;

  coordinates: [longitude: number, latitude: number];

};



const layer = new ScatterplotLayer<BartStation>({

  id: 'bart-stations',

  data: [

    {name: 'Colma', passengers: 4214, coordinates: [-122.466233, 37.684638]},

    {name: 'Civic Center', passengers: 24798, coordinates: [-122.413756,37.779528]},

    // ...

  ],

  stroked: false,

  filled: true,

  getPosition: (d: BartStation) => d.coordinates,

  getRadius: (d: BartStation) => Math.sqrt(d.passengers),

  getFillColor: [255, 200, 0]

});
```

The properties, or "props" for short, are settings that the layer uses to build the visualization. Users of a layer typically pass the following types of props to the layer's constructor:

### Layer ID[​](#layer-id "Direct link to Layer ID")

The `id` prop is the unique identifier of this layer among all layers. Constructing a new layer instance in its own does not have any performance impact, as deck.gl only does the expensive calculations when a layer is **created** (an id appearing for the first time) or **updated** (different props are passed in for the same id). Read more about this in [layer lifecycle](https://deck.gl/next/docs/developer-guide/custom-layers/layer-lifecycle.md).

It is recommend that this prop is set explicitly to avoid collision.

### Data[​](#data "Direct link to Data")

The `data` prop specifies data source of this layer's visualization. The value is expected to be a collection (typically a JavaScript array) of data objects with similar structure, such as rows in a table. deck.gl layers are able to handle millions of data objects very efficiently.

The value of this prop can be `Array`, `Map`, `Set`, any object that contains a `length` field, a `Promise` that resolves to any of the above, or an URL to load such an object from. See [data prop](https://deck.gl/next/docs/api-reference/core/layer.md#data) documentation for details.

### Accessors[​](#accessors "Direct link to Accessors")

An accessor is a prop that maps an object in `data` to its visual configuration, e.g. the radius of a circle, the color of a line, etc. All accessor prop names start with `get`.

If an accessor prop is set to a function, when the layer is about to be drawn on screen for the first time, the layer will traverse the `data` stream and call the accessor function with each element.

The accessor function receives two arguments:

* `object` - the current element in the data stream. If `data` is an array or an iterable, the element of the current iteration is used. If `data` is a non-iterable object, this argument is always `null`.

* `objectInfo` (object) - contextual information of the current element. Contains the following fields:

  <!-- -->

  * `index` (number) - the index of the current iteration
  * `data` - the value of the `data` prop
  * `target` (number\[]) - a pre-allocated array. The accessor function can optionally fill data into this array and return it, instead of creating a new array for every object. In some browsers this improves performance significantly by reducing garbage collection.

The accessor function is typically expected to return either a number or an array.

If an accessor prop is set to a constant value, the value is applied to all objects in the data stream.

### Other Layer Props[​](#other-layer-props "Direct link to Other Layer Props")

The rest of the props are typically numeric or boolean values that apply to the whole layer. These include props that define the render options (opacity, extrusion of the PolygonLayer, font family of the TextLayer, etc.), [coordinate system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md), and [interactivity](https://deck.gl/next/docs/developer-guide/interactivity.md).

## Normalized colors[​](#normalized-colors "Direct link to Normalized colors")

Set [`normalizedColors: true`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors) on Deck to use 0–1 RGB or RGBA arrays for supported colors. The option defaults to `false`, which uses the legacy 0–255 convention. With the option enabled, divide each channel of an application-supplied plain byte array by 255, including alpha when present. A missing alpha channel is opaque and an explicit zero is transparent. The same rule applies to plain arrays returned by accessors.

```
new Deck({

  normalizedColors: true,

  layers: [

    new ScatterplotLayer({

      data: [{position: [0, 0]}],

      getPosition: d => d.position,

      // Formerly [255, 128, 0, 192].

      getFillColor: [1, 128 / 255, 0, 192 / 255]

    })

  ]

});
```

| Surface                | Supported inputs                                                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basic layers           | ScatterplotLayer fill and stroke, LineLayer and ArcLayer colors, PathLayer strokes, PolygonLayer and SolidPolygonLayer fills, strokes and wireframes, IconLayer and PointCloudLayer colors, ColumnLayer fill and line |
| Bitmap and text        | BitmapLayer tint and transparent colors, TextLayer outline colors                                                                                                                                                     |
| GeoJSON                | Top-level GeoJsonLayer color accessors                                                                                                                                                                                |
| Mesh and terrain       | Top-level SimpleMeshLayer and ScenegraphLayer instance colors, TerrainLayer fallback color, and Tile3DLayer point and mesh fallback colors                                                                            |
| Vector tiles           | GeoJSON color accessor forwarding in the default TileLayer and MVTLayer renderers                                                                                                                                     |
| Extensions and effects | FillStyleExtension pattern backgrounds and ambient, directional, point and sun light RGB                                                                                                                              |
| Views and picking      | View clear colors and top-level layer highlight colors                                                                                                                                                                |

Built-in palettes and omitted color props retain their colors. `Uint8Array` and `Uint8ClampedArray` colors retain their byte interpretation. Explicit binary attributes, Arrow colors, existing GPU columns, and tile-supplied colors keep the encoding defined by their formats. The default vector-tile renderer forwards user styling to GeoJsonLayer. Custom `renderSubLayers` callbacks supply child colors in the convention expected by the child. LightingEffect shadow tints already use normalized RGBA. Color attribute transitions use the WebGL backend.

Attribute and palette RGB(A) channels are clamped to 0–1 and rounded to a byte when packed. The option changes how you supply colors for standard dynamic range rendering.

## Rendering Layers[​](#rendering-layers "Direct link to Rendering Layers")

deck.gl allows you to render multiple layers using the same or different data sets. You simply provide an array of layer instances to the [Deck](https://deck.gl/next/docs/api-reference/core/deck.md) class (pure JS) or [DeckGL](https://deck.gl/next/docs/api-reference/react/deckgl.md) component (React) and they will be rendered in order.

This allows you to compose visualizations using several primitive layers.

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



// a JSON file of flight locations in the shape of [{lon: -122.39, lat: 37.62, alt: 1800, callSign: 'SKW 3342'}, ...]

const flights = '/path/to/data.json';



const layers = [

  new ScatterplotLayer({

    id: 'circles',

    data: flights,

    getPosition: d => [d.lon, d.lat, d.alt],

    getFillColor: [255, 255, 255],

    getRadius: 3,

    radiusUnits: 'pixels'

  }),

  new TextLayer({

    id: 'labels',

    data: flights,

    getText: d => d.callSign,

    getPosition: d => [d.lon, d.lat, d.alt],

    getSize: 12

  })

];



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 8

  },

  controller: true,

  layers

});
```

```
import {Deck, LayersList} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



type Flight = {

  callSign: string;

  lon: number;

  lat: number;

  alt: number;

};



// a JSON file of flight locations in the shape of Flight[]

const flights = '/path/to/data.json';



const layers: LayersList = [

  new ScatterplotLayer<Flight>({

    id: 'circles',

    data: flights,

    getPosition:  (d: Flight) => [d.lon, d.lat, d.alt],

    getFillColor: [255, 255, 255],

    getRadius: 3,

    radiusUnits: 'pixels'

  }),

  new TextLayer<Flight>({

    id: 'labels',

    data: flights,

    getText: (d: Flight) => d.callSign,

    getPosition: (d: Flight) => [d.lon, d.lat, d.alt],

    getSize: 12

  })

];



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 8

  },

  controller: true,

  layers

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {LayersList} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



type Flight = {

  callSign: string;

  lon: number;

  lat: number;

  alt: number;

};



function App() {

  // a JSON file of flight locations in the shape of Flight[]

  const flights = '/path/to/data.json';



  const layers: LayersList = [

    new ScatterplotLayer<Flight>({

      id: 'circles',

      data: flights,

      getPosition:  (d: Flight) => [d.lon, d.lat, d.alt],

      getFillColor: [255, 255, 255],

      getRadius: 3,

      radiusUnits: 'pixels'

    }),

    new TextLayer<Flight>({

      id: 'labels',

      data: flights,

      getText: (d: Flight) => d.callSign,

      getPosition: (d: Flight) => [d.lon, d.lat, d.alt],

      getSize: 12

    })

  ];



  return <DeckGL

    initialViewState={{

      longitude: -122.4,

      latitude: 37.8,

      zoom: 8

    }}

    controller

    layers={layers} />

}
```

### Updating Layers[​](#updating-layers "Direct link to Updating Layers")

Once a layer is instantiated, its props cannot be modified. Some prop (such as `data`) may be a deeply nested object, but even if you change one of its nested elements, the change is not monitored. To update an existing layer, you create a new layer instance of the same id, and provide this new instance to the `layers` prop of the `Deck` class or `DeckGL` component.

The following example updates its layers' `data` regularly by polling a server:

* JavaScript
* TypeScript
* React

```
import {Deck} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 8

  },

  controller: true

});



update();



async function update() {

  // `queryServer` is a hypothetical function that contacts a server to fetch a list of flight locations

  // in the shape of [{lon: -122.39, lat: 37.62, alt: 1800, callSign: 'SKW 3342'}, ...]

  const flights = await queryServer({time: Date.now()});



  deckInstance.setProps({

    layers: [

      new ScatterplotLayer({

        id: 'circles',

        data: flights,

        getPosition: d => [d.lon, d.lat, d.alt],

        getFillColor: [255, 0, 0],

        getRadius: 3,

        radiusUnits: 'pixels'

      }),

      new TextLayer({

        id: 'labels',

        data: flights,

        getText: d => d.callSign,

        getPosition: d => [d.lon, d.lat, d.alt],

        getSize: 12

      })

    ]

  });



  // refresh again after 60 seconds

  setTimeout(update, 60000);

}
```

```
import {Deck, LayersList} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



type Flight = {

  callSign: string;

  lon: number;

  lat: number;

  alt: number;

};



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 8

  },

  controller: true

});



update();



async function update() {

  // `queryServer` is a hypothetical function that contacts a server to fetch a list of flight locations

  const flights: Flight[] = await queryServer({time: Date.now()});



  deckInstance.setProps({

    layers: [

      new ScatterplotLayer<Flight>({

        id: 'circles',

        data: flights,

        getPosition: (d: Flight) => [d.lon, d.lat, d.alt],

        getFillColor: [255, 0, 0],

        getRadius: 3,

        radiusUnits: 'pixels'

      }),

      new TextLayer<Flight>({

        id: 'labels',

        data: flights,

        getText: (d: Flight) => d.callSign,

        getPosition: (d: Flight) => [d.lon, d.lat, d.alt],

        getSize: 12

      })

    ]

  });



  // refresh again after 60 seconds

  setTimeout(update, 60000);

}
```

```
import React, {useState, useEffect} from 'react';

import {DeckGL} from '@deck.gl/react';

import {LayersList} from '@deck.gl/core';

import {ScatterplotLayer, TextLayer} from '@deck.gl/layers';



type Flight = {

  callSign: string;

  lon: number;

  lat: number;

  alt: number;

};



function App() {

  const [flights, setFlights] = useState<Flight[]>([]);



  useEffect(() => {

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    let isActive = true;



    const update = async () => {

      // `queryServer` is a hypothetical function that contacts a server to fetch a list of flight locations

      const newFlights: Flight[] = await queryServer({time: Date.now()});

      if (!isActive) {

        return;

      }

      setFlights(newFlights);

      // refresh again after 60 seconds

      timeoutId = setTimeout(update, 60000);

    };



    update();

    // Stop polling when the component unmounts

    return () => {

      isActive = false;

      clearTimeout(timeoutId);

    };

  }, []);



  const layers: LayersList = [

    new ScatterplotLayer<Flight>({

      id: 'circles',

      data: flights,

      getPosition:  (d: Flight) => [d.lon, d.lat, d.alt],

      getFillColor: [255, 0, 0],

      getRadius: 3,

      radiusUnits: 'pixels'

    }),

    new TextLayer<Flight>({

      id: 'labels',

      data: flights,

      getText: (d: Flight) => d.callSign,

      getPosition: (d: Flight) => [d.lon, d.lat, d.alt],

      getSize: 12

    })

  ];



  return <DeckGL

    initialViewState={{

      longitude: -122.4,

      latitude: 37.8,

      zoom: 8

    }}

    controller

    layers={layers} />

}
```

## FAQ[​](#faq "Direct link to FAQ")

### Should I be Creating New Layers on Every Render?[​](#should-i-be-creating-new-layers-on-every-render "Direct link to Should I be Creating New Layers on Every Render?")

#### The Reactive Programming Paradigm[​](#the-reactive-programming-paradigm "Direct link to The Reactive Programming Paradigm")

deck.gl's architecture is based on the reactive programming paradigm:

* In a reactive application, a complete UI description is "re-rendered" every time something in the application state changes (in the case of a deck.gl application, a new list of layers is created whenever something changes).
* The UI framework (in this case, deck.gl) makes the choices about what to update, by comparing (or "diffing") the newly rendered UI description with the last rendered UI description.
* The framework then makes the minimal necessary changes to account for the differences, and then redraws.
* The required changes are made to "GPU state" in case of deck.gl, and to the Browser's DOM (HTML element tree) in case of React.

#### Creating Layer Instances Is Cheap[​](#creating-layer-instances-is-cheap "Direct link to Creating Layer Instances Is Cheap")

The deck.gl model means that applications are expected to create a new set of layers every time application state changes, which can seem surprisingly inefficient to someone who hasn't done reactive programming before. The trick is that layers are just descriptor objects that are very cheap to instantiate, and internally, the new layers are efficiently matched against existing layers so that no updates are performed unless actually needed.

So, even though the application creates new "layers", those layers are only "descriptors" containing props that specify what needs to be rendered and how. All calculated state (WebGL2/WebGPU "programs", "vertex attributes" etc) are stored in a state object and this state object is moved forward to the newly matched layer on every render cycle. The new layer ends up with the state of the old layer (and the props of the new layer), while the old layer is simply discarded for garbage collection.

The application does not have to be aware about this, as long as it keeps rendering new layers with the same `id` they will be matched and the existing state of that layer will be updated accordingly.

The constant creation and disposal of layer instances may seem wasteful, however the creation and recycling of JavaScript objects is quite efficient in modern JavaScript environments, and this is very similar to how React works where every render cycle generates a new tree of ReactElement instances, so the model is proven.

For more details on layer creation, update and destruction, read about [Layer Lifecycle](https://deck.gl/next/docs/developer-guide/custom-layers/layer-lifecycle.md).

### Why Doesn't My Layer Update with New Props?[​](#why-doesnt-my-layer-update-with-new-props "Direct link to Why Doesn't My Layer Update with New Props?")

Since the reactive programming frameworks conceptually render the entire UI every render cycle, and achieves efficiency by comparing and "diffing" changes between render cycles, it is important that comparisons are fast. Because of this, deck.gl uses shallow equality as the default comparison method for most props.

An exception is the accessors. Changing the value of an accessor (i.e. supplying a different function to the accessor prop) will not in itself trigger an attribute update. This is because the function identity is a poor indicator of whether an update is needed, and the convenience of using local functions as prop values.

Consider the code below, `getRadius` is shallowly changed every time `render()` is called, even if its execution result would not change:

```
function render() {

  const layer = new ScatterplotLayer({

    // ...

    getFillColor: x => x.color, // this creates a new function every render

    getRadius: this._getRadius.bind(this) // bind generates a new function every render

  });

  deck.setProps([layer]);

}
```

In another example, `getFillColor` is shallowly changed, so would its execution result:

```
const DATA = [/* ... */];



function setPillColor(index, color) {

  DATA[index].pill = color;

  render();

}



function render() {

  const layer = new ScatterplotLayer({

    data: DATA,

    // ...

    getFillColor: object => object.pill === 'red' ? [255, 0, 0] : [0, 0, 255], // Does not trigger an attribute update!

  });

  deck.setProps([layer]);

}
```

There is no way for deck.gl to know what the programmer intended just by looking at or comparing the functions that are supplied to a `Layer`s accessor props. Because recalculating attributes can be potentially expensive, deck.gl by default ignores shallow changes in accessor props. This is designed to provide the best performance to the most common use cases without compromising convenience.

Instead, the [`updateTriggers`](https://deck.gl/next/docs/api-reference/core/layer.md#updatetriggers) property gives you fine grained control, enabling you to tell deck.gl exactly which attributes need to change, and when.

Read more about this behavior in [Performance Optimization](https://deck.gl/next/docs/developer-guide/performance.md).
