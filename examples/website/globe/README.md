This is a minimal standalone version of the GlobeView example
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

### Globe glow

`globe-glow-layer.ts` draws the glow around the globe. To use it in another `GlobeView` app, copy the file and add the layer after the surface of the globe:

```js
layers: [earth, new GlobeGlowLayer({id: 'globe-glow'}), data]
```

The glow is brighter on the side that faces the first directional light. Without a `LightingEffect`, that is deck.gl's default light. For an even glow, use a `LightingEffect` with only an `AmbientLight`.

### Data format

Sample data is stored in [deck.gl Example Data](https://github.com/visgl/deck.gl-data/tree/master/examples/globe), showing air traffic data on selected dates collected by [The OpenSky Network](https://opensky-network.org). [Source](https://zenodo.org/record/3974209) under the Creative Commons CC-BY license.

For more information about using the GlobeView, check out the [documentation](../../../docs/api-reference/core/globe-view.md).
