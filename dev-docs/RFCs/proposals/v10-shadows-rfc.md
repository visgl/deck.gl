# RFC: Shadows in deck.gl v10

* **Authors**: Ib Green, Chris Gervang
  * Builds on Ib's `ShadowMapEffect` (#11355) and luma.gl's `ShadowMapRenderer` and hybrid shadow RFC. The later API follows Ib's proposal in the #11363 discussion.
* **Date**: Nov 2026, updated Dec 2026
* **Status**: The v10 step is implemented in #11575. The later step is a proposal.

References:

* [RFC: Shadow for directional lights](../v7.2/shadow-for-directional-lights.md) (v7.2, approved)
* luma.gl [RFC: High-Quality Hybrid Shadow System](https://github.com/visgl/luma.gl/blob/master/dev-docs/RFCs/vNext/hybrid-shadow-system-rfc.md)
* luma.gl [contact shadows](https://github.com/visgl/luma.gl/blob/v10.0.0/docs/api-reference/engine/lighting/contact-shadows.md)
* #11355 (`ShadowMapEffect`), #11353 (closed WebGPU port of `_shadow`), #11361, #11575 (`castShadows`), trackers #9504 and #10712

## Abstract

luma.gl's `ShadowMapRenderer` gives deck.gl soft, cascaded shadows on WebGPU and WebGL2. This RFC describes how deck.gl exposes it, in two steps:

* **v10: the v9 API on the new renderer.** Apps keep `LightingEffect` and turn on shadows with a flag on the light. `LightingEffect` renders them with `ShadowMapRenderer` on both backends. This kept the v10 scope to WebGPU parity with v9, and shipped in #11575.
* **After v10: a `lights` prop and separate shadow effects.** Lights move to a Deck prop, and each shadow method becomes its own effect that reads the lights. The per-light flag keeps its name, so apps don't change it twice.

## Background

* The v7.2 RFC made `DirectionalLight` the public interface for shadows, with `_shadow: true` and the layer prop `shadowEnabled`.
* `ShadowMapRenderer` (`@luma.gl/engine/lighting`) owns the shadow maps and records the depth draws an app supplies. It supports cascaded directional lights, spot lights and point lights, up to 4 of each on luma.gl master. It runs on WebGPU and WebGL2.
* luma.gl also has screen-space contact shadows, a separate pass that reads scene depth. Its hybrid shadow RFC runs shadow maps and contact shadows together.
* #11353, a WebGPU port of `_shadow`, was closed. #11355 added `ShadowMapEffect`, a WebGPU-only effect with its own `direction`, and shipped in 10.0.0-alpha.3. At that point `_shadow` was WebGL-only (#11361).
* #11575 added `castShadows` on both backends, and made `_shadow` a deprecated alias for it.
* #11317 makes standalone Deck instances prefer WebGPU, and fall back to WebGL2 when no WebGPU adapter is available.
* Lighting is not an effect in the render-pipeline sense. Material shaders compute it from an array of light uniforms, and it adds no render stage. Shadows do add stages.

## Goals

1. One way for apps to get shadows in v10, whichever backend Deck selects.
2. v10 keeps the v9 API shape, to limit the scope of the release.
3. The light's direction is written in one place.
4. Works the same in JavaScript, `@deck.gl/json` and pydeck, and the React renderer.
5. The v10 API carries over to the later API without a second rename.
6. Room later for more lights and more shadow methods, such as contact shadows.

## v10: shadows in `LightingEffect`

```ts
new Deck({
  effects: [
    new LightingEffect({
      ambient: new AmbientLight({intensity: 0.4}),
      sun: new DirectionalLight({direction: [1, -0.5, -1], castShadows: true})
    })
  ]
});
```

```json
{
  "effects": [{
    "@@type": "LightingEffect",
    "ambient": {"@@type": "AmbientLight", "intensity": 0.4},
    "sun": {"@@type": "DirectionalLight", "direction": [1, -0.5, -1], "castShadows": true}
  }]
}
```

Implemented in #11575. The user-facing description is the [shadows guide](../../../docs/developer-guide/shadows.md).

* **`castShadows`** (`boolean`, optional) is a light prop on `DirectionalLight` and `SunLight`. Default: `false`.
* **Each light decides for itself.** A light casts only if it has `castShadows`. In v9, one light with `_shadow` made every directional light of the effect cast.
* **Up to 4 lights cast at once.** Further casting lights still light the scene but cast no shadows, and deck.gl logs a warning.
* **Several casting lights share the tint.** The shadow strength is the average over the casting lights: a point in the shadow of one of two casting lights gets half of the `shadowColor` tint.
* **`_shadow`** is a deprecated alias for `castShadows`, with a warning, and is removed in v11.
* **`LightingEffect`** creates a `ShadowMapRenderer` when any of its lights casts shadows, passes those lights to it each frame, and draws the casters into cascades. When no light casts shadows, it renders as it did before. Apps may turn shadows off for a while by clearing the flag.
* **Both backends.** The caster pass and receiver have WGSL and GLSL versions.
* **`shadowColor`** and the layer prop `shadowEnabled` keep their meaning.
* **Shadow quality** is the renderer's default. See the questions below.
* **`ShadowMapEffect`** is still exported, and runs on WebGPU only, for one light and one viewport. It must not be combined with `castShadows`. See the questions below.

## After v10: `lights` prop and shadow effects

```ts
new Deck({
  lights: [
    new AmbientLight({intensity: 0.4}),
    new DirectionalLight({direction: [1, -0.5, -1], castShadows: true})
  ],
  effects: [new ShadowMapEffect({quality: 'balanced'})]
});
```

```json
{
  "lights": [
    {"@@type": "AmbientLight", "intensity": 0.4},
    {"@@type": "DirectionalLight", "direction": [1, -0.5, -1], "castShadows": true}
  ],
  "effects": [{"@@type": "ShadowMapEffect", "quality": "balanced"}]
}
```

* **`lights`** (`Light[]`, optional) is a new Deck prop. Default: none, which keeps the default lighting. Deck passes the lights to the material shaders of every layer.
* **`castShadows`** keeps its v10 name and meaning.
* **`ShadowMapEffect`** renders shadow maps for every light in `lights` with `castShadows: true`. It has no `direction` or `light` prop, so nothing needs an object reference. When no light casts shadows, it does nothing.
* **`quality`** and other method settings live on the effect, because they belong to the renderer and not to one light.
* **`LightingEffect`** is deprecated in favor of `lights`. While deprecated, Deck reads its lights as if they were passed to `lights`, and its shadow rendering moves to `ShadowMapEffect`.
* **Other shadow methods** are their own effects that read the same lights, for example a `ContactShadowEffect`. Contact shadows need scene depth, which Deck binds only on WebGPU today.

Why this is not the v10 API: it adds a Deck prop and deprecates `LightingEffect`, which is more than WebGPU parity needs. It fits better in the long term, because lighting is not a render stage and each shadow method can be its own effect.

### Combining shadow methods

When two methods produce visibility for the same light, they must not darken it twice. luma.gl 10.0 PBR combines a shadow map and contact shadows with `min(mapVisibility, contactVisibility)`, and its tests check that overlapping half-visible masks don't double-darken.

The `castShadows` filter means the renderer's light slots and the material's light indices can differ. luma.gl's legacy map helper samples renderer slot 0, while the PBR contact receiver targets material directional light 0. If only the second light casts, those are different lights. Each shadow estimate must carry its source light's identity or material index through the filter. This applies in v10 too, once more than one light can cast.

A useful test: two directional lights with different colors, only one casting shadows, rendered with their order swapped. The non-casting light and the ambient term must stay the same.

## Approaches considered

| | `ShadowMapEffect` as merged | v10: `LightingEffect` | Later: `lights` and effects |
| --- | --- | --- | --- |
| Works on WebGL2 fallback | No | Yes | Yes |
| Direction written once | No | Yes | Yes |
| JSON, pydeck | Two directions | One object | One light list |
| React | Two sibling effects | One element | `lights` prop and one effect |
| Change from v9 | New effect | Flag renamed | New Deck prop |
| More shadow methods | One effect each, each with its own light | Inside `LightingEffect` | One effect each, same lights |
| `LightingEffect` | Unchanged | Renders shadows | Deprecated |

## Rendering constraints

These apply to both steps. Each one says what v10 does.

* **Interleaved mode.** MapLibre and Mapbox interleaved mode uses WebGL2. Deck runs `preRender` once per layer group with that group's `layerFilter`. In v10 each group renders its own shadows, so a layer receives shadows only from layers in its own group.
* **`SunLight`.** `SunLight` computes its direction per viewport and rotates it on `GlobeView`. In v10 the shadow camera takes the projected direction, so shadows follow a `SunLight`, including on `GlobeView`.
* **Tint, not attenuation.** In v10 the shadow still mixes the final color toward `shadowColor`. That also darkens ambient light, the other lights, and faces that already point away from the light. Per-light shadows need the factor inside each light's direct term, as luma.gl does for PBR. That is left for the later step.
* **Views.** In v10 shadows are fitted to the first viewport. Other views, and repeated copies of the world in a map view, use the same shadows and are fully lit outside them. `MapView`, `GlobeView` and terrain are supported. `OrbitView` and `OrthographicView` are not: shadows can be missing or misplaced there.
* **Large pitched maps.** One shadow map over the whole frustum gives coarse edges (#10913, closed). In v10 the cascades of `ShadowMapRenderer` keep shadows sharp both near the camera and far from it, on both backends.
* **Layer props.** `shadowEnabled` controls only whether a layer casts. `LightingEffect` does not take part in picking.
* **Cost.** Every casting layer is drawn again for each cascade of each casting light. There is no performance budget yet for shadow passes.

## Questions for discussion

1. Where does shadow quality go? v10 uses the renderer's default, and `LightingEffect` has a TODO that waits on this answer. `LightingEffect`'s props are a map of lights, so it could be `castShadows: {quality}` on the light, or a separate `LightingEffect` setting.
2. Does `ShadowMapEffect` stay in v10 as an experimental export, or is it removed before the release and brought back as the later effect? Today the only thing it offers over `castShadows` is a `quality` preset.
3. After v10: does the shadow factor move into each light's direct term, replacing the tint toward `shadowColor`?
4. After v10: should `lights` be per-view as well as per-Deck, and should deck.gl expose contact shadows?

Answered by #11575: the v10 scope for interleaved mode, and tint over attenuation for v10. See "Rendering constraints".

## Follow-ups

* #11566: `shadowEnabled: false` on a composite layer, such as `TextLayer`, does not stop its sublayers from casting. Add a render case with a composite layer.
* #11567: replacing `LightingEffect` with a new instance draws a wrong frame, and deck.gl does not draw again until another change. Add a render case that replaces the effect between frames.
* Shadows in `OrbitView` and `OrthographicView`.

Done in #11575: the caster state is reset for passes that do not include the effect, such as the collision pass; the reference pages and a whats-new entry; and render cases for one light, an off-center camera, and the two-light order test above.
