# Shadows

A [`LightingEffect`](https://deck.gl/next/docs/api-reference/core/lighting-effect.md) renders soft shadows for each directional light that has `castShadows: true`, on WebGL2 and WebGPU.

![Hexagon columns over San Francisco at 18:30 on 20 June. Each column casts a long, soft shadow toward the east-southeast across a light gray ground.](/next/assets/images/sunlight-city-1aa4a2534c86a743f5d5fa0476f0dbe6.png)

## Turn on shadows[​](#turn-on-shadows "Direct link to Turn on shadows")

Shadows need three things:

1. A `LightingEffect` in the deck's `effects`.
2. A [`DirectionalLight`](https://deck.gl/next/docs/api-reference/core/directional-light.md) or [`SunLight`](https://deck.gl/next/docs/api-reference/core/sun-light.md) in it with [`castShadows: true`](https://deck.gl/next/docs/api-reference/core/directional-light.md#castshadows).
3. A layer for the shadows to fall on, such as a ground polygon under extruded columns.

```
import {Deck, LightingEffect, AmbientLight, _SunLight as SunLight} from '@deck.gl/core';

import {ColumnLayer, SolidPolygonLayer} from '@deck.gl/layers';



const lightingEffect = new LightingEffect({

  ambient: new AmbientLight({intensity: 1}),

  sun: new SunLight({timestamp: Date.UTC(2024, 5, 21, 1, 30), castShadows: true})

});



new Deck({

  initialViewState: {longitude: -122.43, latitude: 37.76, zoom: 12, pitch: 50},

  controller: true,

  effects: [lightingEffect],

  layers: [

    new SolidPolygonLayer({

      id: 'ground',

      data: [[[-122.56, 37.68], [-122.32, 37.68], [-122.32, 37.84], [-122.56, 37.84]]],

      getPolygon: d => d,

      getFillColor: [220, 220, 220],

      shadowEnabled: false

    }),

    new ColumnLayer({

      id: 'columns',

      data, // [{position: [longitude, latitude], height}]

      getPosition: d => d.position,

      getElevation: d => d.height,

      radius: 250,

      extruded: true

    })

  ]

});
```

## What casts and what receives[​](#what-casts-and-what-receives "Direct link to What casts and what receives")

Every deck.gl layer casts and receives shadows by default. Set `shadowEnabled: false` on a layer to keep it receiving shadows while it casts none.

Flat ground has nothing to cast, so set `shadowEnabled: false` on ground layers. Shadow edges on a ground that also casts are hard and jagged.

A base map drawn by MapLibre, Mapbox or Google Maps does not receive shadows, because deck.gl does not draw it. Shadows of columns over a base map fall on nothing and are not visible. Add a ground layer, such as a `SolidPolygonLayer` over the area of interest, or extruded buildings that receive each other's shadows. To keep the base map visible, make the ground layer transparent with `getFillColor: [0, 0, 0, 0]`. Only the shadows on it show. In [interleaved](https://deck.gl/next/docs/developer-guide/base-maps/using-with-maplibre.md) mode, each group of layers between base map layers renders its own shadows, so a layer only receives shadows from layers in its own group.

Models a [custom layer](https://deck.gl/next/docs/developer-guide/custom-layers/writing-shaders.md) creates without the shaders from `Layer.getShaders` neither cast nor receive shadows.

## Light direction[​](#light-direction "Direct link to Light direction")

A `DirectionalLight` [`direction`](https://deck.gl/next/docs/api-reference/core/directional-light.md#direction) is the direction the light travels. In a map view, x points east, y north and z up, so `[1, -0.5, -1]` comes from above the west-northwest and casts shadows toward the east-southeast.

A [`SunLight`](https://deck.gl/next/docs/api-reference/core/sun-light.md) places the sun for its [`timestamp`](https://deck.gl/next/docs/api-reference/core/sun-light.md#timestamp), a `Date` or milliseconds since the Unix epoch. In a map view, the sun direction is the one at the center of the viewport. Pass a UTC time, for example `Date.UTC(2024, 5, 21, 1, 30)` for 18:30 in San Francisco on 20 June, which is seven hours behind UTC in summer. Long shadows come from a low sun, in the hours after sunrise and before sunset.

## Shadow color[​](#shadow-color "Direct link to Shadow color")

Shadows mix the color of a receiving pixel toward the effect's `shadowColor`, a normalized RGBA color. The alpha sets the strength of a full shadow. The default is `[0, 0, 0, 200 / 255]`.

`shadowColor` is a field, not a constructor option:

```
const lightingEffect = new LightingEffect({sun});

lightingEffect.shadowColor = [0, 0, 64 / 255, 0.5];
```

The tint applies to the final color, so inside a shadow it also darkens the other lights and the ambient light.

When it receives a new `LightingEffect` with the same `id`, a `Deck` keeps the effect it has and takes only the new effect's lights. To change `shadowColor` later, set it on the effect you passed first and call [`deck.redraw('shadowColor')`](https://deck.gl/next/docs/api-reference/core/deck.md#redraw). Without a reason, `redraw` only draws if something else changed.

[`ShadowMapEffect`](https://deck.gl/next/docs/api-reference/core/shadow-map-effect.md) takes its `shadowColor` as a constructor option instead, with a default of `[0, 0, 0, 0.6]`.

## Several lights[​](#several-lights "Direct link to Several lights")

Up to 4 lights can cast shadows at once. Further casting lights still light the scene but cast no shadows, and deck.gl logs a warning.

The shadow strength is the average over the casting lights. A point in the shadow of one of two casting lights gets half of the `shadowColor` tint, and a point in the shadow of both gets all of it. A light without `castShadows` adds no shadows and does not dilute the others.

![A red box floats over a ground lit by a red and a green light. Both lights cast, so the box has two half-strength shadows, one on each side.](/next/assets/images/two-casting-lights-b3e3d3afd86b6d697b25fa7b9aad44f8.png)

## Views[​](#views "Direct link to Views")

Shadows are fitted to the first viewport. Other views, and repeated copies of the world in a map view, use the same shadows and are fully lit outside them.

* **MapView**: supported.
* **GlobeView**: supported. Shadows follow the curve of the globe, and a `SunLight` lights each place on the globe from the sun's direction there.
* **Terrain**: a [`TerrainLayer`](https://deck.gl/next/docs/api-reference/geo-layers/terrain-layer.md) casts and receives shadows, and layers draped on it with the [`TerrainExtension`](https://deck.gl/next/docs/api-reference/extensions/terrain-extension.md) show the shadows that fall on the terrain.
* **OrbitView** and **OrthographicView**: not supported. Shadows can be missing or misplaced.

![Nine tall pillars over North America on a GlobeView at 22:00 UTC. Each casts a soft shadow toward the east, longer where the sun is lower.](/next/assets/images/sunlight-globe-wide-7c90902ee2f49c2f17b133f7abcc9811.png)

## Performance[​](#performance "Direct link to Performance")

Each frame, every layer that casts shadows is drawn again from the point of view of each casting light, several times per light to keep shadows sharp both near the camera and far from it. The cost of drawing casters grows with the number of casting lights.

To reduce it:

* Set `shadowEnabled: false` on layers whose shadows do not matter, such as ground polygons, flat layers, icons and text.
* Cast shadows from one light, and light the rest of the scene with lights that do not cast.

## ShadowMapEffect[​](#shadowmapeffect "Direct link to ShadowMapEffect")

[`ShadowMapEffect`](https://deck.gl/next/docs/api-reference/core/shadow-map-effect.md) is a separate effect that also renders cascaded shadows. Use `castShadows` unless you need what only `ShadowMapEffect` offers: a [`quality`](https://deck.gl/next/docs/api-reference/core/shadow-map-effect.md#options) preset that trades shadow resolution for cost. `ShadowMapEffect` runs only on WebGPU, for one light and one viewport, and does not follow a `SunLight`. Do not combine it with `castShadows`.
