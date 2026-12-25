# PostProcessEffect

The `PostProcessEffect` applies screen space pixel manipulation effects to deck.gl layers.

<div style={{position:'relative',height:450}}></div>
<div style={{position:'absolute',transform:'translateY(-450px)',paddingLeft:'inherit',paddingRight:'inherit',left:0,right:0}}>
  <iframe height="450" width="100%" scrolling="no" title="deck.gl PostProcessEffect Demo" src="https://codepen.io/vis-gl/embed/YbRGvv/?height=450&theme-id=light&default-tab=result" frameborder="no" allowtransparency="true" allowfullscreen="true">
    See the Pen <a href='https://codepen.io/vis-gl/pen/YbRGvv/'>deck.gl PostProcessEffect Demo</a> by vis.gl
    (<a href='https://codepen.io/vis-gl'>@vis-gl</a>) on <a href='https://codepen.io'>CodePen</a>.
  </iframe>
</div>

## Constructor

```js
new PostProcessEffect(definition, options);
```

- `definition` is a luma.gl `EffectDefinition`. Import a built-in definition from `@luma.gl/engine/effects` or declare its fullscreen passes and resources.
- `options.uniforms` supplies per-frame values grouped by shader module name.
- `options.bindings` supplies any external textures or buffers required by the effect. Deck supplies the scene color as the source texture.
- `options.resetHistory` resets persistent targets before rendering. Set it back to `false` after the frame to let history accumulate again.

Call `setProps(options)` to replace the per-frame inputs. WebGPU requires WGSL for the effect’s fullscreen passes. Dual-backend effects such as `zoomBlurEffect` and `vignetteEffect` run on WebGPU and WebGL.

### Scene depth on WebGPU

Deck automatically binds the scene's depth attachment to passes that declare a `depthTexture` binding. Every effect in the chain receives the same scene depth, even after earlier effects change the color. For a single perspective viewport, Deck also fills in `nearPlane` and `farPlane` when the depth-sampling module declares both uniforms. Explicit uniform values and an explicit `bindings.depthTexture` take precedence.

```js
import {ssaoEffect} from '@luma.gl/engine/effects';
import {PostProcessEffect} from '@deck.gl/core';

const ambientOcclusion = new PostProcessEffect(ssaoEffect);
```

luma.gl's default SSAO reconstructs normals from depth. The depth attachment contains depth written by Deck's layers. An external basemap or layers that disable depth writes do not contribute depth. For camera-dependent effects with multiple viewports or an orthographic camera, use a compatible effect and supply the camera uniforms it requires.

## Example

```js
import {brightnessContrastEffect} from '@luma.gl/engine/effects';
import {PostProcessEffect} from '@deck.gl/core';

const postProcessEffect = new PostProcessEffect(brightnessContrastEffect, {
  uniforms: {brightnessContrast: {brightness: 1.0, contrast: 1.0}}
});

const deckgl = new Deck({
  canvas: 'my-deck-canvas',
  initialViewState,
  controller: true,
  // add effect to deck
  effects: [postProcessEffect],
  layers: [new GeoJsonLayer({
    // ...
  })]
});
```

## Remarks

### Antialiasing

Adding a post-processing effect redirects layer rendering into an offscreen framebuffer, which is not multisampled. Layers whose edges depend on the canvas' MSAA — including [PathLayer](../layers/path-layer.md), [LineLayer](../layers/line-layer.md), [ArcLayer](../layers/arc-layer.md), and [PointCloudLayer](../layers/point-cloud-layer.md) — therefore render with hard, aliased edges once any effect is added, even though the canvas itself was created with `antialias: true`. See [#10404](https://github.com/visgl/deck.gl/issues/10404).

Set `antialiasing: true` on those layers to have them compute edge coverage in the shader instead. On composite layers the prop is named `lineAntialiasing` ([GeoJsonLayer](../layers/geojson-layer.md#lineantialiasing), [PolygonLayer](../layers/polygon-layer.md#lineantialiasing)).

## Source

[/modules/core/src/effects/post-process-effect.ts](https://github.com/visgl/deck.gl/tree/10.0-release/modules/core/src/effects/post-process-effect.ts)
