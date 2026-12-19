This is a minimal standalone version of the Old Maps (BitmapLayer) example
on [deck.gl](http://deck.gl) website.

### Usage

Copy the content of this folder to your project. 

```bash
# install dependencies
npm install
# or
yarn
# bundle and serve the app with vite
npm start
```

Zoom out to see the map pins. Select a pin to pause the tour and fly to its historical map.

### Data source

The scanned historical maps are georeferenced by the community on [Map Warper](https://mapwarper.net). Each warped map was downloaded once as a Web Mercator image and is hosted in [deck.gl-data](https://github.com/visgl/deck.gl-data/tree/master/examples/old-maps), then placed on the basemap with the map's bounding box. The Peking (1914) map was re-warped from its Map Warper control points with an affine fit, since they only cover a strip down the middle of the scan and Map Warper's curved warp bends its edges. The Central Edo (1858) map only has a few control points, bunched together near Zōjō-ji, so it was re-warped from new control points placed on landmarks that survive today. The original sources of the scans are unknown.

To use your own images, check out
the [documentation of BitmapLayer](../../../docs/api-reference/layers/bitmap-layer.md).

### Basemap

The basemap in this example is a sepia recolouring of [OpenFreeMap](https://openfreemap.org)'s Positron style, hosted in [deck.gl-data](https://github.com/visgl/deck.gl-data/tree/master/examples/old-maps). Its tiles are served by OpenFreeMap, which needs no API key. To use an alternative base map solution, visit [this guide](https://deck.gl/docs/get-started/using-with-map#using-other-basemap-services)
