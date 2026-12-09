# LightingEffect

The `LightingEffect` applies ambient, point and directional lighting to layers which support material property.

<div style={{position:'relative',height:450}}></div>
<div style={{position:'absolute',transform:'translateY(-450px)',paddingLeft:'inherit',paddingRight:'inherit',left:0,right:0}}>
  <iframe height="450" width="100%" scrolling="no" title="deck.gl LightingEffect Demo" src="https://codepen.io/vis-gl/embed/ZZwrZz/?height=450&theme-id=light&default-tab=result" frameborder="no" allowtransparency="true" allowfullscreen="true">
    See the Pen <a href='https://codepen.io/vis-gl/pen/ZZwrZz/'>deck.gl LightingEffect Demo</a> by vis.gl
    (<a href='https://codepen.io/vis-gl'>@vis-gl</a>) on <a href='https://codepen.io'>CodePen</a>.
  </iframe>
</div>

## Constructor

```js
new LightingEffect({light0, light1, light2, ...});
```

Parameters:
* `lights`(object) - a collection of light sources. Keys can be any arbitrary name and values.

## Members

### Light Sources

#### `ambientLight` (AmbientLight, optional) {#ambientlight}

An [AmbientLight](./ambient-light.md) source which illuminates all the objects equally.

* Default: ambient light source with color = `[255, 255, 255]` and intensity = `1.0`

#### `directionalLights` (DirectionalLight[], optional) {#directionallights}

Array of [DirectionalLight](./directional-light.md) source which emits from a specific directions.

* Default: two directional light sources

| Light Source |      Color      | Intensity |   Direction  | castShadows |
|:------------:|:---------------:|:---------:|:------------:|:-----------:|
| 1            | [255, 255, 255] | 1.0       | [-1, -3, -1] |    false    |
| 2            | [255, 255, 255] | 0.9       | [1, 8, -2.5] |    false    |

#### `pointLights` (PointLight[], optional) {#pointlights}

Array of [PointLight](./point-light.md) source which emits from a point in all directions.

* Default: `[]`


## Shadows

Set [`castShadows`](./directional-light.md#castshadows) on a `DirectionalLight` or `SunLight` to render soft, cascaded shadows for it with luma.gl's `ShadowMapRenderer`, on WebGPU and WebGL2.

```js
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

## Remarks

* Only one ambient light is supported.
* Point light position uses the same coordinate system as view state.

## Source

[/modules/core/src/effects/lighting/lighting-effect.ts](https://github.com/visgl/deck.gl/tree/master/modules/core/src/effects/lighting/lighting-effect.ts)
