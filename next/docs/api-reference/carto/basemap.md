# BASEMAP

[CARTO basemaps](https://carto.com/basemaps/) are available and they can be used without a token.

Ensure you follow the [Terms and Conditions](https://drive.google.com/file/d/1P7bhSE-N9iegI398QYDjKeVhnbS7-Ilk/view) when using them.

## Usage[​](#usage "Direct link to Usage")

### React[​](#react "Direct link to React")

**Important Note:** Mapbox-GL-JS v2.0 changed to a license that requires an API key for loading the library, which will prevent you from using `react-map-gl` ( a higher level library). They have an in-depth guide about it [here](https://github.com/visgl/react-map-gl/blob/v6.0.0/docs/get-started/mapbox-tokens.md).

In short, if you want to use the library without a Mapbox token, then you have two options: use a `react-map-gl` version less than 6.0 (`npm i react-map-gl@5`), or [substitute `mapbox-gl` with a fork](https://github.com/visgl/react-map-gl/blob/v6.0.0/docs/get-started/get-started.md#using-with-a-mapbox-gl-fork).

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers @deck.gl/carto
```

```
import {Map} from 'react-map-gl/maplibre';

import {DeckGL} from '@deck.gl/react/maplibre';

import {ScatterplotLayer} from '@deck.gl/react/layers';

import {BASEMAP} from '@deck.gl/carto';



function App() {

  return (

    <Map initialViewState={INITIAL_VIEW_STATE} mapStyle={BASEMAP.POSITRON}>

      <DeckGL>

        <ScatterplotLayer id="points" data={DATA} getPosition={d => d.position} />

      </DeckGL>

    </Map>

  );

}
```

### Standalone[​](#standalone "Direct link to Standalone")

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/carto@^10.0.0/dist.min.js"></script>



<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/mesh-layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/geo-layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/extensions@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/carto@^10.0.0/dist.min.js"></script>



<!-- basemap provider -->

<script src="https://unpkg.com/maplibre-gl@^5.0.0/dist/maplibre-gl.js"></script>

<link href="https://unpkg.com/maplibre-gl@^5.0.0/dist/maplibre-gl.css" rel="stylesheet" />
```

```
const map = new maplibregl.Map({

  container: 'map',

  style: deck.carto.BASEMAP.POSITRON,

  interactive: false

})

const deckgl = new deck.DeckGL({

  canvas: 'deck-canvas',

  initialViewState: {

    latitude: 0,

    longitude: 0,

    zoom: 1

  },

  onViewStateChange: ({viewState}) => {

    const {longitude, latitude, ...rest} = viewState;

    map.jumpTo({center: [longitude, latitude], ...rest});

  },

  controller: true

});
```

## Supported basemaps[​](#supported-basemaps "Direct link to Supported basemaps")

There are several basemaps available today:

* POSITRON
* DARK_MATTER
* VOYAGER
* POSITRON_NOLABELS
* DARK_MATTER_NOLABELS
* VOYAGER_NOLABELS

| NAME                 | PREVIEW                                                                          | STYLE URL                                                                   |
| -------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| POSITRON             | ![](https://carto.com/help/images/building-maps/basemaps/positron_labels.png)    | <https://basemaps.cartocdn.com/gl/positron-gl-style/style.json>             |
| DARK_MATTER          | ![](https://carto.com/help/images/building-maps/basemaps/dark_labels.png)        | <https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json>          |
| VOYAGER              | ![](https://carto.com/help/images/building-maps/basemaps/voyager_labels.png)     | <https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json>              |
| POSITRON_NOLABELS    | ![](https://carto.com/help/images/building-maps/basemaps/positron_no_labels.png) | <https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json>    |
| DARK_MATTER_NOLABELS | ![](https://carto.com/help/images/building-maps/basemaps/dark_no_labels.png)     | <https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json> |
| VOYAGER_NOLABELS     | ![](https://carto.com/help/images/building-maps/basemaps/voyager_no_labels.png)  | <https://basemaps.cartocdn.com/gl/voyager-nolabels-gl-style/style.json>     |
