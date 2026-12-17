# Using Effects

Effects are part of the render pipeline that affect the visuall of all layers. Deck.gl by default uses a `LightingEffect` to render its 3D geometries. Other effects can be found in `core` and `extensions` modules. Applications may also implement the `Effect` interface to create custom effects.

The effect system is part of deck.gl's highly extensible architecture. It allows users to choose from a wide variety of features without adding excessive weight to the bundle size.

## Lighting[​](#lighting "Direct link to Lighting")

A lighting effect is a visual approximation of environment illumination based on simplified models to make rendering appear more realistic.

Light intensity

ambientLight11.0directionalLight11.0pointLight111.0pointLight200.0cameraLight00.0

material

ambient0.350.35diffuse0.60.60shininess3232specularColor#262626

```
import {

  LightingEffect,

  AmbientLight,

  DirectionalLight,

  PointLight,

  OrbitView,

  _CameraLight as CameraLight

} from '@deck.gl/core';

import {SimpleMeshLayer} from '@deck.gl/mesh-layers';

import {SphereGeometry} from '@luma.gl/engine';



const lightingEffect = new LightingEffect({

  ambientLight: new AmbientLight({intensity: 1}),

  directionalLight: new DirectionalLight({direction: [0, 0, -1], intensity: 1}),

  pointLight1: new PointLight({color: [255, 128, 0], position: [0, 0, 30], intensity: 1}),

  pointLight2: new PointLight({color: [0, 128, 255], position: [20, -20, 30], intensity: 0}),

  // Moves with the camera

  cameraLight: new CameraLight({intensity: 0})

});



const deckProps = {

  views: [new OrbitView({fov: 50})],

  initialViewState: {target: [0, 0, 0], rotationX: 30, zoom: 2.3},

  effects: [lightingEffect],

  layers: [

    new SimpleMeshLayer({

      id: 'spheres',

      coordinateSystem: 'cartesian',

      data: [{position: [-25, 0, 0]}, {position: [25, 0, 0]}],

      mesh: new SphereGeometry({radius: 20, nlat: 100, nlong: 100}),

      getPosition: d => d.position,

      getColor: [200, 200, 200],

      material: {

        ambient: 0.35,

        diffuse: 0.6,

        shininess: 32,

        specularColor: [38, 38, 38]

      }

    })

  ]

};
```

### Light Settings[​](#light-settings "Direct link to Light Settings")

A [LightingEffect](https://deck.gl/next/docs/api-reference/core/lighting-effect.md) can be instantiated with one or more light instances:

<!-- -->

* TypeScript
* React

```
import {Deck, AmbientLight, _SunLight as SunLight, LightingEffect} from '@deck.gl/core';



// create an ambient light

const ambientLight = new AmbientLight({

  color: [255, 255, 255],

  intensity: 1.0

});

// create directional light from the sun

const directionalLight = new SunLight({

  timestamp: Date.UTC(2024, 7, 1, 22),

  color: [255, 255, 255],

  intensity: 1.0,

});

// create lighting effect with light sources

const lightingEffect = new LightingEffect({ambientLight, directionalLight});



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 11,

    pitch: 45

  },

  controller: true,

  // Add lighting effect to deck

  effects: [lightingEffect]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {AmbientLight, _SunLight as SunLight, LightingEffect} from '@deck.gl/core';



// create an ambient light

const ambientLight = new AmbientLight({

  color: [255, 255, 255],

  intensity: 1.0

});

// create directional light from the sun

const directionalLight = new SunLight({

  timestamp: Date.UTC(2024, 7, 1, 22),

  color: [255, 255, 255],

  intensity: 1.0,

});

// create lighting effect with light sources

const lightingEffect = new LightingEffect({ambientLight, directionalLight});



const INITIAL_VIEW_STATE: MapViewState = {

  longitude: -122.4,

  latitude: 27.8,

  zoom: 11,

  pitch: 45

};



function App() {

  return <DeckGL

    initialViewState={INITIAL_VIEW_STATE}

    controller

    effects={[lightingEffect]}

  />;

}
```

The `lights` has all the light sources that the lighting effect uses to build the visualization. Users typically specify the following types of light sources:

* [AmbientLight](https://deck.gl/next/docs/api-reference/core/ambient-light.md)
* [PointLight](https://deck.gl/next/docs/api-reference/core/point-light.md)
* [DirectionalLight](https://deck.gl/next/docs/api-reference/core/directional-light.md)
* [CameraLight](https://deck.gl/next/docs/api-reference/core/camera-light.md)
* [SunLight](https://deck.gl/next/docs/api-reference/core/sun-light.md)

If no LightingEffect is supplied by the user, a default LightingEffect is used.

#### Shadows[​](#shadows "Direct link to Shadows")

Set [`castShadows: true`](https://deck.gl/next/docs/api-reference/core/directional-light.md#castshadows) on a `DirectionalLight` or `SunLight` to have layers cast shadows on each other, on WebGL2 and WebGPU. Shadows need a layer to fall on, since base maps do not receive them. See the [Shadows](https://deck.gl/next/docs/developer-guide/shadows.md) guide. Set `shadowEnabled: false` to stop a layer from casting shadows without preventing it from receiving them. Sublayers created with `getSubLayerProps` inherit this setting unless they override it.

SunLight

hour1616:00animate\[ ]

Shadows

warm castShadows\[ ]cool castShadows\[ ]shadowColor alpha0.780.78cube shadowEnabled\[x]

```
import {

  LightingEffect,

  AmbientLight,

  DirectionalLight,

  _SunLight as SunLight

} from '@deck.gl/core';

import {ColumnLayer, SolidPolygonLayer} from '@deck.gl/layers';

import {SimpleMeshLayer} from '@deck.gl/mesh-layers';

import {CubeGeometry} from '@luma.gl/engine';



const lightingEffect = new LightingEffect({

  ambient: new AmbientLight({intensity: 0.6}),

  // 16:00 in San Francisco

  sun: new SunLight({timestamp: Date.UTC(2024, 5, 20, 23, 0), castShadows: true}),

  warm: new DirectionalLight({

    color: [255, 190, 130],

    intensity: 0.4,

    direction: [-1, -1, -1],

    castShadows: false

  }),

  cool: new DirectionalLight({

    color: [130, 170, 255],

    intensity: 0.4,

    direction: [1, -1, -0.8],

    castShadows: false

  })

});

// A field, not a constructor option

lightingEffect.shadowColor = [0, 0, 0, 0.78];



const layerProps = {coordinateSystem: 'meter-offsets', coordinateOrigin: [-122.42, 37.77]};



const deckProps = {

  effects: [lightingEffect],

  layers: [

    // Receives shadows. With shadowEnabled: false it does not cast them.

    new SolidPolygonLayer({

      ...layerProps,

      id: 'ground',

      data: [[[-300, -300], [300, -300], [300, 300], [-300, 300]]],

      getPolygon: d => d,

      getFillColor: [230, 230, 230],

      shadowEnabled: false

    }),

    new ColumnLayer({

      ...layerProps,

      id: 'pillars',

      data: pillars, // [{position: [x, y], height}] in meters

      getPosition: d => d.position,

      getElevation: d => d.height,

      radius: 18,

      extruded: true,

      getFillColor: [80, 140, 220]

    }),

    new SimpleMeshLayer({

      ...layerProps,

      id: 'cube',

      data: [0],

      mesh: new CubeGeometry(),

      sizeScale: 25,

      getPosition: d => [60, -60, 160],

      getColor: [230, 80, 60],

      shadowEnabled: true

    })

  ]

};
```

### Material Settings[​](#material-settings "Direct link to Material Settings")

Lighting is only applied to 2.5D (e.g. extruded `HexagonLayer` or `PolygonLayer`) or 3D (e.g. `PointCloudLayer`, `SimpleMeshLayer`) layers. Most of these layers support a `material` prop that defines how the layer interacts with the global lighting.

A material is a plain JavaScript object with the following fields:

* `ambient` (number) Between 0-1. Default `0.35`.
* `diffuse` (number) Between 0-1. Default `0.6`.
* `shininess` (number) Larger than 0. Default `32`.
* `specularColor` (number\[3]) RGB color of the highlights, each channel in 0-255 range. Default `[38.25, 38.25, 38.25]`.

Setting a material property to the value `true` will set all properties to their defaults.

```
new GeoJsonLayer({

  id: 'geojson-layer',

  data: '/path/to/data.geo.json',

  // lighting only applies to extruded polygons

  extruded: true,

  getElevation: f => f.properties.height,

  material: {

    ambient: 0.8,

    specularColor: [77, 26, 51]

  }

});
```

Some layers, such as `ScenegraphLayer` and `Tile3DLayer`, uses materials defined inside the glTF format. Refer to the documentation of each layer to see what settings are supported.

## Post-Processing[​](#post-processing "Direct link to Post-Processing")

The post-processing effect applies screen space pixel manipulation effects to the deck.gl canvas.

[deck.gl PostProcessEffect Demo](https://codepen.io/vis-gl/embed/YbRGvv/?height=450\&theme-id=light\&default-tab=result)

*Interactive demo of PostProcessEffect*

`@luma.gl/engine/effects` exports ready-to-use fullscreen effect definitions. Deck supplies scene color and, on WebGPU, [scene depth](https://deck.gl/next/docs/api-reference/core/post-process-effect.md#scene-depth-on-webgpu). Pass any other required textures, such as motion vectors, in `bindings`.

* JavaScript
* TypeScript
* React

```
import {brightnessContrastEffect} from '@luma.gl/engine/effects';

import {Deck, PostProcessEffect} from '@deck.gl/core';



const postProcessEffect = new PostProcessEffect(brightnessContrastEffect, {

  uniforms: {brightnessContrast: {brightness: 1.0, contrast: 1.0}}

});



const deckInstance = new Deck({

  initialViewState: {

    longitude: -122.4,

    latitude: 37.8,

    zoom: 11

  },

  controller: true,

  // add post-processing effect to deck

  effects: [postProcessEffect]

});
```

```
import {brightnessContrastEffect} from '@luma.gl/engine/effects';

import {Deck, PostProcessEffect} from '@deck.gl/core';



const postProcessEffect = new PostProcessEffect(brightnessContrastEffect, {

  uniforms: {brightnessContrast: {brightness: 1.0, contrast: 1.0}}

});



const deckInstance = new Deck({

  // ...

  effects: [postProcessEffect]

});
```

```
import React from 'react';

import {DeckGL} from '@deck.gl/react';

import {brightnessContrastEffect} from '@luma.gl/engine/effects';

import {PostProcessEffect} from '@deck.gl/core';



const postProcessEffect = new PostProcessEffect(brightnessContrastEffect, {

  uniforms: {brightnessContrast: {brightness: 1.0, contrast: 1.0}}

});



function App() {

  return <DeckGL

    // ...

    effects={[postProcessEffect]}

  />;

}
```
