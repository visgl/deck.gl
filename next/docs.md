# Introduction

These docs are for  

[![deck.gl v9.1 documentation](https://img.shields.io/badge/deck.gl-v9.1-brightgreen.svg?style=flat-square)](https://github.com/visgl/deck.gl/blob/9.1-release/docs/README.md)

<br />

Looking for an old version?  

[![deck.gl v8.x documentation](https://img.shields.io/badge/deck.gl-v8.x-green.svg?style=flat-square)](https://github.com/visgl/deck.gl/blob/8.9-release/docs/README.md)

 

[![deck.gl v7.x documentation](https://img.shields.io/badge/deck.gl-v7.x-green.svg?style=flat-square)](https://github.com/visgl/deck.gl/blob/7.3-release/docs/README.md)

 

[![deck.gl v6.x documentation](https://img.shields.io/badge/deck.gl-v6.x-green.svg?style=flat-square)](https://github.com/visgl/deck.gl/blob/6.4-release/docs/README.md)

deck.gl is designed to simplify high-performance, WebGPU/WebGL2 based visualization of large data sets. Users can quickly get impressive visual results with minimal effort by composing existing layers, or leverage deck.gl's extensible architecture to address custom needs.

deck.gl maps **data** (typically in the form of arrays of JSON objects or binary data columns) into a stack of visual **layers** - e.g. icons, polygons, texts; and lets the application render these through various **views**: e.g. map, first-person, orthographic.

deck.gl handles a number of challenges out of the box:

* Performant rendering of large data sets
* Interactive event handling such as picking, highlighting and filtering
* Cartographic projections and integration with major basemap providers including Maplibre, Google Maps, Mapbox, and Esri ArcGIS
* A catalog of proven, well-tested layers

deck.gl is designed to be highly customizable. All layers come with flexible APIs to allow programmatic control of each aspect of the rendering. All core classes are easily extendable by the users to address custom use cases.

## Flavors[​](#flavors "Direct link to Flavors")

### Script Tag[​](#script-tag "Direct link to Script Tag")

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
```

* [Get started](https://deck.gl/next/docs/get-started/using-standalone.md#using-the-scripting-api)
* [Full examples](https://github.com/visgl/deck.gl/tree/master/examples/get-started/scripting)

### NPM Module[​](#npm-module "Direct link to NPM Module")

```
npm install deck.gl
```

#### Pure JS[​](#pure-js "Direct link to Pure JS")

* [Get started](https://deck.gl/next/docs/get-started/using-standalone.md)
* [Full examples](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js)

#### React[​](#react "Direct link to React")

* [Get started](https://deck.gl/next/docs/get-started/using-with-react.md)
* [Full examples](https://github.com/visgl/deck.gl/tree/master/examples/get-started/react)

### Python[​](#python "Direct link to Python")

```
pip install pydeck
```

* [Get started](https://pydeck.gl/en/latest/installation.html)
* [Examples](https://pydeck.gl/)

## Ecosystem[​](#ecosystem "Direct link to Ecosystem")

deck.gl is the core framework in the **[vis.gl](http://vis.gl)** framework suite. To prevent the deck.gl code base from becoming an unmaintainable monolith, deck.gl relies on other official vis.gl companion frameworks for important functional areas such as data loading, low-level GPU access, and geospatial math:

| Framework                                                           | Description                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[react-map-gl](https://visgl.github.io/react-map-gl/)**           | A React wrapper around Mapbox GL which works seamlessly with deck.gl. There are two integration modes to choose from depending on which features you need, see [Using With Mapbox](https://deck.gl/next/docs/developer-guide/base-maps/using-with-mapbox.md#react-map-gl) for details. |
| **[react-google-maps](https://visgl.github.io/react-google-maps/)** | A React wrapper around Google Maps which works seamlessly with deck.gl.                                                                                                                                                                                                                     |
| **[loaders.gl](https://loaders.gl)**                                | Suite of framework-independent loaders for file formats focused on visualization of big geospatial data.                                                                                                                                                                                    |
| **[luma.gl](https://luma.gl/)**                                     | A general purpose WebGPU/WebGL2 library designed to be interoperable with other WebGPU/WebGL2 libraries. luma.gl can work with WebGL contexts created by other libraries.                                                                                                                   |
| **[math.gl](https://visgl.github.io/math.gl/)**                     | A 3D + geospatial math library.                                                                                                                                                                                                                                                             |

### Community Add-Ons[​](#community-add-ons "Direct link to Community Add-Ons")

A source of "semi-official" extension modules for deck.gl can be found in the [deck.gl-community](https://visgl.github.io/deck.gl-community/) repository, including experimental layer packs such as editable layers and graph layers, additional base map integrations, etc.

### Third-Party Bindings[​](#third-party-bindings "Direct link to Third-Party Bindings")

The following is a list of third-party bindings of deck.gl to other languages. Note the project maintainers may not always keep up with the latest deck.gl releases.

| Language                            | Project URL                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| **R**                               | [mapdeck](https://symbolixau.github.io/mapdeck/articles/mapdeck.html)                    |
| **C++**                             | [deck.gl-native](https://github.com/UnfoldedInc/deck.gl-native)                          |
| **[Vega](https://vega.github.io/)** | [vega-deck.gl](https://github.com/microsoft/SandDance/tree/master/packages/vega-deck.gl) |
| **Python**                          | [Lonboard](https://github.com/developmentseed/lonboard)                                  |

## Governance[​](#governance "Direct link to Governance")

deck.gl is part of the [OpenJS Foundation](https://openjsf.org), and is a leading framework in OpenJS's [Open Visualization](https://www.openvisualization.org/) collaboration space, with a strong community of contributors and users.

* Find our Technical Charter and Community Governance Guidelines [here](https://github.com/visgl/tsc).
* Join our [Slack workspace](https://slack-invite.openjsf.org/) for learning and discussions.
* Our **bi-weekly meetings** and **yearly collaborator summits** are open to everyone and are announced in the slack channel.
