---
title: deck.gl documentation
sidebar_label: Introduction
description: "What deck.gl is, how layers and views work, how to install it, and where to find each guide, the API reference, and older versions of the docs."
hide_table_of_contents: true
---

import DocsVersion from '@site/src/components/introduction/docs-version';
import LayerStack from '@site/src/components/introduction/layer-stack';
import styles from '@site/src/components/introduction/introduction.module.css';

<div className={styles.page}>
<div className={styles.lead}>
<div>

# deck.gl documentation

deck.gl draws large datasets on the GPU. Use it to add maps, globes, and 3D scenes to a web page.

<div className={styles.actions}>

[Get started](./get-started/getting-started.md) [Browse the examples](https://deck.gl/examples)

</div>
<div className={styles.version}>

These docs are for <DocsVersion />. Read [what's new](./whats-new.md), or [upgrade your app](./upgrade-guide.md).

Older docs: [9.4](https://github.com/visgl/deck.gl/blob/9.4-release/docs/README.md), [8.9](https://github.com/visgl/deck.gl/blob/8.9-release/docs/README.md), [7.3](https://github.com/visgl/deck.gl/blob/7.3-release/docs/README.md), [6.4](https://github.com/visgl/deck.gl/blob/6.4-release/docs/README.md)

</div>

## How deck.gl works

deck.gl draws your data as a stack of **layers**. Each layer takes one dataset and draws it in one way, such as circles, paths, polygons, text, or terrain.

This example draws Mount Rainier with four layers. deck.gl draws them in the order of the list, so the earthquakes are at the bottom of the stack.

```js
new Deck({layers: [
  new ScatterplotLayer({data: quakes}),
  new TerrainLayer({elevationData}),
  new GeoJsonLayer({data: glaciers}),
  new PathLayer({data: trails})
]});
```

The example leaves out the camera and the styling. The data for the glaciers and the trails includes the height of the ground, so they follow the shape of the mountain. If your data has no heights, use the [`TerrainExtension`](./api-reference/extensions/terrain-extension.md).

A **view** is the camera. It can show the layers on a flat map, on a globe, in first person, or in a 2D or 3D scene that has no map.

</div>
<LayerStack />
</div>

## Why choose deck.gl

<div className={styles.reasons}>
<div>

### It draws large datasets fast

The GPU does the drawing. On a 2015 MacBook Pro, most basic layers draw about one million items at 60 frames per second.

</div>
<div>

### You can start with little code

Combine layers from the catalog to make your first map. When you need more control, change their props, extend a layer class, or write your own shaders.

</div>
<div>

### Products you know use it

[Google Maps](https://developers.google.com/maps/documentation/javascript/deckgl-overlay-view) and [CARTO](https://docs.carto.com/carto-for-developers/) document deck.gl as a way to draw data on a map. [kepler.gl](https://kepler.gl) and [Streamlit](https://docs.streamlit.io/develop/api-reference/charts/st.pydeck_chart) draw their maps with it. See more in the [showcase](https://deck.gl/showcase).

</div>
<div>

### It is proven and tested

deck.gl 1.0 came out in 2016. In 2026, npm counted more than 40 million downloads of `@deck.gl/core`. Automated tests draw the layers and compare them with more than 200 reference images.

</div>
<div>

### It is ready for WebGPU

A standalone deck.gl app uses WebGPU when the browser supports it, and WebGL2 when it doesn't.

</div>
<div>

### It belongs to an open foundation

deck.gl is part of the [OpenJS Foundation](https://openjsf.org) and has the MIT license. More than 300 people have contributed code.

</div>
</div>

## What you can do with deck.gl

<div className={styles.guides}>

- [Load your data](./developer-guide/loading-data.md)<br />Pass an array of objects, binary data, an Apache Arrow table, or the URL of a JSON file.
- [Choose a layer](./api-reference/layers/README.md)<br />The catalog has layers for points, lines, polygons, icons, text, heatmaps, map tiles, terrain, and 3D models. Set the props of a layer to control its color, size, and shape.
- [Add a base map](./get-started/using-with-map.md)<br />Draw layers on a map from MapLibre, Mapbox, Google Maps, or ArcGIS. deck.gl follows the camera of the map.
- [Set up views](./developer-guide/views.md)<br />Show several views on one page, such as a main map and a small overview map.
- [Respond to the pointer](./developer-guide/interactivity.md)<br />Find the object under the pointer, highlight it, or show a tooltip. To show and hide objects by their values, use the [`DataFilterExtension`](./api-reference/extensions/data-filter-extension.md).
- [Keep your app fast](./developer-guide/performance.md)<br />Update a large dataset without a delay, and find what slows down your app.
- [Use React](./get-started/using-with-react.md)<br />Write layers, views, and widgets as JSX.
- [Write a layer](./developer-guide/custom-layers/README.md)<br />Combine layers, extend a layer class, or write your own shaders.
- [Check WebGPU support](./developer-guide/webgpu.md)<br />The guide lists the layers and the features that work with WebGPU and with WebGL2.
- [Look up the API](./api-reference/core/deck.md)<br />The reference lists the props and the methods of each class.

</div>

## Install deck.gl {#flavors}

### npm {#npm-module}

```bash
npm install deck.gl
```

The `deck.gl` package includes the layers, the views, and the React components. You can also [install only the packages that you need](./get-started/getting-started.md#selectively-install-dependencies).

- For JavaScript, read the [JavaScript guide](./get-started/using-standalone.md) or copy a [JavaScript example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/pure-js).
- For React, read the [React guide](./get-started/using-with-react.md) or copy a [React example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/react).

### Script tag

```html
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
```

Add this tag to an HTML file to use deck.gl without a build step. Read the [scripting guide](./get-started/using-standalone.md#using-the-scripting-api) or copy a [scripting example](https://github.com/visgl/deck.gl/tree/master/examples/get-started/scripting).

### Python

```bash
pip install pydeck
```

pydeck draws deck.gl maps from Python. Read the [pydeck install guide](https://pydeck.gl/en/latest/installation.html) or browse the [pydeck examples](https://pydeck.gl/).

## Other vis.gl libraries {#ecosystem}

deck.gl is the core library of the [vis.gl](https://vis.gl) suite. Data loading, GPU access, map math, and the React components for base maps are in separate libraries. The split keeps the deck.gl code base small. You can also use each library without deck.gl.

| Library | What it does |
| --- | --- |
| [react-map-gl](https://visgl.github.io/react-map-gl/) | Adds Mapbox and MapLibre maps to a React app. deck.gl can draw above the map or between its layers. To choose, read [Using with Mapbox](./developer-guide/base-maps/using-with-mapbox.md#integration-modes). |
| [react-google-maps](https://visgl.github.io/react-google-maps/) | Adds Google Maps to a React app. deck.gl can draw layers on the map. |
| [loaders.gl](https://loaders.gl) | Loads files for visualization, with a focus on large geospatial datasets. It works with any framework. |
| [luma.gl](https://luma.gl) | Draws and computes on the GPU with WebGPU and WebGL2. It can use a WebGL2 context that another library created. |
| [math.gl](https://visgl.github.io/math.gl/) | Has the math for 3D and geospatial apps. |

### Community add-ons

The [deck.gl-community](https://visgl.github.io/deck.gl-community/) repository has more modules for deck.gl. They include editable layers, graph layers, and support for more base maps. Some of the modules are experimental.

### Bindings for other languages {#third-party-bindings}

Other teams maintain these projects. A project may not support the latest version of deck.gl.

| Language | Project |
| --- | --- |
| Python | [Lonboard](https://github.com/developmentseed/lonboard) |
| R | [mapdeck](https://symbolixau.github.io/mapdeck/articles/mapdeck.html) |
| C++ | [deck.gl-native](https://github.com/UnfoldedInc/deck.gl-native) |
| [Vega](https://vega.github.io/) | [vega-deck.gl](https://github.com/microsoft/SandDance/tree/master/packages/vega-deck.gl) |

## Community and governance {#governance}

deck.gl is a leading project in [Open Visualization](https://www.openvisualization.org/), a collaboration space of the OpenJS Foundation.

- To ask a question or talk with other users, join the [Slack workspace](https://slack-invite.openjsf.org/).
- The community meets every two weeks and has a collaborator summit every year. Both are open to everyone. The dates are announced in Slack.
- To report a bug or change the code, read the [contributing guide](./contributing.md).
- To learn how the project makes decisions, read the [technical charter and the governance guidelines](https://github.com/visgl/tsc).

</div>
