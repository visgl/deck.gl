# deck.gl documentation

deck.gl draws large datasets on the GPU, with WebGPU or WebGL2. Use it to add maps, globes, and 3D scenes to a web page.

[Get started](https://deck.gl/next/docs/get-started/getting-started.md) [Browse the examples](https://deck.gl/examples)

These docs are for **deck.gl 10.0**. Read [what's new](https://deck.gl/next/docs/whats-new.md), or [upgrade your app](https://deck.gl/next/docs/upgrade-guide.md).

Older docs: [9.4](https://github.com/visgl/deck.gl/blob/9.4-release/docs/README.md), [8.9](https://github.com/visgl/deck.gl/blob/8.9-release/docs/README.md), [7.3](https://github.com/visgl/deck.gl/blob/7.3-release/docs/README.md), [6.4](https://github.com/visgl/deck.gl/blob/6.4-release/docs/README.md)

## How deck.gl works[​](#how-deckgl-works "Direct link to How deck.gl works")

deck.gl turns your **data** into a stack of **layers**, and shows them through **views**.

* **Data** is what you want to show, such as a list of earthquakes or trails.
* A **layer** draws a dataset, for example as circles, lines, or terrain.
* A **view** is a camera that shows the layers on a map, on a globe, or in a 3D scene.

This example shows Mount Rainier with four datasets, a layer for each one, and an `OrbitView` that circles the mountain. The first layer in the list is at the bottom of the stack.

```
const layers = [

  new ScatterplotLayer({data: quakes}),

  new TerrainLayer({elevationData}),

  new GeoJsonLayer({data: glaciers}),

  new PathLayer({data: trails})

];

const views = [new OrbitView()];



new Deck({layers, views});
```

The example leaves out the styling and the position of the camera.

![The layers of a Mount Rainier map, from top to bottom: trails, glaciers, the mountain with a satellite image, and earthquakes below the summit](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/introduction/layers-light.webp)![The layers of a Mount Rainier map, from top to bottom: trails, glaciers, the mountain with a satellite image, and earthquakes below the summit](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/introduction/layers-dark.webp)

1. [`PathLayer`](https://deck.gl/next/docs/api-reference/layers/path-layer.md)

   <br />

   Trails
2. [`GeoJsonLayer`](https://deck.gl/next/docs/api-reference/layers/geojson-layer.md)

   <br />

   Glaciers
3. [`TerrainLayer`](https://deck.gl/next/docs/api-reference/geo-layers/terrain-layer.md)

   <br />

   Ground
4. [`ScatterplotLayer`](https://deck.gl/next/docs/api-reference/layers/scatterplot-layer.md)

   <br />

   Earthquakes

Pull the layers apart

Four layers in an `OrbitView`. USGS, Mapterhorn, VersaTiles.

## Why choose deck.gl[​](#why-choose-deckgl "Direct link to Why choose deck.gl")

### It draws large datasets fast[​](#it-draws-large-datasets-fast "Direct link to It draws large datasets fast")

On a 2015 MacBook Pro, most basic layers draw about one million items at 60 frames per second.

### You can start with little code[​](#you-can-start-with-little-code "Direct link to You can start with little code")

[Run an example](https://deck.gl/next/docs/get-started/getting-started.md#running-the-examples) and change it into your first map, or give your coding agent [llms.txt](https://deck.gl/llms.txt), an index of these docs in Markdown. When you need more control, combine more layers or write your own layer.

### Products you know use it[​](#products-you-know-use-it "Direct link to Products you know use it")

[Google Maps](https://developers.google.com/maps/documentation/javascript/deckgl-overlay-view) and [CARTO](https://docs.carto.com/carto-for-developers/) document deck.gl as a way to draw data on a map. [kepler.gl](https://kepler.gl) and [Streamlit](https://docs.streamlit.io/develop/api-reference/charts/st.pydeck_chart) draw their maps with it. In 2026, npm counted more than 40 million downloads of `@deck.gl/core`. See more products in the [showcase](https://deck.gl/showcase).

### It is proven and open[​](#it-is-proven-and-open "Direct link to It is proven and open")

More than 300 people have written code for deck.gl since 2016. It has the MIT license, and it belongs to the [OpenJS Foundation](https://openjsf.org), where its community runs it in the open.

## What you can do with deck.gl[​](#what-you-can-do-with-deckgl "Direct link to What you can do with deck.gl")

* [Load your data](https://deck.gl/next/docs/developer-guide/loading-data.md)

  <br />

  Pass an array of objects, binary data, an Apache Arrow table, or the URL of a JSON file.
* [Choose a layer](https://deck.gl/next/docs/api-reference/layers.md)

  <br />

  The catalog has layers for points, lines, polygons, icons, text, heatmaps, map tiles, terrain, and 3D models. Set the props of a layer to control its color, size, and shape.
* [Add a base map](https://deck.gl/next/docs/get-started/using-with-map.md)

  <br />

  Draw layers on a map from MapLibre, Mapbox, Google Maps, or ArcGIS. deck.gl follows the camera of the map.
* [Set up views](https://deck.gl/next/docs/developer-guide/views.md)

  <br />

  Show several views on one page, such as a main map and a small overview map.
* [Respond to the pointer](https://deck.gl/next/docs/developer-guide/interactivity.md)

  <br />

  Find the object under the pointer, highlight it, or show a tooltip. To show and hide objects by their values, use the [`DataFilterExtension`](https://deck.gl/next/docs/api-reference/extensions/data-filter-extension.md).
* [Keep your app fast](https://deck.gl/next/docs/developer-guide/performance.md)

  <br />

  Update a large dataset without a delay, and find what slows down your app.
* [Use React](https://deck.gl/next/docs/get-started/using-with-react.md)

  <br />

  Write layers, views, and widgets as JSX.
* [Write a layer](https://deck.gl/next/docs/developer-guide/custom-layers.md)

  <br />

  Combine layers, extend a layer class, or write your own shaders.
* [Check WebGPU support](https://deck.gl/next/docs/developer-guide/webgpu.md)

  <br />

  A standalone app uses WebGPU when the browser supports it, and WebGL2 when it doesn't. The guide lists the layers and the features that work with each.
* [Look up the API](https://deck.gl/next/docs/api-reference/core/deck.md)

  <br />

  The reference lists the props and the methods of each class.

## Install deck.gl[​](#flavors "Direct link to Install deck.gl")

### npm[​](#npm-module "Direct link to npm")

```
npm install deck.gl
```

The `deck.gl` package includes the layers, the views, and the React components. You can also [install only the packages that you need](https://deck.gl/next/docs/get-started/getting-started.md#selectively-install-dependencies).

* For JavaScript, read the [JavaScript guide](https://deck.gl/next/docs/get-started/using-standalone.md) or copy a [JavaScript example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js).
* For React, read the [React guide](https://deck.gl/next/docs/get-started/using-with-react.md) or copy a [React example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/react).

### Script tag[​](#script-tag "Direct link to Script tag")

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
```

Add this tag to an HTML file to use deck.gl without a build step. Read the [scripting guide](https://deck.gl/next/docs/get-started/using-standalone.md#using-the-scripting-api) or copy a [scripting example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/scripting).

### Python[​](#python "Direct link to Python")

```
pip install pydeck
```

pydeck draws deck.gl maps from Python. Read the [pydeck install guide](https://pydeck.gl/en/latest/installation.html) or browse the [pydeck examples](https://pydeck.gl/).

## Other vis.gl libraries[​](#ecosystem "Direct link to Other vis.gl libraries")

deck.gl is the core library of the [vis.gl](https://vis.gl) suite. Data loading, GPU access, map math, and the React components for base maps are in separate libraries. The split keeps the deck.gl code base small. You can also use each library without deck.gl.

| Library                                                         | What it does                                                                                                                                                                                                                              |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [react-map-gl](https://visgl.github.io/react-map-gl/)           | Adds Mapbox and MapLibre maps to a React app. deck.gl can draw above the map or between its layers. To choose, read [Using with Mapbox](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#integration-modes). |
| [react-google-maps](https://visgl.github.io/react-google-maps/) | Adds Google Maps to a React app. deck.gl can draw layers on the map.                                                                                                                                                                      |
| [loaders.gl](https://loaders.gl)                                | Loads files for visualization, with a focus on large geospatial datasets. It works with any framework.                                                                                                                                    |
| [luma.gl](https://luma.gl)                                      | Draws and computes on the GPU with WebGPU and WebGL2. It can use a WebGL2 context that another library created.                                                                                                                           |
| [math.gl](https://visgl.github.io/math.gl/)                     | Has the math for 3D and geospatial apps.                                                                                                                                                                                                  |

### Community add-ons[​](#community-add-ons "Direct link to Community add-ons")

The [deck.gl-community](https://visgl.github.io/deck.gl-community/) repository has more modules for deck.gl. They include editable layers, graph layers, and support for more base maps. Some of the modules are experimental.

### Bindings for other languages[​](#third-party-bindings "Direct link to Bindings for other languages")

Other teams maintain these projects. A project may not support the latest version of deck.gl.

| Language                        | Project                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| Python                          | [Lonboard](https://github.com/developmentseed/lonboard)                                  |
| R                               | [mapdeck](https://symbolixau.github.io/mapdeck/articles/mapdeck.html)                    |
| C++                             | [deck.gl-native](https://github.com/UnfoldedInc/deck.gl-native)                          |
| [Vega](https://vega.github.io/) | [vega-deck.gl](https://github.com/microsoft/SandDance/tree/master/packages/vega-deck.gl) |

## Community and governance[​](#governance "Direct link to Community and governance")

deck.gl is a leading project in [Open Visualization](https://www.openvisualization.org/), a collaboration space of the OpenJS Foundation.

* To ask a question or talk with other users, join the [Slack workspace](https://slack-invite.openjsf.org/).
* The community meets every two weeks and has a collaborator summit every year. Both are open to everyone. The dates are announced in Slack.
* To report a bug or change the code, read the [contributing guide](https://deck.gl/next/docs/contributing.md).
* To learn how the project makes decisions, read the [technical charter and the governance guidelines](https://github.com/visgl/tsc).
