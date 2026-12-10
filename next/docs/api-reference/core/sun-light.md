# SunLight (Experimental)

SunLight is a directional light source simulating the sun. Sun position calculations are based on [article](http://aa.quae.nl/en/reken/zonpositie.html) and inspired by [SunCalc](https://www.npmjs.com/package/suncalc).

## Usage[​](#usage "Direct link to Usage")

Create a sun light source.

```
import {_SunLight as SunLight} from '@deck.gl/core';



new SunLight({

  timestamp: 1554927200000, 

  color: [255, 0, 0], // [1, 0, 0] with Deck normalizedColors enabled

  intensity: 1

});
```

## constructor[​](#constructor "Direct link to constructor")

The constructor for the `SunLight` class. Use this to create a new `SunLight`.

```
const sunLight = new SunLight({timestamp, color, intensity, castShadows});
```

## Options[​](#options "Direct link to Options")

#### `timestamp` (number | Date)[​](#timestamp "Direct link to timestamp")

The time at which to position the sun, as a `Date` or a Unix timestamp in milliseconds.

#### `color` (number\[3], optional)[​](#color "Direct link to color")

RGB color of the light. Custom RGB arrays use 0–1 channels when Deck’s [`normalizedColors`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors) is enabled and 0–255 channels otherwise.

* Default: `[255, 255, 255]`

#### `intensity` (number, optional)[​](#intensity "Direct link to intensity")

Strength of the light.

* Default: `1.0`

#### `castShadows` (boolean, optional)[​](#castshadows "Direct link to castshadows")

Whether the sun casts shadows when it is part of a [`LightingEffect`](https://deck.gl/next/docs/api-reference/core/lighting-effect.md#shadows). Shadows follow the sun direction for the current view, including on `GlobeView`. See the [Shadows](https://deck.gl/next/docs/developer-guide/shadows.md) guide.

* Default: `false`

![Three blue pillars over California on a GlobeView in the evening. Each casts a long, soft shadow toward the east-southeast, starting at its base.](/next/assets/images/sunlight-globe-6f59cede8cb8cf2e22cea58b5e9edd56.png)

#### `_shadow` (boolean, optional)[​](#_shadow "Direct link to _shadow")

Deprecated alias of `castShadows`. Removed in v11.

## Source[​](#source "Direct link to Source")

[/modules/core/src/effects/lighting/sun-light.ts](https://github.com/visgl/deck.gl/tree/master/modules/core/src/effects/lighting/sun-light.ts)
