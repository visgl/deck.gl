This is a minimal standalone version of the GeoJsonLayer (Polygons) example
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

### Time of day

The slider sets the `timestamp` of a [SunLight](../../../docs/api-reference/core/sun-light.md) that casts [shadows](../../../docs/developer-guide/shadows.md). Times are local to Vancouver, on 1 August 2019. To use another place or date, change `getTimestamp`, `formatTime` and `TIME_RANGE` in `app.tsx`, and keep the range within daylight hours.

### Data format

Sample data is stored in [deck.gl Example Data](https://github.com/visgl/deck.gl-data/tree/master/examples/geojson), showing the property values of Vancouver. [Source](http://data.vancouver.ca/)

To use your own data, check out
the [documentation of GeoJsonLayer](../../../docs/api-reference/layers/geojson-layer.md).

### Basemap

The basemap in this example is provided by [OpenFreeMap](https://openfreemap.org/). To use an alternative base map solution, visit [this guide](https://deck.gl/docs/get-started/using-with-map#using-other-basemap-services)
