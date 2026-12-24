This is a minimal standalone version of the hurricane wind example
on [deck.gl](http://deck.gl) website.

It needs a browser with WebGPU. In other browsers it draws the globe and a message.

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

### How it works

`wind-layer.ts` holds all of the GPU code. In each frame, its compute shader moves the particles and writes their trails into GPU buffers. [LineLayer](../../../docs/api-reference/layers/line-layer.md) draws those buffers directly.

### Data format

The data is in [deck.gl Example Data](https://github.com/visgl/deck.gl-data/tree/master/examples/wind/hurricane-melissa). `wind-images.bin` has one WebP image for every 3 hours from 00:00 UTC on 26 October to 00:00 UTC on 30 October 2025, when Hurricane Melissa crossed Jamaica, Cuba and the Bahamas. The images follow each other in one file, so that the page needs one request. Each image is a gray grid with one pixel for every 0.25° of longitude and latitude, starting at 90°N, 0°E. The upper half is the eastward wind and the lower half is the northward wind, 10 m above the ground. Black is -64 m/s and white is 64 m/s. The shader blends the two images around the current time.

The wind is from [NOAA GFS](https://registry.opendata.aws/noaa-gfs-bdp-pds/) (public domain). The coastlines are from [Natural Earth](https://www.naturalearthdata.com/) (public domain), simplified to about 3 km.

For more information about the globe, check out the [documentation of GlobeView](../../../docs/api-reference/core/globe-view.md).
