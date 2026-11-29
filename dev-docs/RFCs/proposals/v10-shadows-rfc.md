# RFC: Shadows in deck.gl v10

* **Authors**: Ib Green, Chris Gervang
  * Builds on Ib's `ShadowMapEffect` (#11355) and luma.gl's `ShadowMapRenderer` and hybrid shadow RFC. Approach C follows Ib's proposal in the #11363 discussion.
* **Date**: Nov 2026
* **Status**: Draft for discussion

References:

* [RFC: Shadow for directional lights](../v7.2/shadow-for-directional-lights.md) (v7.2, approved)
* luma.gl [RFC: High-Quality Hybrid Shadow System](https://github.com/visgl/luma.gl/blob/master/dev-docs/RFCs/vNext/hybrid-shadow-system-rfc.md)
* luma.gl [contact shadows](https://github.com/visgl/luma.gl/blob/v10.0.0/docs/api-reference/engine/lighting/contact-shadows.md)
* #11355 (`ShadowMapEffect`), #11353 (closed WebGPU port of `_shadow`), #11361, trackers #9504 and #10712

## Abstract

luma.gl's `ShadowMapRenderer` gives deck.gl soft, cascaded shadows on WebGPU and WebGL2. This RFC settles how deck.gl v10 exposes it to apps. It compares three approaches:

* **A. Shadow effect.** The current approach, merged as an experimental, opt-in effect in #11355.
* **B. Shadow option on the light, rendered by `LightingEffect`.**
* **C. A `lights` prop on Deck, with `castShadows` on each light and shadow effects that read those lights.** This is the proposed approach.

## Background

* The v7.2 RFC made `DirectionalLight` the public interface for shadows, with `_shadow: true` and the layer prop `shadowEnabled`.
* Lighting is not an effect in the render-pipeline sense. Material shaders compute it from an array of light uniforms, and it adds no render stage. Shadows do add stages.
* `ShadowMapRenderer` (`@luma.gl/engine/lighting`) owns the shadow maps and records the depth draws an app supplies. It supports cascaded directional lights, spot lights and point lights, up to 4 of each on luma.gl master. It runs on WebGPU and WebGL2.
* luma.gl also has screen-space contact shadows, a separate pass that reads scene depth. Its hybrid shadow RFC runs shadow maps and contact shadows together.
* #11353, a WebGPU port of `_shadow`, was closed. Per #11361, `_shadow` stays WebGL-only for now, and `ShadowMapEffect` is the WebGPU path.
* #11317 (open) makes standalone Deck instances prefer WebGPU, and fall back to WebGL2 when no WebGPU adapter is available.

## Goals

1. One way for apps to get shadows, whichever backend Deck selects.
2. The light's direction is written in one place.
3. Works the same in JavaScript, `@deck.gl/json` and pydeck, and the React renderer.
4. Room for more lights: multiple directional casters, spot and point lights.
5. Room for more than one shadow method, such as shadow maps plus contact shadows.
6. A clear path for `_shadow` and `LightingEffect`.

## Approach C: `lights` prop and shadow effects (proposed)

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

* **`lights`** (`Light[]`, optional) is a new Deck prop. Default: none, which keeps today's default lighting. Deck passes the lights to the material shaders of every layer.
* **`castShadows`** (`boolean`, optional) is a new light prop. Default: `false`. It replaces `_shadow`. Several lights can cast shadows at once, up to the renderer's limits.
* **`ShadowMapEffect`** renders shadow maps for every light in `lights` with `castShadows: true`. It has no `direction` or `light` prop, so nothing needs an object reference and the direction is written once. When no light casts shadows, the effect does nothing. Apps may turn shadows off for a while by clearing the flag.
* **`quality`** and other method settings live on the effect, because they belong to the renderer and not to one light.
* **`LightingEffect`** is deprecated in favor of `lights`. While deprecated, Deck reads its lights as if they were passed to `lights`, and `_shadow` maps to `castShadows`.
* **Other shadow methods** are their own effects that read the same lights, for example a later `ContactShadowEffect`. Contact shadows need scene depth, which Deck binds only on WebGPU today.

### Combining shadow methods

When two methods produce visibility for the same light, they must not darken it twice. luma.gl 10.0 PBR combines a shadow map and contact shadows with `min(mapVisibility, contactVisibility)`, and its tests check that overlapping half-visible masks don't double-darken. Approach C follows that rule.

The `castShadows` filter means the renderer's light slots and the material's light indices can differ. luma.gl's legacy map helper samples renderer slot 0, while the PBR contact receiver targets material directional light 0. If only the second light casts, those are different lights. Each shadow estimate must carry its source light's identity or material index through the filter. Then only matching estimates are combined, and the result applies to that light's direct contribution.

A useful test: two directional lights with different colors, only one casting shadows, rendered with their order swapped. The non-casting light and the ambient term must stay the same.

## Approach A: shadow effect (merged)

```ts
const direction: [number, number, number] = [1, -0.5, -1];
new Deck({
  effects: [
    new LightingEffect({sun: new DirectionalLight({direction})}),
    new ShadowMapEffect({direction, quality: 'balanced'})
  ]
});
```

* Shadows are a separate effect, and apps opt in by adding it. It maps directly onto `ShadowMapRenderer`'s inputs.
* As merged, it supports one directional light and one viewport, and only WebGPU (`setup` throws on WebGL).
* The direction is written twice. Taking the light (`{light: sun}`) fixes that in JavaScript, but `@deck.gl/json` has no object references, so JSON would need a light name.

## Approach B: shadow option on the light, rendered by `LightingEffect`

```ts
new LightingEffect({
  sun: new DirectionalLight({direction: [1, -0.5, -1], shadow: true})
});
```

* `LightingEffect` creates a `ShadowMapRenderer` when any of its lights has `shadow` set.
* It keeps shadows on the light and works in JSON, but it makes lighting own every shadow method. It also keeps lighting modeled as an effect, which it is not.

## Comparison

| | A as merged | B | C |
| --- | --- | --- | --- |
| Works on WebGL2 fallback | No | Yes | Yes |
| Direction written once | No | Yes | Yes |
| JSON, pydeck | Two directions | One object | One light list |
| React | Two sibling effects | One element | `lights` prop and one effect |
| More lights | New props on the effect | One option per light | One flag per light |
| More shadow methods | One effect each, each with its own light | Inside `LightingEffect` | One effect each, same lights |
| `_shadow` | Stays separate | Maps to `shadow` | Maps to `castShadows` |
| `LightingEffect` | Unchanged | Grows shadow rendering | Deprecated |

## Rendering constraints

These apply to any approach.

* **Interleaved mode.** MapLibre and Mapbox interleaved mode uses WebGL2. Deck runs `preRender` once per layer group with that group's `layerFilter`, so each group would build its own shadow map with only its own casters. The RFC needs a v10 scope for interleaved mode.
* **`SunLight`.** `SunLight` computes its direction per viewport and rotates it on `GlobeView`. The shadow camera must take the projected direction, not a static one.
* **Attenuation, not tint.** Today the shadow mixes the final color toward `shadowColor`. That also darkens ambient light and faces that already point away from the light. Per-light shadows need the factor inside each light's direct term, as luma.gl does for PBR.
* **Views.** `repeat: true` and multi-view setups get no shadows today. The RFC needs a support matrix per view type.
* **Layer props.** `shadowEnabled` controls only whether a layer casts. `LightingEffect` does not take part in picking.
* **Cost.** There is no performance budget yet for shadow passes.

## Questions for discussion

1. Does the shadow factor move into each light's direct term in v10, or stay a tint toward `shadowColor` for now?
2. Should deck.gl expose contact shadows in v10, or after it?
3. Should `lights` be per-view as well as per-Deck, for multi-view apps?
4. What is the v10 scope for interleaved mode?

## Follow-ups that apply to any approach

* Reset the caster state for the collision pass. See the #11355 review.
* Rewrite the reference page in the standard prop format, and add a whats-new entry.
* Add render cases on both backends: one light, a layer with `shadowEnabled: false`, an off-center camera, and the two-light order test above.
