This is a minimal standalone version of the custom projection example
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

### Change the projection

Set the `projection` prop of `App` to an entry of `projections.ts`. To add a projection, add an entry. `crs` takes `EPSG:3857`, a [PROJ string](https://proj.org/en/stable/operations/projections/index.html) or WKT. Most other EPSG codes need their PROJ string.

`_CustomProjectionView` does not cut shapes at the edges of the map. `clip-to-projection.ts` cuts the land and the earthquake cells at the meridian opposite the middle of the map and at the northern and southern limit of each entry. For a map centered on a pole, set the limit so that it leaves out the opposite pole.

### Data format

- Land from [Natural Earth](https://www.naturalearthdata.com/), 1:110 million.
- [`earthquake-cells.json`](https://github.com/visgl/deck.gl-data/tree/master/examples/projections) counts 218,396 earthquakes of magnitude 4.5 and above between January 1979 and July 2019 in [H3](https://h3geo.org) cells of resolution 2. Source: [USGS ANSS Comprehensive Earthquake Catalog](https://earthquake.usgs.gov/data/comcat/). Each entry has a `count` and a `polygon` of `[longitude, latitude]` positions.

For more information about using the view, check out the [documentation](../../../docs/api-reference/core/custom-projection-view.md).
