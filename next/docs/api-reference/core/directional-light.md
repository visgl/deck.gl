# DirectionalLight

Create a directional light source which emits from a specific direction.A directional light can be considered "infinitely" far away (like the Sun) and does not attenuate with distance. At most 5 directional lights can be supported.

![A red box floats over a ground lit by a red and a green directional light. Both lights cast shadows, so the box has two half-strength shadows, one on each side.](/next/assets/images/two-casting-lights-b3e3d3afd86b6d697b25fa7b9aad44f8.png)

## Usage[​](#usage "Direct link to Usage")

Create a directional light source with color, intensity and direction.

```
const directionalLight= new DirectionalLight({

  color: [128, 128, 0],

  intensity: 2.0,

  direction: [0, -100, -100]

});
```

## Methods[​](#methods "Direct link to Methods")

### constructor[​](#constructor "Direct link to constructor")

The constructor for the `DirectionalLight` class. Use this to create a new `DirectionalLight`.

```
const directionalLight = new DirectionalLight({color, intensity, direction, castShadows});
```

## Options[​](#options "Direct link to Options")

#### `color` (number\[3], optional)[​](#color "Direct link to color")

RGB color of the light. Custom RGB arrays use 0–1 channels when Deck’s [`normalizedColors`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors) is enabled and 0–255 channels otherwise.

* Default: `[255, 255, 255]`

#### `intensity` (number, optional)[​](#intensity "Direct link to intensity")

Strength of the light.

* Default: `1.0`

#### `direction` (number\[3], optional)[​](#direction "Direct link to direction")

3D vector of the direction the light travels, in common space.

* Default: `[0, 0, -1]`

#### `castShadows` (boolean, optional)[​](#castshadows "Direct link to castshadows")

Whether the light casts shadows when it is part of a [`LightingEffect`](https://deck.gl/next/docs/api-reference/core/lighting-effect.md#shadows). Up to 4 lights can cast shadows at once, on WebGPU and WebGL2. See the [Shadows](https://deck.gl/next/docs/developer-guide/shadows.md) guide.

* Default: `false`

#### `_shadow` (boolean, optional)[​](#_shadow "Direct link to _shadow")

Deprecated alias of `castShadows`. Removed in v11.

## Source[​](#source "Direct link to Source")

[/modules/core/src/effects/lighting/directional-light.ts](https://github.com/visgl/deck.gl/tree/master/modules/core/src/effects/lighting/directional-light.ts)
