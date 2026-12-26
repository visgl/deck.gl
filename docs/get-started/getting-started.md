---
title: Get started
description: "Run the deck.gl examples, build a map with JavaScript, React or a single HTML file, and choose which packages to install."
hide_table_of_contents: true
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import EarthquakeDiagram from '@site/src/components/get-started/earthquake-diagram';
import styles from '@site/src/components/get-started/get-started.module.css';

<div className={styles.page}>
<div className={styles.lead}>
<div>

# Get started

Run the deck.gl examples, then build a map of your own.

Already use deck.gl? Read [What's new in v10](../whats-new.md#deckgl-v10).

<div className={styles.jump}>

- [Run the examples](#running-the-examples)
- [Build a map](#build-a-map)
- [Install only the packages you need](#selectively-install-dependencies)

</div>
</div>
<figure>

![Hexagon columns over Great Britain, tallest around London](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/3d-heatmap.webp)

<figcaption>Road accidents in Great Britain, from the `3d-heatmap` example. `HexagonLayer`. DATA.GOV.UK, OpenStreetMap contributors, OpenMapTiles, OpenFreeMap.</figcaption>
</figure>
</div>

## Run the examples {#running-the-examples}

The deck.gl repository has more than 70 examples that you can run, change, and copy.

### 1. Download the examples

If you don't have [Git](https://git-scm.com) and [Node.js](https://nodejs.org), install them first. Then run this command in a terminal:

```bash
git clone --branch 10.0-release --depth 1 https://github.com/visgl/deck.gl.git
```

### 2. Start an example

Go to the folder of an example, install its packages, and start it:

```bash
cd deck.gl/examples/website/3d-heatmap
npm install
npm start
```

The example opens in your browser. You see the map from the top of this page.

### 3. Try more examples

Each folder is a separate project. Go to another folder, then run `npm install` and `npm start` again.

<div className={styles.gallery}>

- ![Taxi trips glowing on the streets of lower Manhattan](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/trips.webp) `website/trips`
- ![Arcs from Los Angeles across the United States](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/arc.webp) `website/arc`
- ![A mountain in 3D with satellite imagery](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/terrain.webp) `website/terrain`
- ![Vancouver city blocks as columns](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/geojson.webp) `website/geojson`
- ![Orange and red areas over a map of the United States](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/contour.webp) `website/contour`
- ![Arcs from London to other airports](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/basic.webp) `get-started/pure-js/basic`

</div>

<p className={styles.credits}>NYC Taxi and Limousine Commission, US Census Bureau, Mapterhorn, VersaTiles, City of Vancouver, The New York Times, Natural Earth, OpenStreetMap contributors, OpenMapTiles, OpenFreeMap.</p>

| Folder | What it has |
| --- | --- |
| `website` | The examples from the [deck.gl website](https://deck.gl/examples) |
| `get-started/pure-js` | Small JavaScript projects, most with a base map |
| `get-started/react` | The same kind of projects in React |
| `get-started/scripting` | Single HTML files that open in a browser without an install |

### 4. Use an example in your own project

Copy its folder out of the repository, then change the code and the data.

### Map keys

Most examples don't need a key. The Mapbox and Google Maps examples do. On macOS or Linux, set the key before you start one of them:

```bash
export MapboxAccessToken=YOUR_TOKEN
export GoogleMapsAPIKey=YOUR_KEY
```

The HTML files in `get-started/scripting` don't read these variables. Open the example's `index.html` and replace the placeholder with your key.

To get a key, read [Base maps](./using-with-map.md).

<div className={styles.section}>
<div>

## Build a map

Draw the past month's earthquakes in a new project.

Choose **JavaScript** or **React**. To skip the install, choose **HTML file**.

To have a coding agent write the code, copy the prompt in [Use a coding agent](./use-a-coding-agent.md).

</div>
<figure>

![Earthquakes as orange circles along Indonesia, the Philippines and Papua New Guinea](https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/get-started/earthquakes.webp)

<figcaption>Magnitude 4.5 and up, in the month before December 23, 2026. `GeoJsonLayer`. USGS, Natural Earth.</figcaption>
</figure>
</div>

<Tabs>
<TabItem value="js" label="JavaScript">

### 1. Create a project

If you don't have [Node.js](https://nodejs.org), install it first. Then run these commands in a terminal:

```bash
npm create vite@latest my-map -- --template vanilla --no-interactive
cd my-map
npm install deck.gl
```

### 2. Add the code

In the `my-map` folder, open `src/main.js`. Replace everything in the file with this code:

```js title="src/main.js"
import {Deck, GeoJsonLayer} from 'deck.gl';

new Deck({
  // Where the map starts
  initialViewState: {longitude: 125, latitude: 8, zoom: 3},
  // Drag to move, scroll to zoom
  controller: true,
  // Fill the page, with a dark background
  style: {inset: 0, background: '#0c0f20'},
  // What to draw, from bottom to top
  layers: [
    new GeoJsonLayer({
      id: 'land',
      data: 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson',
      stroked: false,
      getFillColor: [44, 56, 112]
    }),
    new GeoJsonLayer({
      id: 'earthquakes',
      data: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson',
      stroked: false,
      pointRadiusUnits: 'pixels',
      // Each step in magnitude doubles the radius
      getPointRadius: quake => 2 ** (quake.properties.mag - 2),
      getFillColor: [255, 179, 87, 160],
      pickable: true
    })
  ],
  // What to show when someone points at an earthquake
  getTooltip: ({object}) => object?.properties.title
});
```

### 3. Open the map

Start the project:

```bash
npm run dev
```

Open the address that the terminal shows. You see the past month's earthquakes. The data is live, so your map has newer earthquakes than the picture. Drag to move the map, and scroll to zoom. Point at a circle to read its magnitude and place.

### 4. Change the map

In `src/main.js`, find the `earthquakes` layer. Replace its `getFillColor` line with this code. Then save the file.

```js title="src/main.js"
getFillColor: quake =>
  quake.geometry.coordinates[2] > 70
    ? [90, 200, 255, 160]
    : [255, 179, 87, 160],
```

Earthquakes deeper than 70 kilometers turn blue. The four numbers in each color are red, green, blue, and opacity. Each one goes from 0 to 255.

</TabItem>
<TabItem value="react" label="React">

### 1. Create a project

If you don't have [Node.js](https://nodejs.org), install it first. Then run these commands in a terminal:

```bash
npm create vite@latest my-map -- --template react --no-interactive
cd my-map
npm install @deck.gl/react @deck.gl/core @deck.gl/layers
```

### 2. Add the code

In the `my-map` folder, open `src/App.jsx`. Replace everything in the file with this code:

```jsx title="src/App.jsx"
import {DeckGL} from '@deck.gl/react';
import {GeoJsonLayer} from '@deck.gl/react/layers';

export default function App() {
  return (
    <DeckGL
      // Where the map starts
      initialViewState={{longitude: 125, latitude: 8, zoom: 3}}
      // Drag to move, scroll to zoom
      controller
      // Dark background
      style={{background: '#0c0f20'}}
      // What to show when someone points at an earthquake
      getTooltip={({object}) => object?.properties.title}
    >
      {/* What to draw, from bottom to top */}
      <GeoJsonLayer
        id="land"
        data="https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson"
        stroked={false}
        getFillColor={[44, 56, 112]}
      />
      <GeoJsonLayer
        id="earthquakes"
        data="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson"
        stroked={false}
        pointRadiusUnits="pixels"
        // Each step in magnitude doubles the radius
        getPointRadius={quake => 2 ** (quake.properties.mag - 2)}
        getFillColor={[255, 179, 87, 160]}
        pickable
      />
    </DeckGL>
  );
}
```

### 3. Open the map

Start the project:

```bash
npm run dev
```

Open the address that the terminal shows. You see the past month's earthquakes. The data is live, so your map has newer earthquakes than the picture. Drag to move the map, and scroll to zoom. Point at a circle to read its magnitude and place.

### 4. Change the map

In `src/App.jsx`, find the `earthquakes` layer. Replace its `getFillColor` line with this code. Then save the file and reload the page.

<!-- snippet-check: skip -->
```jsx title="src/App.jsx"
getFillColor={quake =>
  quake.geometry.coordinates[2] > 70
    ? [90, 200, 255, 160]
    : [255, 179, 87, 160]
}
```

Earthquakes deeper than 70 kilometers turn blue. The four numbers in each color are red, green, blue, and opacity. Each one goes from 0 to 255.

</TabItem>
<TabItem value="html" label="HTML file">

### 1. Add the code

Create a file named `index.html`. Paste this code into it:

```html title="index.html"
<!doctype html>
<body>
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<script>
const {Deck, GeoJsonLayer} = deck;

new Deck({
  // Where the map starts
  initialViewState: {longitude: 125, latitude: 8, zoom: 3},
  // Drag to move, scroll to zoom
  controller: true,
  // Fill the page, with a dark background
  style: {inset: 0, background: '#0c0f20'},
  // What to draw, from bottom to top
  layers: [
    new GeoJsonLayer({
      id: 'land',
      data: 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson',
      stroked: false,
      getFillColor: [44, 56, 112]
    }),
    new GeoJsonLayer({
      id: 'earthquakes',
      data: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson',
      stroked: false,
      pointRadiusUnits: 'pixels',
      // Each step in magnitude doubles the radius
      getPointRadius: quake => 2 ** (quake.properties.mag - 2),
      getFillColor: [255, 179, 87, 160],
      pickable: true
    })
  ],
  // What to show when someone points at an earthquake
  getTooltip: ({object}) => object?.properties.title
});
</script>
</body>
```

### 2. Open the map

Open `index.html` in your browser. You see the past month's earthquakes. The data is live, so your map has newer earthquakes than the picture. Drag to move the map, and scroll to zoom. Point at a circle to read its magnitude and place.

### 3. Change the map

In `index.html`, find the `earthquakes` layer. Replace its `getFillColor` line with this code. Then save the file and reload the page.

```js title="index.html"
getFillColor: quake =>
  quake.geometry.coordinates[2] > 70
    ? [90, 200, 255, 160]
    : [255, 179, 87, 160],
```

Earthquakes deeper than 70 kilometers turn blue. The four numbers in each color are red, green, blue, and opacity. Each one goes from 0 to 255.

</TabItem>
</Tabs>

### How an earthquake becomes a circle

A layer draws shapes from your data. This map has a layer for the land and a layer for the earthquakes.

<EarthquakeDiagram />

deck.gl calls `getPointRadius` once for each earthquake. The three coordinates are longitude, latitude, and depth in kilometers. To draw other shapes, read [Using layers](../developer-guide/using-layers.md).

## Install only the packages you need {#selectively-install-dependencies}

The `deck.gl` package includes every package in the table below except `@deck.gl/test-utils`. To install less, add only the packages you use, all at the same version.

To draw points, lines, and polygons:

```bash
npm install @deck.gl/core @deck.gl/layers
```

To use `HexagonLayer` in React:

```bash
npm install @deck.gl/react @deck.gl/core @deck.gl/layers @deck.gl/aggregation-layers
```

| Package | What it adds | deck.gl packages it needs |
| --- | --- | --- |
| `@deck.gl/core` | Views, interaction, and lighting | |
| `@deck.gl/layers` | Points, lines, arcs, polygons, icons, and text | `core` |
| `@deck.gl/aggregation-layers` | Heatmaps, hexagons, grids, and contours | `core`, `layers` |
| `@deck.gl/geo-layers` | Map tiles, 3D tiles, trips, and H3 cells | `core`, `extensions`, `layers`, `mesh-layers` |
| `@deck.gl/mesh-layers` | 3D models | `core` |
| `@deck.gl/extensions` | Filters, brushes, and masks for layers | `core` |
| `@deck.gl/widgets` | Zoom buttons, compass, and other controls | `core` |
| `@deck.gl/react` | React components | `core` |
| `@deck.gl/json` | Maps written in JSON | `core` |
| `@deck.gl/maplibre` | MapLibre base maps | `core` |
| `@deck.gl/mapbox` | Mapbox base maps | `core` |
| `@deck.gl/google-maps` | Google Maps base maps | `core` |
| `@deck.gl/arcgis` | ArcGIS base maps | `core` |
| `@deck.gl/carto` | Data from CARTO | `core`, `layers`, `aggregation-layers`, `geo-layers`, `extensions` |
| `@deck.gl/test-utils` | Tools for tests | `core` |

Most bundlers remove the code that your app does not use.

## Next steps

<div className={styles.next}>

- [Use your own data](../developer-guide/loading-data.md)<br />Load a file from a URL, or pass an array.
- [Add a street map](./using-with-map.md)<br />Put your layers on MapLibre, Mapbox, or Google Maps.
- [Try another layer](../api-reference/layers/README.md)<br />Draw arcs, paths, icons, and text.
- [Respond to clicks](../developer-guide/interactivity.md)<br />Run your own code when someone clicks a circle.

</div>
</div>
