# SunLight (Experimental)

SunLight is a directional light source simulating the sun. Sun position calculations are based on [article](http://aa.quae.nl/en/reken/zonpositie.html) and inspired by [SunCalc](https://www.npmjs.com/package/suncalc). 

## Usage 

Create a sun light source.

```js
import {_SunLight as SunLight} from '@deck.gl/core';

new SunLight({
  timestamp: 1554927200000, 
  color: [255, 0, 0], // [1, 0, 0] with Deck normalizedColors enabled
  intensity: 1
});
```

## constructor

The constructor for the `SunLight` class. Use this to create a new `SunLight`.

```js
const sunLight = new SunLight({timestamp, color, intensity, castShadows});
```

## Options

#### `timestamp` (number | Date) {#timestamp}

The time at which to position the sun, as a `Date` or a Unix timestamp in milliseconds.

#### `color` (number[3], optional) {#color}

RGB color of the light. Custom RGB arrays use 0–1 channels when Deck’s [`normalizedColors`](./deck.md#normalizedcolors) is enabled and 0–255 channels otherwise.

* Default: `[255, 255, 255]`

#### `intensity` (number, optional) {#intensity}

Strength of the light.

* Default: `1.0`

#### `castShadows` (boolean, optional) {#castshadows}

Whether the sun casts shadows when it is part of a [`LightingEffect`](./lighting-effect.md#shadows). Shadows follow the sun direction for the current view, including on `GlobeView`. See the [Shadows](../../developer-guide/shadows.md) guide.

* Default: `false`

![Three blue pillars over California on a GlobeView in the evening. Each casts a long, soft shadow toward the east-southeast, starting at its base.](/images/shadows/sunlight-globe.png)

#### `_shadow` (boolean, optional) {#_shadow}

Deprecated alias of `castShadows`. Removed in v11.

## Source

[/modules/core/src/effects/lighting/sun-light.ts](https://github.com/visgl/deck.gl/tree/10.0-release/modules/core/src/effects/lighting/sun-light.ts)
