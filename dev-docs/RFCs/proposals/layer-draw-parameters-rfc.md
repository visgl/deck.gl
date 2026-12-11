# RFC: Resolve layer pipeline parameters per model draw

Status: Draft

## Goals

- Preserve the pipeline parameters authored by a model's creator, including glTF material settings.
- Give deck.gl screen draws, picking, and shadow passes the same precedence rules on WebGL and WebGPU.
- Use luma.gl's existing `ModelDrawOptions` API.
- Keep automatic depth bias for coplanar layers and provide an opt-out that preserves model bias.

## Problem

The WebGL path in `Layer._drawLayer()` replaces model parameters and applies layer state to the GL context. A material's cull mode, blend state, or depth settings can be lost before luma.gl draws the model. The WebGPU path uses draw options but currently treats the layer's default depth state and polygon offset as overrides. A model can therefore lose an explicit `depthWriteEnabled: false` or an authored bias on either backend.

## Proposed design

### Parameter ownership and precedence

A layer that creates or reconfigures a model can set persistent parameters that describe the model's shader or material. Layer, view, deck, and pass settings are scoped to the draw. The generic layer draw path leaves `model.parameters` intact.

Restore `Layer.getModelDrawOptions(model, opts)` as the shared per-model resolver. For each pipeline key, an explicit draw value wins, followed by the model's value, followed by a deck.gl fallback. Treat `undefined` as unset and preserve explicit values such as `false` or `0`. The resolver submits explicit overrides plus only the fallback keys that the model leaves unset. It uses the existing `pipelineParameters` field.

For example, a screen draw can supply `depthWriteEnabled: true` and `depthCompare: 'less-equal'` as fallbacks. A model that disables depth writes keeps that setting on screen. Picking supplies explicit depth settings so it can still select the nearest hit. A subsequent screen draw again uses the model's own setting.

### Draw path

- Have `LayersPass` supply typed pipeline overrides to `_drawLayer()` on both backends. Keep premultiplied blend settings with the draw paths whose shaders require them.
- Forward the resolved options from the base layer and built-in layers that issue their own direct, batched, or indirect draws. Keep the scoped save and restore in the Arrow polygon wrapper for luma.gl 10.0.3. Replace it with direct option forwarding once a release includes luma.gl #4263.
- Remove the layer-wide WebGL polygon-offset write, `model.setParameters(parameters)` loop, and `withParametersWebGL()` scope. Keep render-pass state scoped around layer and extension callbacks and restore it on return or error.
- Custom layers and extensions that issue model draws must forward the resolved model draw options. Code that depends on raw WebGL state must manage that state explicitly. Audit existing callers for that dependency before removing the layer-wide scope.

### Automatic layer bias

Deprecate `getPolygonOffset` and keep the callback working during migration. deck.gl computes the existing constant bias from the resolved layer index and supplies it as a draw fallback. Add `autoDepthBias?: boolean`, defaulting to `true`, and forward it to composite sublayers. With `autoDepthBias: false`, deck.gl leaves the bias key unset. A model's constant or slope bias and any explicit draw override still apply.

```ts
new PolygonLayer({
  id: 'parcels',
  autoDepthBias: false
});
```

Migrate `getPolygonOffset: null` to `autoDepthBias: false`. Migrate a constant `[factor, units]` callback to `parameters: {depthBiasSlopeScale: factor, depthBias: units}`. A custom callback that relies on the resolved draw-time layer index continues to receive draw uniforms. Legacy offset units are rounded to an integer on both backends. The [seasonal-farm example](https://github.com/visgl/deck.gl-community/blob/7778f21a5e5ae4c619a7abb31709ae5df9965021/examples/vegetation-layers/seasonal-farm/app.tsx#L242) uses a custom layer-index callback and can continue to do so during deprecation. Explicit zero bias remains available for callers that want to override the model's bias.

## Verification for implementation

- Run the same WebGL and WebGPU regression for screen, picking, and a subsequent screen draw. Verify the effective depth state and that the model parameters remain intact.
- Draw two models in one layer with automatic bias enabled and disabled. Give one model its own bias and leave the other unset.
- Cover a partial bias override, composite sublayer inheritance, render-pass state restoration after an exception, and built-in paths that draw through batches or renderer wrappers.
- Reuse the glTF material and coplanar mesh reproductions from the existing PRs and check the WebGL layer and extension paths that depend on scoped context state.

## Related work

- [deck.gl #11436](https://github.com/visgl/deck.gl/pull/11436) established scoped draw options on WebGPU and is merged.
- [deck.gl #11455](https://github.com/visgl/deck.gl/pull/11455) addresses WebGL model parameter ownership. Its material and picking coverage should carry into the shared path.
- [deck.gl #11456](https://github.com/visgl/deck.gl/pull/11456) addresses WebGPU depth writes and bias. Its regression cases should carry into the shared path.
- [luma.gl #4286](https://github.com/visgl/luma.gl/pull/4286) provides fallback precedence through a new model draw prop. The deck.gl resolver removes this proposal's dependency on that API. Any independent luma.gl use case can be evaluated on its own.
- [luma.gl #4263](https://github.com/visgl/luma.gl/pull/4263) forwards draw options through the Arrow polygon renderer and is merged.

The WebGL and WebGPU fixes can be superseded once the shared implementation covers their regressions. The implementation replaces the shared layer draw path in this pull request.
