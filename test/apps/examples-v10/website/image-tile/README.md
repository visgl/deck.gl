This is a standalone high resolution image example using Tile2DLayer and BitmapLayer, with non-geospatial coordinates
on the [deck.gl](http://deck.gl) website.

### Usage

This example uses a private proposal layer from the deck.gl checkout. Run from the repository root.

```bash
yarn
cd test/apps/examples-v10/website/image-tile
yarn
yarn start
```

### Data Source

A DeepZoom pyramid was created from a [source image](http://lroc.sese.asu.edu/posts/293).
If you have [libvips](https://github.com/libvips/libvips) installed,
you can run something from the command line like:

```bash
vips dzsave wac_nearside.tif moon.image --tile-size 512 --overlap 0
```

For more information, check out
the [documentation of Tile2DLayer](../../../../../docs/api-reference/geo-layers/tile-2d-layer.md).
