# IconLayer

![webgpu](https://img.shields.io/badge/webgpu-supported-blue.svg?style=flat-square)

<!-- -->

Edit on Codepen

The `IconLayer` renders raster icons at given coordinates.

There are two approaches to load icons. You can pre-generated a sprite image (`iconAtlas`), which packs all your icons into one layout, and a JSON descriptor (`iconMapping`), which describes the position and size of each icon in the `iconAtlas`. You can create sprite images with tools such as [TexturePacker](https://www.codeandweb.com/texturepacker) or [SpriteSheet.dev](https://spritesheet.dev). This is the most efficient way to load icons.

It is also possible to ask `IconLayer` to generate `iconAtlas` dynamically. This is slower but might be useful in certain use cases.

## Example: pre-packed iconAtlas[​](#example-pre-packed-iconatlas "Direct link to Example: pre-packed iconAtlas")

<!-- -->

* Classic accessors
* Arrow inputs

- JavaScript
- TypeScript
- React

```
import {Deck} from '@deck.gl/core';

import {IconLayer} from '@deck.gl/layers';



const layer = new IconLayer({

  id: 'IconLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart-stations.json',

  getColor: d => [Math.sqrt(d.exits), 140, 0],

  getIcon: d => 'marker',

  getPosition: d => d.coordinates,

  getSize: 40,

  iconAtlas: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.png',

  iconMapping: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.json',

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}) => object && object.name,

  layers: [layer]

});
```

```
import {Deck, PickingInfo} from '@deck.gl/core';

import {IconLayer} from '@deck.gl/layers';



type BartStation = {

  name: string;

  entries: number;

  exits: number;

  coordinates: [longitude: number, latitude: number];

};



const layer = new IconLayer<BartStation>({

  id: 'IconLayer',

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart-stations.json',

  getColor: (d: BartStation) => [Math.sqrt(d.exits), 140, 0],

  getIcon: (d: BartStation) => 'marker',

  getPosition: (d: BartStation) => d.coordinates,

  getSize: 40,

  iconAtlas: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.png',

  iconMapping: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.json',

  pickable: true

});



new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.74,

    zoom: 11

  },

  controller: true,

  getTooltip: ({object}: PickingInfo<BartStation>) => object && object.name,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {IconLayer} from '@deck.gl/react/layers';

import type {PickingInfo} from '@deck.gl/core';



type BartStation = {

  name: string;

  entries: number;

  exits: number;

  coordinates: [longitude: number, latitude: number];

};



function App() {

  return (

    <DeckGL

      initialViewState={{

        longitude: -122.4,

        latitude: 37.74,

        zoom: 11

      }}

      controller

      getTooltip={({object}: PickingInfo<BartStation>) => object && object.name}

    >

      <IconLayer<BartStation>

        id="IconLayer"

        data="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart-stations.json"

        getColor={(d: BartStation) => [Math.sqrt(d.exits), 140, 0]}

        getIcon={(d: BartStation) => 'marker'}

        getPosition={(d: BartStation) => d.coordinates}

        getSize={40}

        iconAtlas="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.png"

        iconMapping="https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.json"

        pickable

      />

    </DeckGL>

  );

}
```

```
import {Field, FixedSizeList, Float32, vectorFromArray} from 'apache-arrow';

import {IconLayer} from '@deck.gl/layers';



const positionType = new FixedSizeList(2, new Field('value', new Float32()));

const positions = vectorFromArray([[-122.4, 37.74]], positionType);



const layer = new IconLayer({

  data: [{icon: 'marker'}],

  getPosition: positions,

  getIcon: row => row.icon,

  iconAtlas: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.png',

  iconMapping: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/icon-atlas.json',

  getSize: 40

});
```

See [Using with Arrow](https://deck.gl/next/docs/developer-guide/using-with-arrow.md) for column layouts and mixed inputs.

## Example: auto packing iconAtlas[​](#example-auto-packing-iconatlas "Direct link to Example: auto packing iconAtlas")

In some use cases, it is not possible to know the icons that will be used. Instead, each icon needs to be fetched from a programmatically generated URL at runtime. For example, if you want to visualize avatars of github contributors for a project on a map, it is not convenient for you to generate the `iconAtlas` with all the contributors' avatars. In this case, you can follow this example. Auto packing icons is less efficient than pre-packed.

* JavaScript
* TypeScript
* React

```
import {Deck, OrthographicView} from '@deck.gl/core';

import {IconLayer} from '@deck.gl/layers';

import {Octokit} from '@octokit/rest';

const octokit = new Octokit();



const layer = new IconLayer({

  id: 'IconLayer',

  data: octokit.repos

    .listContributors({owner: 'visgl', repo: 'deck.gl'})

    .then(response => response.data),

  getIcon: d => ({

    url: d.avatar_url,

    width: 128,

    height: 128

  }),

  getPosition: (d, {index}) => [index * 100, Math.sqrt(d.contributions) * 10, 0],

  getSize: 40,

  pickable: true

});



new Deck({

  views: new OrthographicView(),

  initialViewState: {

    target: [0, 0, 0],

    zoom: 0

  },

  controller: true,

  getTooltip: ({object}) => object && `${object.login}`,

  layers: [layer]

});
```

```
import {Deck, OrthographicView, PickingInfo} from '@deck.gl/core';

import {IconLayer} from '@deck.gl/layers';

import {Octokit} from '@octokit/rest';

const octokit = new Octokit();



// https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28#list-repository-contributors

type User = {

  id: number;

  login: string;

  avatar_url: string;

  contributions: number;

};



const layer = new IconLayer<User>({

  id: 'IconLayer',

  data: octokit.repos

    .listContributors({owner: 'visgl', repo: 'deck.gl'})

    .then(response => response.data as User[]),

  getIcon: (d: User) => ({

    url: d.avatar_url,

    width: 128,

    height: 128

  }),

  getPosition: (d: User, {index}) => [index * 100, Math.sqrt(d.contributions) * 10, 0],

  getSize: 40,

  pickable: true

});



new Deck({

  views: new OrthographicView(),

  initialViewState: {

    target: [0, 0, 0],

    zoom: 0

  },

  controller: true,

  getTooltip: ({object}: PickingInfo<User>) => object && `${object.login}`,

  layers: [layer]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {IconLayer} from '@deck.gl/react/layers';

import {OrthographicView} from '@deck.gl/core';

import type {PickingInfo} from '@deck.gl/core';

import {Octokit} from '@octokit/rest';

const octokit = new Octokit();



// https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28#list-repository-contributors

type User = {

  id: number;

  login: string;

  avatar_url: string;

  contributions: number;

};



const CONTRIBUTORS = octokit.repos

  .listContributors({owner: 'visgl', repo: 'deck.gl'})

  .then(response => response.data as User[]);



function App() {

  return (

    <DeckGL

      views={new OrthographicView()}

      initialViewState={{

        target: [0, 0, 0],

        zoom: 0

      }}

      controller

      getTooltip={({object}: PickingInfo<User>) => object && `${object.login}`}

    >

      <IconLayer<User>

        id="IconLayer"

        data={CONTRIBUTORS}

        getIcon={(d: User) => ({

          url: d.avatar_url,

          width: 128,

          height: 128

        })}

        getPosition={(d: User, {index}) => [index * 100, Math.sqrt(d.contributions) * 10, 0]}

        getSize={40}

        pickable

      />

    </DeckGL>

  );

}
```

## Installation[​](#installation "Direct link to Installation")

To install the dependencies from NPM:

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers
```

```
import {IconLayer} from '@deck.gl/layers';

import type {IconLayerProps} from '@deck.gl/layers';



new IconLayer<DataT>(...props: IconLayerProps<DataT>[]);
```

To use pre-bundled scripts:

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>
```

```
new deck.IconLayer({});
```

## Properties[​](#properties "Direct link to Properties")

Inherits from all [Base Layer](https://deck.gl/next/docs/api-reference/core/layer.md) properties.

#### `iconAtlas` (string | Texture | Image | ImageData | HTMLCanvasElement | HTMLVideoElement | ImageBitmap | Promise | object, optional)[​](#iconatlas "Direct link to iconatlas")

A pre-packed image that contains all icons.

* If a string is supplied, it is interpreted as a URL or a [Data URL](https://developer.mozilla.org/en-US/docs/Web/HTTP/Basics_of_HTTP/Data_URIs).

* One of the following, or a Promise that resolves to one of the following:

  <!-- -->

  * One of the valid [pixel sources for WebGL2 texture](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texImage2D)
  * A luma.gl [Texture](https://luma.gl/docs/api-reference/core/resources/texture/) instance
  * A plain object that can be passed to the `Texture` constructor, e.g. `{width: <number>, height: <number>, data: <Uint8Array>}`. Note that whenever this object shallowly changes, a new texture will be created.

The image data will be converted to a [Texture](https://luma.gl/docs/api-reference/core/resources/texture) object. See `textureParameters` prop for advanced customization.

If you go with pre-packed strategy, this prop is required.

If you choose to use auto packing, this prop should be left empty.

#### `iconMapping` (object | string, optional)[​](#iconmapping "Direct link to iconmapping")

Icon names mapped to icon definitions, or the URL of a JSON mapping file. The default fetch implementation parses mapping URLs as JSON independently of the layer’s data loaders. Each icon is defined with the following values:

* `x` (number, required): x position of icon on the atlas image
* `y` (number, required): y position of icon on the atlas image
* `width` (number, required): width of icon on the atlas image
* `height` (number, required): height of icon on the atlas image
* `anchorX` (number, optional): horizontal position of icon anchor. Default: half width.
* `anchorY` (number, optional): vertical position of icon anchor. Default: half height.
* `mask` (boolean, optional): whether icon is treated as a transparency mask. If `true`, user defined color is applied. If `false`, pixel color from the image is applied. User still can specify the opacity through getColor. Default: `false`

If you go with pre-packed strategy, this prop is required.

If you choose to use auto packing, this prop should be left empty.

#### `sizeScale` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#sizescale "Direct link to sizescale")

* Default: `1`

Icon size multiplier.

#### `sizeBasis` (string, optional)[​](#sizebasis "Direct link to sizebasis")

* Default: 'height'

Determines which dimension the size controls when scaling the icon. Valid values:

'height': The icon size controls the height of the icon (default).

'width': The icon size controls the width of the icon.

This affects how the icon is scaled to maintain its aspect ratio based on the chosen size basis.

#### `sizeUnits` (string, optional)[​](#sizeunits "Direct link to sizeunits")

* Default: `pixels`

The units of the size, one of `'meters'`, `'common'`, and `'pixels'`. See [unit system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md#supported-units).

#### `sizeMinPixels` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#sizeminpixels "Direct link to sizeminpixels")

* Default: `0`

The minimum size in pixels. When using non-pixel `sizeUnits`, this prop can be used to prevent the icon from getting too small when zoomed out.

#### `sizeMaxPixels` (number, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#sizemaxpixels "Direct link to sizemaxpixels")

* Default: `Number.MAX_SAFE_INTEGER`

The maximum size in pixels. When using non-pixel `sizeUnits`, this prop can be used to prevent the icon from getting too big when zoomed in.

#### `billboard` (boolean, optional)[​](#billboard "Direct link to billboard")

* Default: `true`

If `true`, the icon always faces camera. Otherwise the icon faces up (z).

#### `alphaCutoff` (number, optional)[​](#alphacutoff "Direct link to alphacutoff")

* Default: `0.05`

Discard pixels whose opacity is below this threshold. A discarded pixel would create a "hole" in the icon that is not considered part of the object. This is useful for customizing picking behavior, e.g. setting `alphaCutoff: 0, autoHighlight` will highlight an object whenever the cursor moves into its bounding box, instead of over the visible pixels.

#### `loadOptions` (object, optional)[​](#loadoptions "Direct link to loadoptions")

On top of the [default options](https://deck.gl/next/docs/api-reference/core/layer.md#loadoptions), also accepts options for the following loaders:

* [ImageLoader](https://loaders.gl/docs/modules/images/api-reference/image-loader) if the `iconAtlas` prop is an URL, or if `getIcon` returns URLs for auto-packing

#### `textureParameters` (object)[​](#textureparameters "Direct link to textureparameters")

Customize the [texture parameters](https://luma.gl/docs/api-reference/core/resources/sampler#samplerprops).

If not specified, the layer uses the following defaults to create a linearly smoothed texture from `iconAtlas`:

```
{

  minFilter: 'linear',

  magFilter: 'linear',

  mipmapFilter: 'linear',

  addressModeU: 'clamp-to-edge',

  addressModeV: 'clamp-to-edge'

}
```

### Data Accessors[​](#data-accessors "Direct link to Data Accessors")

Arrow inputs follow the shared [column requirements and limitations](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#limitations).

#### `getIcon` ([Accessor\<string>](https://deck.gl/next/docs/developer-guide/using-layers.md#accessors), optional)[​](#geticon "Direct link to geticon")

* Default: `d => d.icon`

Method called to retrieve the icon name of each object, returns string or object.

If you go with pre-packed strategy, then `getIcon` should return a string representing name of the icon, used to retrieve icon definition from given `iconMapping`.

If you choose to use auto packing, then `getIcon` should return an object which contains the following properties.

* `url` (string, required): url to fetch the icon
* `height` (number, required): max height of icon
* `width` (number, required): max width of icon
* `id`: (string, optional): unique identifier of the icon, fall back to `url` if not specified
* `anchorX`, `anchorY`, `mask` are the same as mentioned in `iconMapping`

`IconLayer` uses `id` (fallback to `url`) to dedupe icons. For icons with the same id, even if their sizes differ, `IconLayer` will only define one icon according to the first occurrence and ignore the rest of them. Vice versa, for icons with different ids, even if `url`s are the same, the image will be fetched again to create a new definition with different size, anchor, etc.

The image loaded from `url` is always resized to fit the box defined by `[width, height]` while preserving its aspect ratio.

#### `getPosition` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getposition "Direct link to getposition")

* Default: `d => d.position`

Method called to retrieve the position of each object, returns `[lng, lat, z]`.

An Arrow vector supplies one value per object. See [position columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#positions-and-other-vectors) for requirements.

#### `getSize` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getsize "Direct link to getsize")

* Default: `1`

The size of each object, in units specified by `sizeUnits` (default pixels). By default the size controls the height of the object, this can be changed with the sizeBasis property.

* If a number is provided, it is used as the size for all objects.
* If a function is provided, it is called on each object to retrieve its size.

An Arrow vector supplies one value per object. See [scalar columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#scalars) for requirements.

On top-level layers, Deck's [`normalizedColors`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors) option interprets plain-array color constants and callback results as 0–1 channels. Built-in defaults, typed arrays, binary inputs, and Arrow color columns retain their encoding.

#### `getColor` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getcolor "Direct link to getcolor")

* Default: `[0, 0, 0, 255]`

For arrays and callback results, the rgba color is in the format of `[r, g, b, [a]]`. Each channel is a number between 0-255 and `a` is 255 if not supplied.

* If an array is provided, it is used as the color for all objects.
* If a function is provided, it is called on each object to retrieve its color.
* If `mask` = false, only the alpha component will be used to control the opacity of the icon.

An Arrow vector supplies one value per object. See [color columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#colors) for requirements.

#### `getAngle` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getangle "Direct link to getangle")

* Default: `0`

The rotating angle of each object, in degrees.

* If a number is provided, it is used as the angle for all objects.
* If a function is provided, it is called on each object to retrieve its angle.

An Arrow vector supplies one value per object. See [scalar columns](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#scalars) for requirements.

#### `getPixelOffset` (constant | Accessor | arrow.Vector, optional) ![transition-enabled](https://img.shields.io/badge/transition-enabled-green.svg?style=flat-square%22)[​](#getpixeloffset "Direct link to getpixeloffset")

* Default: `[0, 0]`

Screen space offset relative to the `coordinates` in pixel unit.

* If an array is provided, it is used as the offset for all objects.
* If a function is provided, it is called on each object to retrieve its offset.

### Callbacks[​](#callbacks "Direct link to Callbacks")

* If an Arrow vector is provided, each row supplies a numeric fixed-size list matching the accessor’s dimensions.

#### `onIconError` (Function)[​](#oniconerror "Direct link to oniconerror")

* Default: `null`

Only used when using auto-packing. If the attempt to fetch an icon returned by `getIcon` fails, this callback is called with the following arguments:

* `event` (object)

  <!-- -->

  * `url` (string) - the URL that was trying to fetch
  * `loadOptions` (object) - the load options used for the fetch
  * `source` (object) - the original data object that requested this icon
  * `sourceIndex` (object) - the index of the original data object that requested this icon
  * `error` (Error)

## Use binary attributes[​](#use-binary-attributes "Direct link to Use binary attributes")

This section is about the special requirements when [supplying attributes directly](https://deck.gl/next/docs/developer-guide/performance.md#supply-attributes-directly) to an `IconLayer`.

If `data.attributes.getIcon` is supplied, since its value can only be a typed array, `iconMapping` can only use integers as keys.

## Remarks[​](#remarks "Direct link to Remarks")

* Provide one `data` row per icon so `getIcon` can select it in either atlas mode.
* If varying attributes exceed the WebGPU device's vertex buffer limit, use constant accessors for styling values shared by all icons.

## GPUVector inputs 🧪[​](#gpuvector-inputs-unstable "Direct link to GPUVector inputs 🧪")

> GPU buffer layouts are internal to layer implementations and can change in future releases.

GPUVector props let applications supply caller-owned GPU buffers to the rendering path. This is particularly useful when applications compute rendering attributes on the GPU.

* `positions` – `float32x3` – Positions in XYZ order.
* `sizes` – `float32`
* `colors` – `unorm8x4` – Packed RGBA colors.
* `angles` – `float32`
* `pixelOffsets` – `float32x2` – Pixel offsets in XY order.

Notes:

* Supply one value per rendered instance, in instance order.
* See [Direct GPUVector inputs](https://deck.gl/next/docs/developer-guide/using-with-arrow.md#direct-gpuvector-inputs) for ownership, chunk alignment, and preprocessing requirements.

## Source[​](#source "Direct link to Source")

[modules/layers/src/icon-layer](https://github.com/visgl/deck.gl/tree/master/modules/layers/src/icon-layer)
