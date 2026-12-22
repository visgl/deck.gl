# LightingEffect

The `LightingEffect` applies ambient, point and directional lighting to layers which support material property.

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

## Constructor[​](#constructor "Direct link to Constructor")

```
new LightingEffect({light0, light1, light2, /* ... */});
```

Parameters:

* `lights`(object) - a collection of light sources. Keys can be any arbitrary name and values.

## Members[​](#members "Direct link to Members")

### Light Sources[​](#light-sources "Direct link to Light Sources")

#### `ambientLight` (AmbientLight, optional)[​](#ambientlight "Direct link to ambientlight")

An [AmbientLight](https://deck.gl/next/docs/api-reference/core/ambient-light.md) source which illuminates all the objects equally.

* Default: ambient light source with color = `[255, 255, 255]` and intensity = `1.0`

#### `directionalLights` (DirectionalLight\[], optional)[​](#directionallights "Direct link to directionallights")

Array of [DirectionalLight](https://deck.gl/next/docs/api-reference/core/directional-light.md) source which emits from a specific directions.

* Default: two directional light sources

| Light Source | Color            | Intensity | Direction     | castShadows |
| ------------ | ---------------- | --------- | ------------- | ----------- |
| 1            | \[255, 255, 255] | 1.0       | \[-1, -3, -1] | false       |
| 2            | \[255, 255, 255] | 0.9       | \[1, 8, -2.5] | false       |

#### `pointLights` (PointLight\[], optional)[​](#pointlights "Direct link to pointlights")

Array of [PointLight](https://deck.gl/next/docs/api-reference/core/point-light.md) source which emits from a point in all directions.

* Default: `[]`

## Shadows[​](#shadows "Direct link to Shadows")

Set [`castShadows`](https://deck.gl/next/docs/api-reference/core/directional-light.md#castshadows) on a `DirectionalLight` or `SunLight` to render soft, cascaded shadows for it with luma.gl's `ShadowMapRenderer`, on WebGPU and WebGL2. See the [Shadows](https://deck.gl/next/docs/developer-guide/shadows.md) guide.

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

```
new LightingEffect({

  ambient: new AmbientLight({intensity: 0.4}),

  sun: new DirectionalLight({direction: [1, -0.5, -1], castShadows: true})

});
```

* Up to 4 lights can cast shadows at once. Further casting lights are ignored with a warning.
* Shadows tint the final color toward `shadowColor`, a normalized RGBA color with default `[0, 0, 0, 200 / 255]`. Inside a shadow, the tint also darkens the other lights and the ambient light.
* A layer with `shadowEnabled: false` receives shadows but does not cast them.
* Shadows are fitted to the first viewport. Other views and repeated world copies use the same shadow maps, and are lit outside them.
* In interleaved mode with a base map, each layer group renders its own shadow maps, so a layer only receives shadows cast by layers in its own group.

## Remarks[​](#remarks "Direct link to Remarks")

* Only one ambient light is supported.
* Point light position uses the same coordinate system as view state.

## Source[​](#source "Direct link to Source")

[/modules/core/src/effects/lighting/lighting-effect.ts](https://github.com/visgl/deck.gl/tree/master/modules/core/src/effects/lighting/lighting-effect.ts)
