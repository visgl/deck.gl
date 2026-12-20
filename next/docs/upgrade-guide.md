# Upgrade Guide

## Upgrading to v10[​](#upgrading-to-v10 "Direct link to Upgrading to v10")

### Switching devices[​](#switching-devices "Direct link to Switching devices")

A `Deck` keeps the device it was constructed with. `Deck.setProps({device})` no longer replaces it and logs a warning. Call `deck.finalize()` and create a new `Deck`, so the previous instance can release its resources.

In React, `device` is read when `DeckGL` mounts. Changing it later has no effect and warns in development builds.

| Before                                                       | Now                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------- |
| `deck.setProps({device})` to switch devices                  | `deck.finalize()`, then `new Deck({device})`                |
| `<DeckGL device={device} />` re-rendered with another device | Change the `key` so React remounts it                       |
| `<DeckGL device={device} />` mounted before `device` exists  | Mount it once the device exists, or pass the device promise |

To switch devices in React, change the `key`. Keep controlled camera state in the parent to preserve it across remounts.

```
<DeckGL key={device.id} device={device} viewState={viewState}

  onViewStateChange={({viewState}) => setViewState(viewState)} />
```

A device that arrives after the first render is ignored: `DeckGL` has already created its own. Wait for it, or pass the promise from `luma.createDevice()`. A promise has no `id`, so use a stable key such as the selected backend.

```
// Before: Deck switched to the device when it arrived

const [device, setDevice] = useState<Device>();

useEffect(() => void luma.createDevice({type}).then(setDevice), [type]);

return <DeckGL device={device} />;



// Now: mount when the device exists

return device && <DeckGL key={device.id} device={device} />;



// Or pass the promise

const devicePromise = useMemo(() => luma.createDevice({type}), [type]);

return <DeckGL key={type} device={devicePromise} />;
```

### Default device[​](#default-device "Direct link to Default device")

If your application creates a standalone Deck without supplying a device or context, Deck now prefers WebGPU. To keep WebGL2, set `deviceProps: {type: 'webgl'}`. Use this setting if you pass a canvas that already has a WebGL2 context, or pass a luma.gl `device` directly.

On WebGPU, `pickAsync: 'sync'` reports an error. See [device selection and migration](https://deck.gl/next/docs/developer-guide/webgpu.md#device-selection-and-migration).

Replace `MVTLayer.getRenderedFeatures()` with `await layer.getRenderedFeaturesAsync()` on WebGPU. The synchronous method requires WebGL2.

`SnapshotTestRunner` and `InteractionTestRunner` also inherit Deck’s default. To preserve WebGL2 reference images or run GLSL-only layers, pass `deviceProps` in the runner’s Deck props, for example `new SnapshotTestRunner({deviceProps: {type: 'webgl'}})`.

### `Deck` `gl` prop[​](#deck-gl-prop "Direct link to deck-gl-prop")

The deprecated `gl` prop is removed. To draw into a WebGL2 context you already have, attach a luma.gl device to it and pass that as `device`. `attach` returns a promise, which `Deck` accepts at construction. A context that already has a device attached gets the same device back.

| Removed          | Use                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `new Deck({gl})` | `new Deck({device: webgl2Adapter.attach(gl)})`, with `webgl2Adapter` from `@luma.gl/core/webgl` |

`Deck` used to apply its `debug` and `deviceProps` props to the device it attached. They now have no effect on a device you attach yourself, so pass those settings to `attach`:

```
const device = webgl2Adapter.attach(gl, {debug: true});

new Deck({device});
```

The basemap overlays attach to the map's context themselves and still apply `debug`. Deck no longer sets `_cacheShaders` and `_cachePipelines` on an attached device; luma.gl turns both on by default.

### `onWebGLInitialized`, `context.gl` and `gl` in render callbacks[​](#onwebglinitialized-contextgl-and-gl-in-render-callbacks "Direct link to onwebglinitialized-contextgl-and-gl-in-render-callbacks")

The deprecated WebGL handles are removed. Read the context from the luma.gl device; `device.handle` is the `WebGL2RenderingContext` when `device.type` is `'webgl'`.

| Removed                                                                 | Use                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `Deck` `onWebGLInitialized` prop                                        | `onDeviceInitialized`, which receives the `device` on both backends |
| `context.gl` in layers and extensions                                   | `context.device`                                                    |
| `gl` in the `onBeforeRender` and `onAfterRender` callbacks              | `device`                                                            |
| `gl` in the `ScenegraphLayer` `_imageBasedLightingEnvironment` callback | `device`                                                            |

### Controller transitions[​](#controller-transitions "Direct link to Controller transitions")

Replace `Controller.getTransitionTarget()` from v10 alpha with the experimental [Controller.\_getTransitionTarget()](https://deck.gl/next/docs/api-reference/core/controller.md#_gettransitiontarget). The original method is deprecated.

### Classic tile imports in v10 alpha[​](#classic-tile-imports-in-v10-alpha "Direct link to Classic tile imports in v10 alpha")

If you adopted the unprefixed deck.gl tileset exports during the v10 alpha, restore the leading underscore for `TileLayer` and `MVTLayer`. The 9.x names `_Tileset2D`, `_Tile2DHeader`, `_Tileset2DProps` and `_TileLoadProps` remain supported. For example, use `import {_Tileset2D as Tileset2D} from '@deck.gl/geo-layers'` to keep an existing subclass unchanged.

The alpha-only classic helper types also use an underscore in `@deck.gl/geo-layers` and `deck.gl`. These are `_Tileset2DAdapter`, `_Tileset2DListener`, `_Tileset2DTileContext`, `_Tileset2DTraversalContext` and `_RefinementStrategy`. See [Tileset2D](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md) for the corresponding layer and package.

### Experimental Tile2DLayer and MVT2DLayer[​](#experimental-tile2dlayer-and-mvt2dlayer "Direct link to Experimental Tile2DLayer and MVT2DLayer")

For [Tile2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-2d-layer.md) and [MVT2DLayer](https://deck.gl/next/docs/api-reference/geo-layers/mvt-2d-layer.md), import `Tileset2D` and `Tile2D` from `@loaders.gl/tiles/tileset-2d` (5.0.9 or later). Update external tilesets and `TilesetClass` subclasses to use that implementation. The classic `TileLayer` and `MVTLayer` continue to use deck.gl's tileset.

* Replace `Tile2DHeader` in callbacks with `Tile2D`. Use `tile.isSettled` for completed requests and `tile.contentReady` for successful ones.
* Read the viewport from `options.viewState` in traversal overrides. Set `lodStrategy` on the layer.
* In custom [refinement callbacks](https://deck.gl/next/docs/api-reference/geo-layers/tileset-2d.md#refinement), call `setVisible(tile, visible)` instead of assigning `tile.isVisible`.

### @deck.gl/react[​](#deckglreact "Direct link to @deck.gl/react")

`@deck.gl/react` is now a React renderer for deck.gl: layers, views, widgets and effects are React elements. It requires React 19.2 or later.

* The previous API is removed. To move to the renderer, follow [Migrating from the previous API](https://deck.gl/next/docs/developer-guide/react/migrate-from-deckgl-react.md).
* HTML and function children of `DeckGL` move into [`<Html>`](https://deck.gl/next/docs/api-reference/react/html.md). A function child of `<Html>` receives the view state of its view:

```
// Before

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  {({viewport}) => <span className="label">Zoom {viewport.zoom.toFixed(1)}</span>}

</DeckGL>



// After

<DeckGL initialViewState={INITIAL_VIEW_STATE} controller>

  <Html>{viewState => <span className="label">Zoom {viewState.zoom.toFixed(1)}</span>}</Html>

</DeckGL>
```

### @deck.gl/mapbox[​](#deckglmapbox "Direct link to @deck.gl/mapbox")

`MapboxOverlay` no longer supports MapLibre GL JS, and throws when it is added to a MapLibre map. Use `MapLibreOverlay` from [`@deck.gl/maplibre`](https://deck.gl/next/docs/api-reference/maplibre/overview.md), which takes the same props. If you pass your own `views`, the view that follows the map has the id `'maplibre'`, where `MapboxOverlay` uses `'mapbox'`:

```
// Before

import {MapboxOverlay} from '@deck.gl/mapbox';

map.addControl(new MapboxOverlay({interleaved: true, layers}));



// After

import {MapLibreOverlay} from '@deck.gl/maplibre';

map.addControl(new MapLibreOverlay({interleaved: true, layers}));
```

```
// Before

views: [new MapView({id: 'mapbox'}), minimapView]



// After

views: [new MapView({id: 'maplibre'}), minimapView]
```

Apps that use Mapbox GL JS are not affected.

### Widgets in map control corners[​](#widgets-in-map-control-corners "Direct link to Widgets in map control corners")

Widgets with `viewId: 'mapbox'` in `MapboxOverlay`, or `viewId: 'maplibre'` in `MapLibreOverlay`, now go in the map's control corners, next to native controls such as `NavigationControl`, instead of over the map canvas. Their order in a corner follows the order in which the overlay and the native controls are added.

```
map.addControl(new MapboxOverlay({

  widgets: [new ZoomWidget({viewId: 'mapbox', placement: 'top-right'})]

}));

map.addControl(new mapboxgl.NavigationControl(), 'top-right');
```

Before, the `ZoomWidget` was drawn over the canvas in the top-right corner, on top of the `NavigationControl`, and apps moved it aside with CSS such as `.deck-widget-zoom {margin-top: 110px}`. Now it sits above the `NavigationControl`, and that margin no longer applies. Remove such workarounds. To keep a widget over the canvas, remove its `viewId`. See Using Widgets for [Mapbox](https://deck.gl/next/docs/api-reference/mapbox/mapbox-overlay.md#using-widgets) and [MapLibre](https://deck.gl/next/docs/api-reference/maplibre/overview.md#using-widgets).

### `deck.gl` package[​](#deckgl-package "Direct link to deckgl-package")

`DeckGL` from the `deck.gl` package is now the [`@deck.gl/react`](https://deck.gl/next/docs/api-reference/react/overview.md) renderer, as a named export. The default export and the `DeckGLRef` and `DeckGLContextValue` types are removed. See [Migrating from the previous API](https://deck.gl/next/docs/developer-guide/react/migrate-from-deckgl-react.md). The package's optional `react` and `react-dom` peers are now `^19.2.0`.

### Custom effects and passes[​](#custom-effects-and-passes "Direct link to Custom effects and passes")

The `target` render option is renamed to `framebuffer`, matching luma.gl. It is the framebuffer that a custom `Effect`'s `preRender` and `postRender` receive and that `LayersPass.render()` takes.

| Renamed                                                                           | Use           |
| --------------------------------------------------------------------------------- | ------------- |
| `target` in `PreRenderOptions`, `PostRenderOptions` and `LayersPassRenderOptions` | `framebuffer` |

### PostProcessEffect[​](#postprocesseffect "Direct link to PostProcessEffect")

Pass a luma.gl `EffectDefinition` to [`PostProcessEffect`](https://deck.gl/next/docs/api-reference/core/post-process-effect.md) in place of a `ShaderPass`. For built-in effects, use the corresponding definition from `@luma.gl/engine/effects`, such as `vignetteEffect`. Group uniform values by shader module name, for example `{uniforms: {vignette: {radius: 0.5}}}`. The React component takes the definition through its `definition` prop.

### Shadows[​](#shadows "Direct link to Shadows")

`DirectionalLight` and `SunLight` take [`castShadows`](https://deck.gl/next/docs/api-reference/core/directional-light.md#castshadows) in place of `_shadow`. `_shadow` remains as a deprecated alias and will be removed in v11. `LightingEffect` now renders shadows with luma.gl's `ShadowMapRenderer`, so they have soft edges and also work on WebGPU. The `shadow` shader module and `shadowPlugin` exports are no longer used by `LightingEffect` and are deprecated.

* If you set `_shadow: true` on one of several directional lights, set `castShadows: true` on each light that should cast. Before, one flagged light made every directional light of the effect cast, each at a share of the shadow's strength. Now only flagged lights cast.
* If a custom layer adds `shadowPlugin` or the `shadow` module, remove it. `LightingEffect` adds shadows to the shaders of every layer through `Layer.getShaders`, and a shader that also includes the legacy module fails with a shader module name collision while a light casts shadows. Models created outside `Layer.getShaders` no longer receive or cast `LightingEffect` shadows.

### GlobeView[​](#globeview "Direct link to GlobeView")

`GlobeView`, `GlobeViewport` and `GlobeController` are no longer experimental. Import them without the underscore. `_GlobeView`, `_GlobeViewport` and `_GlobeController` remain as deprecated aliases of the same classes and will be removed in a future major release.

### BrushingExtension[​](#brushingextension "Direct link to BrushingExtension")

`brushingRadius` is now measured in meters on `MapView` below zoom 12. The brushing circle grows by 1/cos(latitude), for example 2x at 60°. Lower a radius that was tuned by eye at low zoom.

### GreatCircleLayer[​](#greatcirclelayer "Direct link to GreatCircleLayer")

`GreatCircleLayer`, deprecated since v8.2, is removed from `@deck.gl/geo-layers`, `deck.gl` and `@deck.gl/react/wrappers/geo-layers`.

| Removed                 | Use                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GreatCircleLayer`      | [`ArcLayer`](https://deck.gl/next/docs/api-reference/layers/arc-layer.md) with `greatCircle: true` and `getHeight: 0` |
| `GreatCircleLayerProps` | `ArcLayerProps`                                                                                                            |

### SQL accessor functions[​](#sql-accessor-functions "Direct link to SQL accessor functions")

math.gl now provides `LIST_EXTRACT` and `STRUCT_EXTRACT`. Rename custom declarations that use either reserved name and update their SQL call sites.

### View clear color alpha[​](#view-clear-color-alpha "Direct link to View clear color alpha")

A View's [`clearColor`](https://deck.gl/next/docs/api-reference/core/view.md#clearcolor) with an explicit zero alpha, such as `[0, 0, 0, 0]`, now clears to transparent. Previously a zero alpha cleared to opaque. To keep an opaque clear, pass alpha `255` or omit it.

### WebGLAggregator outputs[​](#webglaggregator-outputs "Direct link to WebGLAggregator outputs")

`WebGLAggregator.getBins()` and `getResult(channel)` now return borrowed `GPUVector` views instead of binary attribute descriptors. They can still be passed directly as layer binary attributes. For direct buffer access, use `getGPUVectorData(vector)` from `@luma.gl/graph/api` and read its `buffer`, `byteOffset`, and `byteStride` instead of the former descriptor's `buffer`, `offset`, and `stride` fields.

### Custom layer draws[​](#custom-layer-draws "Direct link to Custom layer draws")

If a custom layer overrides `draw()`, call `getModelDrawOptions()` for each model to apply deck.gl's draw-scoped state on WebGL and WebGPU. The inherited `Layer.draw()` already does this.

```
import type {LayerDrawOptions} from '@deck.gl/core';



draw(options: LayerDrawOptions) {

  const {model} = this.state;

  model.draw(options.renderPass, this.getModelDrawOptions(model, options));

}
```

GPU vector and table models accept these options in `drawBatches()`, and WebGPU indirect draws accept them in `drawIndirect()`. Dynamic `renderPassParameters` are already active during the layer and extension callbacks. Pass additional dynamic overrides to `Model.draw()` when they apply to an individual model. Custom code that relies on raw WebGL context state must apply that state explicitly.

### Deprecated `Layer.parameters`[​](#deprecated-layerparameters "Direct link to deprecated-layerparameters")

The [`parameters` layer prop](https://deck.gl/next/docs/api-reference/core/layer.md#parameters) is deprecated. Existing layer props continue to apply. Custom layers that draw models directly can supply pipeline parameters through the model's draw options.

### Deprecated `getPolygonOffset`[​](#deprecated-getpolygonoffset "Direct link to deprecated-getpolygonoffset")

Replace `getPolygonOffset: null` with `autoDepthBias: false`. This disables deck.gl's automatic offset and preserves any bias set on a model. Fixed offsets can still be set through the legacy `parameters` prop. Legacy callbacks remain supported, with their units rounded to an integer on both backends.

### luma.gl v10[​](#lumagl-v10 "Direct link to luma.gl v10")

Update direct luma.gl dependencies to `~10.0.6`. For custom canvas integrations, handle a null return from `getCurrentFramebuffer()` when the canvas is empty.

The WebGL and WebGPU adapters are now part of `@luma.gl/core`. Replace imports from `@luma.gl/webgl` and `@luma.gl/webgpu` with `@luma.gl/core/webgl` and `@luma.gl/core/webgpu`. WebGL debugging tools move to `@luma.gl/core/webgl-debug`. Use string-valued GPU parameters in deck.gl.

Import `postProcessGLTF` from `@luma.gl/engine/gltf`; the legacy loaders.gl postprocessor dependency is no longer needed.

`@luma.gl/shadertools` becomes `@luma.gl/shaders`. The glTF, effects, text, splats, and Arrow rendering integrations move to the corresponding `@luma.gl/engine` subpaths. Use `@luma.gl/engine/text/2d` for the 2D renderer and `@luma.gl/engine/text/fonts` for font atlases.

Import typed GPU columns and command graphs from `@luma.gl/graph/api`, which replaces the `/gpu-data`, `/gpu-tables`, `/gpu-core`, and `/gpu-graph` entry points. Graph inspectors are available from `@luma.gl/graph/api/diagnostics`. Use `@luma.gl/graph/gpgpu` for evaluator operations. WebGPU evaluator operations use `/gpgpu/webgpu`. Arrow conversion helpers move to `@luma.gl/graph/arrow`. Test utilities move to `@luma.gl/core/test-utils`.

Replace `delete()` with `destroy()` on GPU resources such as textures and framebuffers. For glTF loaded through `createScenegraphsFromGLTF`, destroy the returned asset to release its shared geometry and materials.

`ShaderAssembler.getDefaultShaderAssembler()` is removed. Import `getShaderAssembler` from `@deck.gl/core` and call `getShaderAssembler('glsl')` or `getShaderAssembler('wgsl')` to register shared modules and injection targets. Deck installs its GLSL assembler as the default for luma models, preserving custom WebGL layers that construct models directly. For language-specific custom models, spread `this.getShaders(...)` into model options or pass `shaderAssembler: this.context.shaderAssembler`. Without deck's assembler, shader modules can throw `Unknown shader injection target vs:DECKGL_FILTER_GL_POSITION`.

Shader injections move from `inject` on modules or model options into native `ShaderPlugin` descriptors passed in `plugins`. Keep reusable shader source, uniforms, and dependencies in a `ShaderModule`; attach it as the plugin's `module` when it also contributes injections. Preserve inherited plugins when extending a layer:

```
const shaders = super.getShaders();

return {

  ...shaders,

  plugins: [...(shaders.plugins || []), {

    name: 'customFilter',

    injections: {'glsl:fs:DECKGL_FILTER_COLOR': 'color.a *= 0.5;'}

  }]

};
```

Register `ShaderInjectionTarget` descriptors with `addShaderInjectionTarget`, using `{name, stage, glsl: {parameters}, wgsl: {parameters}}` instead of signature strings. Declare plugin targets in `injectionTargets`. Use explicit `ShaderInjection` arrays for ordered injections and language-qualified keys for GLSL-only plugins. `Layer.getShaders` still installs picking injections when its `modules` includes deck's `picking` module. Custom models constructed outside that method must pass `plugins: [pickingPlugin]` from `@deck.gl/core` to install the picking module and its injections. `shadowPlugin` and the `shadow` module are deprecated, and `LightingEffect` shadows apply only to models created through `Layer.getShaders`; see [Shadows](#shadows).

`Layer.getModels()` now returns luma.gl `GPUVectorModel` instances, the common base of both rendering model classes. Narrow to `Model` when accessing material-specific APIs.

`RenderPassParameters.colorMask` is removed. Set `colorMask` on layer or model pipeline parameters instead. `LayersPassRenderOptions.colorMask` still applies to layer draws and preserves masked WebGL attachment clears.

`RenderPass.withParameters` is removed. For custom render-pass state overrides, save `renderPass.getParameters()`, apply overrides with `setParameters`, and restore the saved parameters in a `finally` block. Deck.gl handles this for layer and extension draws.

### loaders.gl and math.gl v5[​](#loadersgl-and-mathgl-v5 "Direct link to loaders.gl and math.gl v5")

Update direct loaders.gl dependencies to `~5.0.10` and math.gl dependencies to `~5.0.6`. Several packages are consolidated; update imports and declare the containing package as a dependency:

| Previous import                                                            | Replacement import                                                                                        |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@math.gl/web-mercator`                                                    | `@math.gl/geospatial/web-mercator`                                                                        |
| `@math.gl/arrow`                                                           | `@math.gl/core/arrow`                                                                                     |
| `@math.gl/expressions`                                                     | `@math.gl/sql/expressions`                                                                                |
| `@math.gl/expressions/sql`                                                 | `@math.gl/sql/parser`                                                                                     |
| `@math.gl/expressions/arrow`                                               | `@math.gl/sql/arrow`                                                                                      |
| `@loaders.gl/arrow`                                                        | `@loaders.gl/tables/arrow`                                                                                |
| `@loaders.gl/loader-utils`, `@loaders.gl/schema`, `@loaders.gl/polyfills`  | Corresponding subpaths of `@loaders.gl/core`                                                              |
| `@loaders.gl/csv`, `@loaders.gl/json`                                      | `@loaders.gl/tables/csv`, `@loaders.gl/tables/json`                                                       |
| `@loaders.gl/gltf`, `@loaders.gl/obj`                                      | `@loaders.gl/scene/gltf`, `@loaders.gl/scene/obj`                                                         |
| `@loaders.gl/las`, `@loaders.gl/ply`                                       | Corresponding subpaths of `@loaders.gl/pointclouds`                                                       |
| `@loaders.gl/mvt`                                                          | `@loaders.gl/tiles/mvt`                                                                                   |
| `@loaders.gl/tiles` or `@loaders.gl/tiles-3d` (3D tiles types and sources) | `@loaders.gl/tiles-3d/tileset`, `@loaders.gl/tiles-3d/tiles-3d-source`, `@loaders.gl/tiles-3d/i3s-source` |
| `ImageLoader` from `@loaders.gl/images`                                    | `@loaders.gl/images/image/bundled` for the bundled parser                                                 |
| `DracoWorkerLoader` from `@loaders.gl/scene`                               | `DracoLoader` from `@loaders.gl/scene/draco`                                                              |
| `ImageSource`, `WMSSource` from `@loaders.gl/ogc/wms`                      | `@loaders.gl/ogc/wms/bundled` for runtime values                                                          |
| `@loaders.gl/3d-tiles`, `@loaders.gl/i3s`                                  | Corresponding subpaths of `@loaders.gl/tiles-3d`                                                          |
| `@loaders.gl/terrain`, `@loaders.gl/wms`                                   | `@loaders.gl/raster/terrain`, `@loaders.gl/ogc/wms`                                                       |
| `@math.gl/types`                                                           | `@math.gl/core/types`                                                                                     |
| `@math.gl/core` (matrix and vector APIs)                                   | `@math.gl/core/matrix`                                                                                    |
| `@math.gl/sql`                                                             | `@math.gl/sql/query`                                                                                      |
| `@loaders.gl/core/scan`                                                    | `@loaders.gl/core/query`                                                                                  |
| `@math.gl/geospatial/projection/core`                                      | `@math.gl/geospatial/projection-core`                                                                     |
| `@math.gl/polygon`, `@math.gl/culling`                                     | `@math.gl/geometry/polygon`, `@math.gl/geometry/culling`                                                  |
| `@math.gl/projection`                                                      | `@math.gl/geospatial/projection`                                                                          |
| `@math.gl/sun`                                                             | `@math.gl/earth/sun`                                                                                      |

Loader options shared by all loaders move under `core`. Pass request options as `loadOptions.core.fetch`: a top-level `loadOptions.fetch` is no longer applied, so headers such as an API key are not sent.

```
new Tile3DLayer({

  loadOptions: {

    // Before: fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}

    core: {fetch: {headers: {'X-GOOG-API-KEY': YOUR_API_KEY}}}

  }

});
```

For `Tile3DLayer`, replace `loadOptions.tileset.maximumMemoryUsage`, in megabytes, with `cacheBytes`, in bytes. The old option is ignored. See [Load Options](https://deck.gl/next/docs/developer-guide/base-maps/using-with-3d-tiles.md#load-options).

Import vector and matrix namespaces such as `vec3` and `mat4` from `@math.gl/core/matrix`; their old subpaths are removed. Replace `WINDING.CLOCKWISE` and `WINDING.COUNTER_CLOCKWISE` with `'clockwise'` and `'counter-clockwise'`.

The `@loaders.gl/gis` helpers move to `@loaders.gl/core/geoarrow`: use `convertGeojsonToBinaryFeatureCollection` and `convertBinaryFeatureCollectionToGeojson` instead of `geojsonToBinary` and `binaryToGeojson`.

### Legacy meter sizes[​](#legacy-meter-sizes "Direct link to Legacy meter sizes")

The `legacyMeterSizes` option, a stop-gap added in v8.5 to keep the earlier approximate meter sizes in `MapView`, is removed. Setting it has no effect, and meter sizes always follow the Web Mercator projection.

| Removed                                                   | Use                                                                                                                                                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `legacyMeterSizes` in `MapView` and `WebMercatorViewport` | `radiusUnits`, `widthUnits` or `sizeUnits` set to `'common'` for sizes that should not vary with latitude. See the [unit system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md#supported-units) |
| `project.pseudoMeters` shader uniform                     | No replacement                                                                                                                                                                                                         |

### Viewport[​](#viewport "Direct link to Viewport")

#### CRS configuration[​](#crs-configuration "Direct link to CRS configuration")

`Viewport` now uses a resolved `crs` descriptor for coordinate conversions and distance scales, allowing the base class to work with different coordinate reference systems. Supply `crs` when constructing a geospatial `Viewport`; without it, the viewport uses local coordinates.

If you previously constructed `Viewport` with `longitude` and `latitude` to select Web Mercator, use `WebMercatorViewport` instead. These options belong to the geographic subclasses. Built-in `MapView`, `FirstPersonView`, and `GlobeView` retain their existing projection behavior.

#### Distance scales[​](#distance-scales "Direct link to Distance scales")

Distance scales now describe world units for any CRS, so the same API supports geographic degrees and projected linear units. For applications and custom viewport subclasses using `distanceScales` or `getDistanceScales()`:

* Use `unitsPerWorldUnit` and `unitsPerWorldUnit2` in place of `unitsPerDegree` and `unitsPerDegree2`.
* For the removed `degreesPerUnit` field, divide by the corresponding component of `unitsPerWorldUnit` instead.
* `ViewportOptions.distanceScales` accepts partial scales. Omitted `unitsPerWorldUnit` defaults to the CRS linear unit factors, or `[1, 1, 1]` without a CRS; omitted `unitsPerMeter` uses `unitsPerWorldUnit`. Both second-order arrays default to `[0, 0, 0]`.
* `metersPerUnit` is derived from `unitsPerMeter` to keep reciprocal scales consistent. Supply `unitsPerMeter` instead of a separate `metersPerUnit` value.

#### Subdivision resolution[​](#subdivision-resolution "Direct link to Subdivision resolution")

`viewport.resolution` now controls subdivision detail across CRSs with different units. Higher values generate finer geometry. It defaults to `0` (subdivision disabled), including for `GlobeView`, so applications can opt into the additional processing and memory overhead.

To retain an old degree step `d`, set `resolution: 360 / d`; for example, the former `GlobeView` default of 10 degrees becomes `resolution: 36`. Custom layers should use `viewport.getSubdivisionStep(sourceCrs)` for a step in their source CRS units instead of interpreting `viewport.resolution` directly.

### Widget[​](#widget "Direct link to Widget")

* A widget `id` of `''` or `null` now falls back to the widget's default id, as a view `id` already does. Previously two such widgets shared that id and replaced each other in the `WidgetManager`. Pass a non-empty `id` to tell widgets of the same type apart.

### Layer[​](#layer "Direct link to Layer")

#### Deprecated layer props[​](#deprecated-layer-props "Direct link to Deprecated layer props")

These props, deprecated since v7 and v8, are removed. Setting one no longer has any effect.

| Layer                                              | Removed           | Use                                   |
| -------------------------------------------------- | ----------------- | ------------------------------------- |
| `ScatterplotLayer`                                 | `strokeWidth`     | `getLineWidth`                        |
| `ScatterplotLayer`                                 | `outline`         | `stroked`                             |
| `ScatterplotLayer`, `ColumnLayer`, `GridCellLayer` | `getColor`        | `getFillColor` and `getLineColor`     |
| `PointCloudLayer`                                  | `radiusPixels`    | `pointSize`                           |
| `TextLayer`                                        | `backgroundColor` | `background` and `getBackgroundColor` |
| `PathLayer`, `TripsLayer`                          | `rounded`         | `jointRounded` and `capRounded`       |
| `GeoJsonLayer`                                     | `getRadius`       | `getPointRadius`                      |

#### `state.attributeManager`[​](#state "Direct link to state")

`layer.state.attributeManager` is removed. Call [`layer.getAttributeManager()`](https://deck.gl/next/docs/api-reference/core/layer.md#getattributemanager) in its place.

#### Coordinate and projection constants[​](#coordinate-and-projection-constants "Direct link to Coordinate and projection constants")

Layer coordinate systems now use CRS strings, allowing applications to declare their data's CRS directly. Pass strings such as `'lnglat'`, `'cartesian'`, or `'meter-offsets'` to `coordinateSystem`; `COORDINATE_SYSTEM` and `_PROJECTION_MODE` are no longer exported.

The `project` shader uniform `coordinateSystem` is renamed to `coordinateFrame` to distinguish packed attribute coordinates from the layer's source CRS. Shader coordinate-frame and projection-mode enums are internal to the module; meter and degree offsets select their own projection modes.

#### Coordinate origins[​](#coordinate-origins "Direct link to Coordinate origins")

Absolute layer CRSs, including WGS84 (`'lnglat'`), now support `coordinateOrigin` after `modelMatrix` and before projection, making the transform order consistent across source CRSs. If a nonzero origin was previously supplied but ignored, set it to `[0, 0, 0]` to preserve the rendered positions. Offset modes retain their geographic-anchor convention.

#### A5Layer[​](#a5layer "Direct link to A5Layer")

`A5Layer` now uses [A5](https://a5geo.org) v1, [which changes the cell index](https://a5geo.org/docs/upgrade-guide).

#### projectPosition[​](#projectposition "Direct link to projectPosition")

[`layer.projectPosition`](https://deck.gl/next/docs/api-reference/core/layer.md#projectposition) now uses simplified parameters when the input position is not in the layer's own CRS. Calls that use the layer's own CRS can continue to call `layer.projectPosition(position)`.

| v9.4 parameter         | v9.4 definition                                                                                           | v10 parameter      | v10 definition / behavior                                                                                 |
| ---------------------- | --------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------- |
| `coordinateSystem`     | Overrides target common-space anchor.                                                                     | (removed)          | Matches input CRS.                                                                                        |
| `fromCoordinateSystem` | Describes how to interpret the supplied position. Defaults to the layer's `coordinateSystem` prop.        | `coordinateSystem` | Describes how to interpret the supplied position. Defaults to the layer's `coordinateSystem` prop.        |
|                        |                                                                                                           | `sourceCrs`        | CRS descriptor for `coordinateSystem`. Defaults to the layer's resolved CRS.                              |
| `coordinateOrigin`     | Overrides target common-space anchor                                                                      | (removed)          | Matches input CRS origin                                                                                  |
| `fromCoordinateOrigin` | Origin added to the supplied position before projection. Defaults to the layer's `coordinateOrigin` prop. | `coordinateOrigin` | Origin added to the supplied position before projection. Defaults to the layer's `coordinateOrigin` prop. |

```
const layer = new GeoJsonLayer({

  id: 'mvt-2-1-0',

  coordinateSystem: 'OSMTile512',

  coordinateOrigin: [128, 0, 0],

  modelMatrix: new Matrix4().scale([128, 128, 1]),

});



// Before

const commonPosition1 = layer.projectPosition(mvtLocalPoint);

const commonPosition2 = layer.projectPosition(lnglat, {

  fromCoordinateSystem: 'lnglat',

  fromCoordinateOrigin: [0, 0, 0],

  modelMatrix: null

});



// After

const commonPosition1 = layer.projectPosition(mvtLocalPoint);

const sourceCrs = await projectionEngine.getCRS('EPSG:4326');

const commonPosition2 = layer.projectPosition(lnglat, {

  sourceCrs,

  coordinateOrigin: [0, 0, 0],

  modelMatrix: null

});
```

### Removed deprecated APIs[​](#removed-deprecated-apis "Direct link to Removed deprecated APIs")

| Removed                                                                  | Use                                                                                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `OPERATION` export                                                       | The strings `'draw'`, `'mask'` or `'terrain'` in the `operation` prop                                                             |
| `Layer.isPickable()`                                                     | `layer.props.pickable && layer.props.visible`                                                                                     |
| `Tile3DLayer` `loader` prop                                              | [`loaders`](https://deck.gl/next/docs/api-reference/geo-layers/tile-3d-layer.md#loaders), for example `loaders: [I3SLoader]` |
| `compare` on a `'function'` prop in a custom layer's `defaultProps`      | `ignore: false` in place of `compare: true`                                                                                       |
| `_Component` and `_ComponentState` exports of `@deck.gl/core` (internal) | No replacement                                                                                                                    |

### PathStyleExtension[​](#pathstyleextension "Direct link to PathStyleExtension")

With [`PathStyleExtension`](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md) dashes on, `geometry.uv.y` in `PathLayer` shaders is now the geometric distance along the segment, the same as without dashes. Custom shader injections that need the dash coordinate, which also counts Z movement and the parts of the segment removed by camera clipping, should read `vDashSegment.x` (position) and `vDashSegment.y` (segment length) under `#ifdef DASH_ENABLED`.

### Controller options in `onViewStateChange`[​](#controller-options-in-onviewstatechange "Direct link to controller-options-in-onviewstatechange")

The view state that [`onViewStateChange`](https://deck.gl/next/docs/api-reference/core/deck.md#onviewstatechange) receives no longer includes the controller options `maxBounds`, `maxBoundsPadding` and `rubberBand`, unless your view state sets them. Since v9.3 it included them, with a default `maxBounds` of `[[-Infinity, -90], [Infinity, 90]]` on `MapView`. If you read these from the view state, read them from your [`controller`](https://deck.gl/next/docs/api-reference/core/controller.md#options) options.

### Deck props set to `undefined`[​](#deck-props-set-to-undefined "Direct link to deck-props-set-to-undefined")

A [`Deck`](https://deck.gl/next/docs/api-reference/core/deck.md) prop set to `undefined`, in the constructor or in `setProps`, now uses its default value. In the constructor this is the same as leaving the prop out. In `setProps`, leaving a prop out still keeps its current value. Previously an explicit `undefined` replaced the default. For some props this threw an error or stopped rendering, such as a callback like `onAfterRender: debug ? callback : undefined`.

A few props behaved differently with `undefined`. To keep that behavior, pass these instead:

| Prop                              | `undefined` now              | To get the previous behavior                                |
| --------------------------------- | ---------------------------- | ----------------------------------------------------------- |
| `width`, `height`                 | `'100%'`                     | `null`, to leave the canvas size to your CSS                |
| `onError`                         | Logs the error (the default) | `null`, to ignore errors                                    |
| `debug`                           | `false`                      | `true`, to enable GPU debug mode                            |
| `layers`, `widgets` in `setProps` | Removes them                 | Leave the prop out of `setProps` to keep the current ones   |
| `useDevicePixels`                 | `true`                       | `false`, to render one canvas pixel per CSS pixel           |
| `touchAction`                     | `'none'`                     | The `touch-action` value you want, such as `'manipulation'` |

`null` is unchanged. Props without a default are also unchanged.

### Props removed in earlier releases[​](#props-removed-in-earlier-releases "Direct link to Props removed in earlier releases")

deck.gl no longer logs a message when an application sets one of these props, which stopped working in v7 and v8. They are now ignored silently:

| Where                         | Removed                          | Use                                                                                                                        |
| ----------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Deck`                        | `onLayerHover`, `onLayerClick`   | `onHover`, `onClick`                                                                                                       |
| Any layer                     | Attributes passed as layer props | `data.attributes`                                                                                                          |
| `shaderAttributes` definition | `offset`                         | `vertexOffset` or `elementOffset`                                                                                          |
| `PolygonLayer`                | `getLineDashArray`               | [`PathStyleExtension`](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md) and `getDashArray` |
| `Tile3DLayer`                 | `onTileLoadFail`                 | `onTileError`                                                                                                              |
| `TerrainLayer`                | `workerUrl`                      | `loadOptions.terrain.workerUrl`                                                                                            |

`getLineDashArray` and `workerUrl` are also removed from the `PolygonLayerProps` and `TerrainLayerProps` types.

### @deck.gl/test-utils[​](#deckgltest-utils "Direct link to @deck.gl/test-utils")

This applies if you call `testLayer` or `testLayerAsync` from `@deck.gl/test-utils` with `spies` and without `createSpy` or `resetSpy`. Tape and probe.gl support is removed, so those spies were made or reset with probe.gl's `makeSpy` and `restore()`, which are no longer the defaults; `@probe.gl/test-utils` is no longer a peer dependency. With Vitest, import from `@deck.gl/test-utils/vitest`, which creates spies with `vi.spyOn()`. With another framework, pass both `createSpy` and `resetSpy`; `resetSpy` is now required too, including when you already pass `createSpy: makeSpy`:

```
// Before

import test from 'tape-promise/tape';

import {testLayer} from '@deck.gl/test-utils';



test('MyLayer', t => {

  testLayer({

    Layer: MyLayer,

    testCases: [

      {

        props: {data},

        spies: ['updateState'],

        onAfterUpdate: ({spies}) => t.ok(spies.updateState.called, 'updateState called')

      }

    ]

  });

  t.end();

});



// After

import {test, expect} from 'vitest';

import {testLayer} from '@deck.gl/test-utils/vitest';



test('MyLayer', () => {

  testLayer({

    Layer: MyLayer,

    testCases: [

      {

        props: {data},

        spies: ['updateState'],

        onAfterUpdate: ({spies}) => expect(spies.updateState).toHaveBeenCalled()

      }

    ]

  });

});
```

The `Spy` type no longer has probe.gl's `restore`, `calls` and `called` fields. Use `mock.calls` or your framework's matchers.

## Upgrading to v9.4[​](#upgrading-to-v94 "Direct link to Upgrading to v9.4")

### GlobeView meter offsets[​](#globeview-meter-offsets "Direct link to GlobeView meter offsets")

Below zoom 12, `GlobeView` now applies camera and layer meter offsets east, north and up, matching `MapView`. If your application compensated for the previous orientation, update its offsets or remove the compensating rotation.

### pydeck lighting[​](#pydeck-lighting "Direct link to pydeck lighting")

The obsolete `pydeck.LightSettings` binding has been removed. It serialized the `lightSettings` layer prop, which deck.gl has not supported since v7. Use deck-level lighting effects instead:

```
import pydeck as pdk



lighting = pdk.Effect(

    "LightingEffect",

    ambient=pdk.Effect("AmbientLight", intensity=0.6),

    sun=pdk.Effect("SunLight", timestamp=1564696800000, _shadow=True),

)

pdk.Deck(layers=[layer], effects=[lighting])
```

### Controller touch gestures[​](#controller-touch-gestures "Direct link to Controller touch gestures")

The `touchRotate` controller option is deprecated. Historically, `touchRotate: true` enabled two touchscreen gestures: a two-finger twist changed bearing, and a two-finger vertical drag changed pitch.

`touchRotate: true` is now treated as an alias for `multiTouchDrag: 'rotate'`. This preserves the existing twist and vertical-drag behaviors, and also allows a horizontal two-finger drag to change bearing. If both options are supplied, `multiTouchDrag` takes precedence. Trackpad gestures still require the separate `trackpadGesture: true` opt-in.

Use `multiTouchDrag: 'rotate'` instead:

```
// Before

controller: {

  touchRotate: true

}



// After

controller: {

  multiTouchDrag: 'rotate'

}
```

#### `pickMultipleObjects()` pick depth limits[​](#pickmultipleobjects-pick-depth-limits "Direct link to pickmultipleobjects-pick-depth-limits")

For layers that use built-in shader instance ids instead of explicit picking index buffers, `pickMultipleObjects()` now only guarantees the default `depth` of 10 unique objects per layer. Applications that call `pickMultipleObjects()` with a custom `depth` above the default may receive duplicate results for these layers. Layers with explicit picking index buffers keep their previous buffer-mutation behavior.

### `instancePickingColors` attribute is no longer automatically generated[​](#instancepickingcolors-attribute-is-no-longer-automatically-generated "Direct link to instancepickingcolors-attribute-is-no-longer-automatically-generated")

Most built-in and custom instanced layers now derive picking colors from built-in shader instance ids, meaning the default `instancePickingColors` attribute is no longer automatically generated by deck.gl.

In rare cases, custom WebGL layer shaders may need an update if they explicitly read the `instancePickingColors` attribute.

* In such cases, use the new picking shader helper functions to derive the color from the instance id, for example `picking_setPickingColorFromInstanceID()` in GLSL or `picking_getPickingColorFromIndex(instanceIndex)` in WGSL.
* However, if the logical picking id is different from the rendered instance id, layers can register and populate an explicit `rowIndexes` attribute.

### FillStyleExtension[​](#fillstyleextension "Direct link to FillStyleExtension")

Pattern atlas orientation previously aligned with the orientation of common space (bottom-left origin for most viewports), result in vertically flipped patterns from the supplied image. They now align with the screen space.

### PathStyleExtension[​](#pathstyleextension-1 "Direct link to PathStyleExtension")

`highPrecisionDash` is deprecated. Use `dashMode: 'path'` instead, which draws the same way:

```
// Before

new PathStyleExtension({highPrecisionDash: true});

// After

new PathStyleExtension({dashMode: 'path'});
```

See [Choosing a dash mode](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md#choosing-a-dash-mode) for when to use `'path'` or `'segment'`.

### TerrainLayer and MVTLayer heights[​](#terrainlayer-and-mvtlayer-heights "Direct link to TerrainLayer and MVTLayer heights")

Starting in v9.4.1, `TerrainLayer`, extruded `MVTLayer` features and other layers using the `'cartesian'` coordinate system in a `MapView` look taller below zoom 12, by about 1.4x at 46° latitude and 2x at 60°. They were previously drawn too flat, and their height jumped when zooming past 12. If you raised `elevationScale` to make up for it, lower it again.

## Upgrading to v9.3[​](#upgrading-to-v93 "Direct link to Upgrading to v9.3")

Upgraded dependencies to [luma.gl v9.3](https://luma.gl/docs/upgrade-guide) and [loaders.gl v4.4](https://loaders.gl/docs/upgrade-guide). Your app may be affected if it contains custom layers.

### OrthographicView[​](#orthographicview "Direct link to OrthographicView")

Supplying a 2D array to `zoom` for per-axis zoom has been deprecated.

```
// Before

new Deck({

  views: new OrthographicView({controller: {zoomAxis: 'X'}}),

  viewState: {

    target: [0, 0, 0],

    zoom: [0, 2]

  },

});



// After

new Deck({

  views: new OrthographicView({controller: {zoomAxis: 'X'}}),

  viewState: {

    target: [0, 0, 0],

    zoomX: 0,

    zoomY: 2

  },

});
```

`zoom: [number, number]` will continue to work for the rest of v9.x if `zoomX` and `zoomY` are undefined. However, if you mutate `zoom` in the `onViewStateChange` callback, the change will not be picked up because `OrthographicController` always returns `zoomX` and `zoomY` which override `zoom`.

### @deck.gl/mapbox[​](#deckglmapbox-1 "Direct link to @deck.gl/mapbox")

* The experimental `_renderLayersInGroups` prop has been removed from `MapboxOverlay`. In interleaved mode, layers are now always rendered in groups by `beforeId` or `slot`, enabling cross-layer extension handling (e.g. MaskExtension, CollisionFilterExtension) by default. If you were using `_renderLayersInGroups: true`, simply remove the prop.
* Note: extensions that require shared rendering context (MaskExtension, CollisionFilterExtension) only work between layers in the same group. Ensure affected layers share the same `beforeId` or `slot` value.

### @deck.gl/arcgis[​](#deckglarcgis "Direct link to @deck.gl/arcgis")

`DeckRenderer` now integrates with ArcGIS `SceneView` through `RenderNode` instead of `externalRenderers`.

If your app uses 3D ArcGIS integration, migrate as follows:

* Load `esri/views/3d/webgl/RenderNode` instead of `esri/views/3d/externalRenderers`.
* If you pass a custom `esri` object to `loadArcGISModules`, make sure it exposes `esri.views['3d'].webgl.RenderNode`.
* Remove `externalRenderers.add(sceneView, renderer)`. `DeckRenderer` now self-registers as a `RenderNode`.
* `SceneView` integration still requires `viewingMode: 'local'`.
* If you are loading ArcGIS via `esri-loader`, consider pinning the ArcGIS JS API script with `loadScriptOptions` (for example, `{url: 'https://js.arcgis.com/4.32/'}`) to avoid unintentional version drift.

```
// Before

loadArcGISModules([

  'esri/Map',

  'esri/views/SceneView',

  'esri/views/3d/externalRenderers'

]).then(({DeckRenderer, modules}) => {

  const [ArcGISMap, SceneView, externalRenderers] = modules;

  const sceneView = new SceneView({

    map: new ArcGISMap({basemap: 'dark-gray-vector'}),

    viewingMode: 'local'

  });



  const renderer = new DeckRenderer(sceneView, {layers});

  externalRenderers.add(sceneView, renderer);

});



// After

loadArcGISModules([

  'esri/Map',

  'esri/views/SceneView',

  'esri/views/3d/webgl/RenderNode'

], {

  url: 'https://js.arcgis.com/4.32/'

}).then(({DeckRenderer, modules}) => {

  const [ArcGISMap, SceneView] = modules;

  const sceneView = new SceneView({

    map: new ArcGISMap({basemap: 'dark-gray-vector'}),

    viewingMode: 'local'

  });



  new DeckRenderer(sceneView, {layers});

});
```

### Widgets[​](#widgets "Direct link to Widgets")

The following widgets have breaking changes in v9.3:

* `ViewSelectorWidget` - removed. Use new [SelectorWidget](https://deck.gl/next/docs/api-reference/widgets/selector-widget.md) instead.
* `FpsWidget` - removed. Use [StatsWidget](https://deck.gl/next/docs/api-reference/widgets/stats-widget.md) instead.
* [InfoWidget](https://deck.gl/next/docs/api-reference/widgets/info-widget.md) - no longer experimental (removed underscore in export); `mode: 'static'` is removed and functionality is replaced by [PopupWidget](https://deck.gl/next/docs/api-reference/widgets/popup-widget.md).
* [SplitterWidget](https://deck.gl/next/docs/api-reference/widgets/splitter-widget.md) - configs are moved to a new prop `viewLayout` for more flexible controls. `onChange` callback signature is changed. See documentation for details.
* [ContextMenuWidget](https://deck.gl/next/docs/api-reference/widgets/context-menu-widget.md) - no longer experimental (removed underscore in export)
* [ThemeWidget](https://deck.gl/next/docs/api-reference/widgets/theme-widget.md) - no longer experimental (removed underscore in export)
* [LoadingWidget](https://deck.gl/next/docs/api-reference/widgets/loading-widget.md) - no longer experimental (removed underscore in export)

## Upgrading to v9.1[​](#upgrading-to-v91 "Direct link to Upgrading to v9.1")

### User input handling[​](#user-input-handling "Direct link to User input handling")

* The main gesture recognition library, [mjolnir.js](https://visgl.github.io/mjolnir.js), is upgraded to v3.0. Hammer.js is no longer an (indirect) dependency, due to its lack of maintenance and various issues with SSR and test environments.

* The default gesture to manipulate viewport `pitch` by touch has been changed from three-finger to two-finger dragging vertically. You can revert this behavior by setting the [eventRecognizerOptions](https://deck.gl/next/docs/api-reference/core/deck.md#eventrecognizeroptions) prop of `Deck`:

  ```
  eventRecognizerOptions: {

    multipan: {pointers: 3}

  }
  ```

* If your app already uses Deck's `eventRecognizerOptions` prop or implement a custom [Controller](https://deck.gl/next/docs/api-reference/core/controller.md), some events have been renamed:

  * `tripan` -> `multipan`
  * `tap` -> `click`
  * `doubletap` -> `dblclick`

### Globe View[​](#globe-view "Direct link to Globe View")

Breaking changes:

* The `zoom` value is now interpreted differently to match MapLibre's behavior. The appearance adapts based on `latitude`.

### Aggregation layers[​](#aggregation-layers "Direct link to Aggregation layers")

Breaking changes:

* `GPUGridLayer` is removed. Use `GridLayer` with `gpuAggregation: true`.
* `CPUGridLayer` is removed. Use `GridLayer` with `gpuAggregation: false`.
* If you are supplying a custom [hexagonAggregator](https://deck.gl/next/docs/api-reference/aggregation-layers/hexagon-layer.md#hexagonaggregator) to `HexagonLayer`, its function signiature has changed.
* `HexagonLayer`'s sub layer is renamed `<id>-cells` and is no longer a vanilla `ColumnLayer`. If you were overriding the sub layer class with your own, please open a Discussion on GitHub for support.

### LightingEffect[​](#lightingeffect "Direct link to LightingEffect")

* `PointLight.attenuation` was previously ignored. To retain old behavior, use the default (`[1, 0, 0]`).

### Uniform buffers[​](#uniform-buffers "Direct link to Uniform buffers")

GLSL shaders that take inputs via WebGL1-style uniforms need to be migrated to use uniform buffers instead. For example:

```
// Global uniform

uniform float opacity;



// UBO

uniform layerUniforms {

  uniform float opacity;

} layer;
```

The [ShaderModule](https://luma.gl/docs/api-reference/shadertools/shader-module) class is used to encapsulate and inject the uniforms, as well as providing using useful type checks. It maps (typed) props to bindings and uniforms defined in the UBO block, which [ShaderInputs](https://luma.gl/docs/api-reference/engine/shader-inputs) uses to update bindings and uniform buffers on the GPU.

See [layerUniforms](https://github.com/visgl/deck.gl/blob/master/modules/core/src/shaderlib/misc/layer-uniforms.ts) for an example.

Layers need to be modified:

* `getShaders()` needs to additionally return the `ShaderModule` that defines the UBO
* Instead of calling `model.setUniforms` (or `model.setBindings`) use `model.shaderInputs.setProps` to update the UBO with props

For more information see [presentation](https://docs.google.com/presentation/d/1OcjA_hdu6vEvL_nxm7ywnXZQbMr5eR4R_L-wcz6K0HI/) ([recording](https://www.youtube.com/watch?v=ei6scnRpNhU))

## Upgrading to v9.0[​](#upgrading-to-v90 "Direct link to Upgrading to v9.0")

**Before you upgrade: known issues**

The following issues are known and can be expected to resolve in a 9.0 patch:

* GPU aggregation is not working for the following layers: `ScreenGridLayer`, `GPUGridLayer`, `GridLayer`

### Typescript[​](#typescript "Direct link to Typescript")

Typescript is now enabled on all modules. The `'@deck.gl/xxx/typed'` packages are removed.

```
// deck.gl v9

import {Deck} from '@deck.gl/core'



// deck.gl v8

import {Deck} from '@deck.gl/core/typed'
```

### @deck.gl/core and luma.gl v9 Updates[​](#deckglcore-and-lumagl-v9-updates "Direct link to @deck.gl/core and luma.gl v9 Updates")

The biggest changes in deck.gl v9 are due to the upgrade to the luma.gl v9 API. Fortunately, deck.gl encapsulates most of the luma.gl API so the changes to deck.gl applications should be limited, in particular if the application does not directly interact with GPU resources.

For more information read the [luma v9 porting guide](https://luma.gl/docs/legacy/porting-guide)

#### External GL Context[​](#external-gl-context "Direct link to External GL Context")

To reuse an existing WebGL2 context, attach it to a luma.gl [Device](https://luma.gl/docs/api-reference/core/device) and pass the device to `Deck` instead of `gl`.

```
// deck.gl v9

import {Deck} from '@deck.gl/core'

import {luma} from '@luma.gl/core'

import {webgl2Adapter} from '@luma.gl/webgl'



const canvas = document.querySelector<HTMLCanvasElement>('#myCanvas');

const gl = canvas?.getContext('webgl2');

if (!gl) throw new Error('WebGL2 context unavailable');



const device = await luma.attachDevice(gl, {adapters: [webgl2Adapter]});

new Deck({device});
```

```
// deck.gl v8

import {Deck} from '@deck.gl/core/typed'



const canvas = document.getElementById('myCanvas');



new Deck({ 

  gl: canvas.getContext('webgl2')

});
```

#### GL Options and Device Initialization[​](#gl-options-and-device-initialization "Direct link to GL Options and Device Initialization")

* `DeckProps.glOptions (WebGLContextAttributes)` should be replaced with `DeckProps.deviceProps.webgl`: [WebGLContextAttributes](https://luma.gl/docs/api-reference/core/device#webglcontextattributes)
* `DeckProps.glOptions.preserveDrawingBuffers` is now set by default, and does not need to be overridden.
* `DeckProps.glOptions.powerPreference` is now set to `'high-performance'` by default, and does not need to be overridden.
* `DeckProps.onWebGLInitialized` callback is now `DeckProps.onDeviceInitialized`.

```
// deck.gl v9

import {Deck} from '@deck.gl/core'



new Deck({

  deviceProps: {

    type: 'webgl', 

    // powerPreference: 'high-performance' is now set by default

    webgl: {

      stencil: true

      // preserveDrawingBuffers: true is now set by default

    }

  },

  onDeviceInitialized: (device) => {

    const gl = device.handle // WebGL2RenderingContext when using a webgl device

  }

});



// deck.gl v8

import {Deck} from '@deck.gl/core/typed'



new Deck({

  glOptions: {

    stencil: true,

    preserveDrawingBuffers: true,

    powerPreference: 'high-performance'

  },

  onWebGLInitialized: (gl) => {}

});
```

#### GPU Parameters[​](#gpu-parameters "Direct link to GPU Parameters")

`DeckProps.parameters`, `LayerProps.parameters`, and `LayerProps.textureParameters` no longer use WebGL constants, but instead use (WebGPU style) [string constants](https://luma.gl/docs/api-reference/core/parameters/):

```
// deck.gl v9 using string constants

import {Deck} from '@deck.gl/core'

new Deck({

  parameters: {

    blendColorOperation: 'add',

    blendColorSrcFactor: 'src-alpha',

    blendColorDstFactor: 'one',

    blendAlphaOperation: 'add',

    blendAlphaSrcFactor: 'one-minus-dst-alpha',

    blendAlphaDstFactor: 'one'

  }

})
```

#### Custom Layers[​](#custom-layers "Direct link to Custom Layers")

Model creation needs to adapt to the [luma.gl v9 API](https://luma.gl/docs/upgrade-guide):

```
class MyLayer {

  getModel() {

    return new Model(

      // Replaces this.context.gl

      this.context.device,

      {

        // GLSL 1.00 shaders no longer supported, must be updated to GLSL 3.00

        vs,

        fs,

        // New in v9 Model API

        bufferLayout: this.getAttributeManager().getBufferLayouts(),

        // Replaces GL constant `drawMode`

        topology: 'triangle-strip'

      }

    );

  }

}
```

While the 9.0 release of deck.gl does not yet support WebGPU, our goal is to enable WebGPU soon in a 9.x release. A number of changes will be required to deck.gl curtom layers:

* deck.gl now uses uniform buffers instead of global uniforms. It is not yet required to use uniform buffers but it will be necessary if you would like to run deck.gl on WebGPU in future releases.
* When defining an attribute, `type` is now a WebGPU-style [string format](https://luma.gl/docs/api-guide/gpu/gpu-attributes#vertexformat) instead of GL constant, and `divisor` is replaced by `stepMode`. See [AttributeManager.add](https://deck.gl/next/docs/api-reference/core/attribute-manager.md#add)
* WebGL draw modes `GL.TRIANGLE_FAN` and `GL.LINE_LOOP` are not supported on WebGPU. Select a different topology when creating geometries.
* The luma picking module now [uses uniform buffers](https://github.com/visgl/luma.gl/blob/master/modules/shadertools/src/modules/engine/picking/picking.ts#L34-L50). To access picking state in shaders use `picking.isActive` rather than `picking_isActive`

#### Additional Changes[​](#additional-changes "Direct link to Additional Changes")

* When providing [binary data attributes](https://deck.gl/next/docs/api-reference/core/layer.md#data), `type` is now a WebGPU-style [string format](https://luma.gl/docs/api-guide/gpu/gpu-attributes#vertexformat) instead of a GL constant.
* GPU resources should no longer be created by directly instantiating classes. For example, instead of `new Buffer(gl)` use `device.createBuffer()`, instead of `new Texture()` use `device.createTexture()`. See [Device methods](https://luma.gl/docs/api-reference/core/device#methods).

### @deck.gl/mapbox[​](#deckglmapbox-2 "Direct link to @deck.gl/mapbox")

`MapboxLayer` has been removed. Use `MapboxOverlay` instead.

```
// deck.gl v9

import {MapboxOverlay} from '@deck.gl/mapbox'

map.addControl(new MapboxOverlay({

  interleaved: true,

  layers: [new ArcLayer({...})]

}))

// deck.gl v8

import {MapboxLayer} from '@deck.gl/mapbox'

map.addLayer(new MapboxLayer({type: ArcLayer, ...}))
```

### @deck.gl/carto[​](#deckglcarto "Direct link to @deck.gl/carto")

* `CartoLayer` has been removed. Use a [Data Source](https://deck.gl/next/docs/api-reference/carto/data-sources.md) in combination with an [appropriate Layer](https://deck.gl/next/docs/api-reference/carto/overview.md#custom-layers-connected-to-carto-datasource) instead.
* `setDefaultCredentials` has been removed. Authentication is now passed to the [Data Source](https://deck.gl/next/docs/api-reference/carto/data-sources.md).
* `fetchLayerData` has been replaced by `query`. Find [a working example here](https://deck.gl/next/docs/api-reference/carto/overview.md)

```
// deck.gl v9

import {VectorTileLayer} from '@deck.gl/carto';

import {vectorQuerySource} from '@carto/api-client';

const data = vectorQuerySource({

  accessToken: 'XXX',

  connectionName: 'carto_dw',

  sqlQuery: 'SELECT * FROM cartobq.testtables.points_10k',

});

const layer = new VectorTileLayer({data, ...styleProps});



// deck.gl v8

import {CartoLayer, setDefaultCredentials, MAP_TYPES} from '@deck.gl/carto';

setDefaultCredentials({accessToken: 'XXX'});

const layer = new CartoLayer({

  type: MAP_TYPES.QUERY,

  connection: 'carto_dw',

  data: 'SELECT * FROM cartobq.testtables.points_10k',

  ...styleProps

});
```

### loaders.gl[​](#loadersgl "Direct link to loaders.gl")

loaders.gl dependencies are updated to v4. Although most version differences are handled internal to deck.gl, some changes may be required for applications that work directly with loaders:

* If an application imports `@loaders.gl/*` sub packages to load specific data formats, they should be upgraded from v3.x to v4.x.
* If the layer prop `dataTransform` is used to pre-process data, the loaded data object might have changed. For example, `CSVLoader` now yields [a new table format](https://loaders.gl/docs/specifications/category-table).
* For a complete list of breaking changes and improvements, see [loaders.gl 4.0 upgrade guide](https://loaders.gl/docs/upgrade-guide#upgrading-to-v40).

### Others[​](#others "Direct link to Others")

* `Deck.pickObjects()` - minor breaking change: if the same `data` is used by multiple top-level layers (e.g. a `ScatterplotLayer` and a `TextLayer`) that are visible in the picking bounds, `pickObjects` will yield one result for each picked object+layer combination, instead of one result for each picked object in previous versions.
* Custom effects: the `Effect` interface has changed. `preRender` and `postRender` no longer receives device/context as an argument, implement the `setup()` lifecycle method instead.

## Upgrading from deck.gl v8.8 to v8.9[​](#upgrading-from-deckgl-v88-to-v89 "Direct link to Upgrading from deck.gl v8.8 to v8.9")

#### Breaking changes[​](#breaking-changes "Direct link to Breaking changes")

* `TextLayer`'s `maxWidth` is now relative to the text size. This change aims to make this prop more intuitive to use. If you have been using this prop in previous versions, divide its value by `64` (or `fontSettings.fontSize` if it's set manually).
* `BitmapLayer` now handles translucent pixels correctly. In previous versions alpha was applied twice, leading to overly dim colors.
* `GoogleMapsOverlays` now also triggers `onClick` for rightclick events. To filter out these events check for `event.srcEvent.domEvent.button === 2` in `onClick`.
* Some dependencies are upgraded to their next major version, including `@mapbox/tiny-sdf` and `d3-*`. This upgrade is necessary because certain security vulnerabilities in these packages are only fixed in the latest versions. Unfortunately, they became [ES modules](https://nodejs.org/api/packages.html) and no longer support `require()` from the commonjs entry point. This will break Server Side Rendering in frameworks such as Next.js. To mitigate this, you must exclude deck.gl from SSR either by framework config or by using dynamic import. See [here](https://deck.gl/next/docs/get-started/using-with-react.md#using-deckgl-with-ssr) for details.

***

## Upgrading from deck.gl v8.7 to v8.8[​](#upgrading-from-deckgl-v87-to-v88 "Direct link to Upgrading from deck.gl v8.7 to v8.8")

#### Breaking changes[​](#breaking-changes-1 "Direct link to Breaking changes")

* In order to generalize the `TileLayer` to work with non-OSM indexing systems, the `Tile` class no longer has `x`, `y`, and `z` as top level properties, but instead an `index` property with shape `{x, y, z}`. This affects the following callback props:

  <!-- -->

  * `getTileData({x, y, z, ...opts})` --> `getTileData({index: {x, y, z}, ...opts})`
  * `onViewportLoad(tiles)`
  * `onTileLoad(tile)`
  * `onTileUnload(tile)`
  * `onTileError(tile)`
  * `pickingInfo.tile` returned by `onHover`, `onClick` etc.

* `TileLayer` and `MVTLayer` that render extruded GeoJSON content must set the [zRange](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#zrange) prop. See documentation for details.

* The base `Effect` class is removed. Custom effects should implement the new `interface Effect` in TypeScript.

#### CARTO[​](#carto "Direct link to CARTO")

* `format` prop is removed from `CartoLayer`, with `format` is fixed to `'tilejson'`. `CartoLayer` no longer creates non-tiled layers. Use the `fetchLayerData` function with `GeoJSONLayer` for static queries and tables.

## Upgrading from deck.gl v8.6 to v8.7[​](#upgrading-from-deckgl-v86-to-v87 "Direct link to Upgrading from deck.gl v8.6 to v8.7")

#### Deprecations[​](#deprecations "Direct link to Deprecations")

##### Core[​](#core "Direct link to Core")

* `H3HexagonLayer` now uses flat shading when it renders a `ColumnLayer`. This change improves the visual consistency when using `highPrecision: 'auto'`. To revert to the old behavior, set the following prop:

  ```
  _subLayerProps: {

    'hexagon-cell': {flatShading: false}

  }
  ```

* `H3ClusterLayer` sublayer is now called `'cell'` not `'cluster-region'`

##### CARTO[​](#carto-1 "Direct link to CARTO")

* `CartoBQTilerLayer` is removed. Use `CartoLayer` instead with `type` set to `MAP_TYPES.TILESET`.
* `CartoSQLLayer` is removed. Use `CartoLayer` instead with `type` set to `MAP_TYPES.QUERY`.
* `API_VERSIONS.V3` is the default for the CARTO module API calls. Use `setDefaultCredentials` to explicitly specify `V2`.

## Upgrading from deck.gl v8.5 to v8.6[​](#upgrading-from-deckgl-v85-to-v86 "Direct link to Upgrading from deck.gl v8.5 to v8.6")

### Changes to layer prop defaults[​](#changes-to-layer-prop-defaults "Direct link to Changes to layer prop defaults")

* `H3HexagonLayer`'s `highPrecision` prop now defaults to `'auto'`. Explicitly setting `highPrecision: false` now forces the layer to use low-precision (instanced rendering) mode.
* `MVTLayer`'s `binary` prop now defaults to `true`.

### Meter size projection[​](#meter-size-projection "Direct link to Meter size projection")

Dimensions (radius/width/size) that are defined in meters are now projected accurately in the `MapView` according to the Web Mercator projection. This means that scatterplot radius, path widths etc. may now appear larger than they used to at high latitudes, reflecting the [distortion of the Mercator projection](https://en.wikipedia.org/wiki/Mercator_projection#/media/File:Mercator_with_Tissot's_Indicatrices_of_Distortion.svg). The visual difference is visible when viewing a dataset covering a large range of latitudes on a global scale.

This change is technically a bug fix. However, if you have been using meter sizes to visualize non-cartographic values (e.g. population, income), the Mercator distortion may be undesirable. If this is the case, consider moving to `radiusUnits`/`widthUnits`/`sizeUnits`: `'common'`, as detailed in the updated documentation on the [unit system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md#supported-units).

As a stop-gap measure, applications can revert to the old projection behavior with the following prop on `Deck`/`DeckGL`:

```
views: new MapView({legacyMeterSizes: true})
```

Note that this flag may be removed in a future release.

### Layer filtering[​](#layer-filtering "Direct link to Layer filtering")

* `H3HexagonLayer`'s `highPrecision` prop default value is changed to `'auto'`. Setting `highPrecision` to `false` now forces instanced rendering. See updated [layer documentation](https://deck.gl/next/docs/api-reference/geo-layers/h3-hexagon-layer.md#highprecision) for details.

* `layerFilter` is now only called with top-level layers. For example, if you have a `GeoJsonLayer` with `id: 'regions'`, in previous versions the callback would look like:

  ```
  layerFilter: ({layer, viewport}) => {

    if (layer.id.startsWith('regions')) {

      // regions-points, regions-polygons, etc.

      return viewport.id === 'main';

    }

    return true;

  }
  ```

  Now the callback can be:

  ```
  layerFilter: ({layer, viewport}) => {

    if (layer.id === 'region') {

      // everything rendered by the GeoJsonLayer

      return viewport.id === 'main';

    }

    return true;

  }
  ```

  This change is intended to make this callback easier to use for the most common use cases. Using this callback to filter out specific nested sub layers is no longer supported. Instead, you need to either set the [\_subLayerProps](https://deck.gl/next/docs/api-reference/core/composite-layer.md#_sublayerprops) prop (stock layer) or implement the [filterSubLayer](https://deck.gl/next/docs/api-reference/core/composite-layer.md#filtersublayer) method (custom layer).

* If a composite layer has `visible: false`, all of the layers generated by it will also be hidden regardless of their own `visible` prop. In previous versions, a descendant layer may be visible as long as it has `visible: true`, which often led to confusing behavior if a composite layer does not propagate its props correctly.

## Upgrading from deck.gl v8.4 to v8.5[​](#upgrading-from-deckgl-v84-to-v85 "Direct link to Upgrading from deck.gl v8.4 to v8.5")

### Transpilation[​](#transpilation "Direct link to Transpilation")

The module entry point is now only lightly transpiled for the most commonly used evergreen browsers. This change offers significant savings on bundle size. If your application needs to support older browsers such as IE 11, make sure to include `node_modules` in your babel config.

### Layers[​](#layers "Direct link to Layers")

#### Breaking changes[​](#breaking-changes-2 "Direct link to Breaking changes")

* A bug is fixed in projecting sizes in billboard mode. Pixel sizes now match their CSS counterparts and objects now have the same size whether in billboard mode or not. As a result, some items are now 1.5 times bigger than they used to be in many common cases, because previously you didn't get the sizes you were asking for. This change affects the following layers when used with a `MapView`:

  * `ArcLayer`, `LineLayer` and `PointCloudLayer`
  * `IconLayer` and `TextLayer` with the default `billboard` prop
  * `PathLayer` with `billboard: true`

  After upgrading to v8.5, in order to maintain the same appearance in these cases, you need to multiply the objects' width/size by `2/3`. This can be done by either changing the accessor (`getWidth`/`getSize`) or the scaling prop (`sizeScale`/`widthScale`).

* `TextLayer`'s default `fontSettings` have changed. When using `sdf`, the default `buffer` is now `4` and the default `radius` is now `12`.

* `GeoJsonLayer`'s `lineJointRounded` prop now only controls line joints. To use rounded line caps, set `lineCapRounded` to `true`.

* Dashed lines via `PathStyleExtension` now draw rounded dash caps if `capRounded` is `true`.

* `@deck.gl/geo-layers` now depends on `@deck.gl/extensions`.

* `HeatmapLayer`'s `colorDomain` prop has redefined the unit of its values. See updated [layer documentation](https://deck.gl/next/docs/api-reference/aggregation-layers/heatmap-layer.md) for details.

* `TileLayer` no longer uses `tileSize` to offset zoom in non-geospatial views. It is recommended to use the new `zoomOffset` prop to affect the `zoom` resolution at which tiles are fetched.

* `MVTLayer` and `TerrainLayer`'s default loaders no longer support parsing on the main thread. This does not change the layers' default behavior, just reduces the bundle size by dropping unused code. Should you need to use the layers in an environment where web worker is not available, or debug the loaders, follow the examples in [loaders and workers](https://deck.gl/next/docs/developer-guide/loading-data.md#loaders-and-web-workers).

* `TerrainLayer`'s `workerUrl` prop is removed, use `loadOptions.terrain.workerUrl` instead.

#### Deprecations[​](#deprecations-1 "Direct link to Deprecations")

* `TextLayer`'s `backgroundColor` prop is deprecated. Use `background: true` and `getBackgroundColor` instead.
* `PathLayer`'s `rounded` prop is deprecated, replaced by two separate flags `jointRounded` and `capRounded`.
* `GeoJsonLayer`'s `getRadius` props is deprecated, replaced by `getPointRadius`.
* `CartoBQTilerLayer` is deprecated and will be removed in 8.6. Use `CartoLayer` instead with `type` set to `MAP_TYPES.TILESET`.
* `CartoSQLLayer` is deprecated and will be removed in 8.6. Use `CartoLayer` instead with `type` set to `MAP_TYPES.QUERY`.

### onError Callback[​](#onerror-callback "Direct link to onError Callback")

`Deck`'s default `onError` callback is changed to `console.error`. Explicitly setting `onError` to `null` now silently ignores all errors, instead of logging them to console.

### loaders.gl v3.0[​](#loadersgl-v30 "Direct link to loaders.gl v3.0")

deck.gl now depends on `@loaders.gl/core@^3.0.0`. It is strongly recommended that you upgrade all loaders.gl dependencies to v3 as v2.x loaders are not tested with the v3.0 core. Visit loaders.gl's [upgrade guide](https://loaders.gl/docs/upgrade-guide) for instructions on each loader module.

### OrbitView[​](#orbitview "Direct link to OrbitView")

`OrbitView` no longer allows `orbitAxis` to be specified in the view state. Set `orbitAxis` in the `OrbitView` constructor instead.

## Upgrading from deck.gl v8.3 to v8.4[​](#upgrading-from-deckgl-v83-to-v84 "Direct link to Upgrading from deck.gl v8.3 to v8.4")

### wrapLongitude[​](#wraplongitude "Direct link to wrapLongitude")

The behavior of `wrapLongitude` has changed. Before, setting this prop to `true` would project vertices to a copy of the map that is closer to the current center. Starting with v8.4, enabling this prop would "normalize" the geometry to the \[-180, 180] longitude range. See the following list for layer-specific changes:

* `LineLayer` and `ArcLayer`: always draw the shortest path between source and target positions. If the shortest path crosses the 180th meridian, it is split into two segments.
* Layers that draw each object with a single position anchor, e.g. `ScatterplotLayer`, `IconLayer`, `TextLayer`: move the anchor point into the `[-180, 180]` range.

This change makes layers render more predictably at low zoom levels. To draw horizontally continuous map with multiple copies of the world, use [MapView](https://deck.gl/next/docs/api-reference/core/map-view.md) with the `repeat` option:

```
new Deck({

  views: new MapView({repeat: true}),

  ...

})
```

### pickingInfo[​](#pickinginfo "Direct link to pickingInfo")

A legacy field `pickingInfo.lngLat` has been removed. Use `pickingInfo.coordinate` instead.

### Layers[​](#layers-1 "Direct link to Layers")

* `MVTLayer`'s `onHover` and `onClick` callbacks now yield the `info.object` feature coordinates in WGS84 standard.
* `ScenegraphLayer` now has built-in support for `GLTFLoader`. It's no longer necessary to call `registerLoaders` before using it.
* `SolidPolygonLayer` now enforces the winding order for outer polygons and holes. This ensures the correct orientation of an extruded polygon's surfaces, and therefore consistent culling and lighting effect results. This may change the visual outcome of your layers if the winding order was wrongly deduced in the previous versions. When using this layer with `_normalize: false`, a new prop `_windingOrder` can be used to specify the winding order used by your polygon data.
* `ColumnLayer` now enforces the winding order for vertices. This may change the lighting effect appearance in `HexagonLayer` and `H3HexagonLayer` slightly.
* `TileLayer`'s `onViewportLoad` callback now receives as argument an array of loaded [Tile](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md#tile) instances. At previous version the argument was an array of tile content.

## Upgrading from deck.gl v8.2 to v8.3[​](#upgrading-from-deckgl-v82-to-v83 "Direct link to Upgrading from deck.gl v8.2 to v8.3")

* The following is added to the default image loading options: `{imagebitmap: {premultiplyAlpha: 'none'}}` (previously `default`). This generates more visually similar outcome between `ImageBitmap` and `Image` formats (see changes in 8.2 below). You can override this behavior with the `loadOptions` prop of a layer. See [ImageLoader options](https://loaders.gl/docs/modules/images/api-reference/image-loader#options) for more information.

## Upgrading from deck.gl v8.1 to v8.2[​](#upgrading-from-deckgl-v81-to-v82 "Direct link to Upgrading from deck.gl v8.1 to v8.2")

* The `TileLayer` now rounds the current `zoom` to determine the `z` at which to load tiles. This will load less tiles than the previous version. You can adjust the `tileSize` prop to modify this behavior.
* Image URLs are now by default loaded in the `ImageBitmap` format, versus `Image` in the previous version. This improves the performance of loading textures. You may override this by supplying the `loadOptions` prop of a layer:

```
loadOptions: {

  image: {type: 'image'}

}
```

See [ImageLoader options](https://loaders.gl/docs/modules/images/api-reference/image-loader#options);

## Upgrading from deck.gl v8.0 to v8.1[​](#upgrading-from-deckgl-v80-to-v81 "Direct link to Upgrading from deck.gl v8.0 to v8.1")

### Breaking Changes[​](#breaking-changes-3 "Direct link to Breaking Changes")

* `s2-geometry` is no longer a dependency of `@deck.gl/geo-layers`. If you were using this module in an application, it needs to be explicitly added to package.json.
* deck.gl no longer crashes if one of the layers encounters an error during update and/or render. By default, errors are now logged to the console. Specify the `onError` callback to manually handle errors in your application.
* `Deck` now reacts to changes in the `initialViewState` prop. In 8.0 and earlier versions, this prop was not monitored after the deck instance was constructed. Starting 8.1, if `initialViewState` changes deeply, the camera will be reset. It is recommended that you use a constant for `initialViewState` to achieve behavior consistent with the previous versions.

##### Tile3DLayer[​](#tile3dlayer "Direct link to Tile3DLayer")

* A new prop `loader` needs to be provided, one of `CesiumIonLoader`, `Tiles3DLoader` from (`@loaders.gl/3d-tiles`) or `I3SLoader` from (`@loaders.gl/i3s`).
* The `loadOptions` prop is now used for passing all loaders.gl options, not just [`Tileset3D`](https://loaders.gl/docs/modules/tiles-3d/api-reference/tileset-3d#constructor). To revert back to the 8.0 behavior, use `{tileset: {throttleRequest: true}}`.
* `_ionAccessId` and `_ionAccesToken` props are removed. To render an ion dataset with `Tile3DLayer`, follow this example:

```
import {CesiumIonLoader} from '@loaders.gl/3d-tiles';

import {Tile3DLayer} from '@deck.gl/geo-layers';



// load 3d tiles from Cesium ion

const layer = new Tile3DLayer({

  id: 'tile-3d-layer',

  // tileset json file url

  data: 'https://assets.cesium.com/<ion_access_id>/tileset.json',

  loader: CesiumIonLoader,

  // https://cesium.com/docs/rest-api/

  loadOptions: {

    // https://loaders.gl/docs/modules/tiles-3d/api-reference/tileset-3d#constructor

    tileset: {

      throttleRequests: true

    },

    'cesium-ion': {accessToken: '<ion_access_token_for_your_asset>'}

  }

});
```

## Upgrading from deck.gl v7.x to v8.0[​](#upgrading-from-deckgl-v7x-to-v80 "Direct link to Upgrading from deck.gl v7.x to v8.0")

### Breaking Changes[​](#breaking-changes-4 "Direct link to Breaking Changes")

##### Defaults[​](#defaults "Direct link to Defaults")

* The `opacity` prop of all layers is now default to `1` (used to be `0.8`).
* [`SimpleMeshLayer`](https://deck.gl/next/docs/api-reference/mesh-layers/simple-mesh-layer.md) and [`ScenegraphLayer`](https://deck.gl/next/docs/api-reference/mesh-layers/scenegraph-layer.md): `modelMatrix` will be composed to instance transformation matrix (derived from layer props `getOrientation`, `getScale`, `getTranslation` and `getTransformMatrix`) under `CARTESIAN` and `METER_OFFSETS` [coordinates](https://deck.gl/next/docs/developer-guide/coordinate-systems.md).

##### Removed[​](#removed "Direct link to Removed")

* `ArcLayer` props
  <!-- -->
  * `getStrokeWidth`: use `getWidth`

* `LineLayer` props
  <!-- -->
  * `getStrokeWidth`: use `getWidth`

* `PathLayer` props
  <!-- -->
  * `getDashArray`: use [PathStyleExtension](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md)

* `PolygonLayer` and `GeoJsonLayer` props
  <!-- -->
  * `getLineDashArray`: use [PathStyleExtension](https://deck.gl/next/docs/api-reference/extensions/path-style-extension.md)

* `H3HexagonLayer` props
  <!-- -->
  * `getColor`: use `getFillColor` and `getLineColor`

* `Tile3DLayer` props:
  <!-- -->
  * `onTileLoadFail`: use `onTileError`

* `TileLayer` props:
  <!-- -->
  * `onViewportLoaded`: use `onViewportLoad`

* `project` shader module

  <!-- -->

  * `project_scale`: use `project_size`
  * `project_to_clipspace`: use `project_position_to_clipspace`
  * `project_pixel_to_clipspace`: use `project_pixel_size_to_clipspace`

* `WebMercatorViewport` class

  <!-- -->

  * `getLocationAtPoint`: use `getMapCenterByLngLatPosition`
  * `lngLatDeltaToMeters`
  * `metersToLngLatDelta`

* `Layer` class

  <!-- -->

  * `setLayerNeedsUpdate`: use `setNeedsUpdate`
  * `setUniforms`: use `model.setUniforms`
  * `use64bitProjection`
  * `projectFlat`: use `projectPosition`

* `PerspectiveView` class - use `FirstPersonView`

* `ThirdPersonView` class - use `MapView` (geospatial) or `OrbitView` (info-vis)

* `COORDINATE_SYSTEM` enum

  <!-- -->

  * `LNGLAT_DEPRECATED`: use `LNGLAT`
  * `METERS`: use `METER_OFFSETS`
  * constants are now string-valued; raw numeric `coordinateSystem` inputs are no longer supported. Use `COORDINATE_SYSTEM.*` or the equivalent string literal.

##### React[​](#react "Direct link to React")

* `DeckGL` no longer injects its children with view props (`width`, `height`, `viewState` etc.). If your custom component needs these props, consider using the `ContextProvider` prop or a render callback:

  ```
  <DeckGL>

    {({width, height, viewState}) => (...)}

  </DeckGL>
  ```

* The children of `DeckGL` are now placed above the canvas by default (except the react-map-gl base map). Wrap them in e.g. `<div style={{zIndex: -1}}>` if they are intended to be placed behind the canvas.

##### Debugging[​](#debugging "Direct link to Debugging")

deck.gl now removes most logging when bundling under `NODE_ENV=production`.

##### Standalone bundle[​](#standalone-bundle "Direct link to Standalone bundle")

The pre-bundled version, a.k.a. the [scripting API](https://deck.gl/next/docs/get-started/using-standalone.md#using-the-scripting-api) has been aligned with the interface of the core [Deck](https://deck.gl/next/docs/api-reference/core/deck.md) class.

* Top-level view state props such as `longitude`, `latitude`, `zoom` are no longer supported. To specify the default view state, use `initialViewState`.
* `controller` is no longer on by default, use `controller: true`.

##### Textures[​](#textures "Direct link to Textures")

In older versions of deck, we used to set `UNPACK_FLIP_Y_WEBGL` by default when creating textures from images. This is removed in v8.0 to better align with [WebGL best practice](https://github.com/KhronosGroup/WebGL/issues/2577). As a result, the texCoords in the shaders of `BitmapLayer`, `IconLayer` and `TextLayer` are y-flipped. This only affects users who extend these layers.

Users of `SimpleMeshLayer` with texture will need to flip their texture image vertically.

The change has allowed us to support loading textures from `ImageBitmap`, in use cases such as rendering to `OffscreenCanvas` on a web worker.

##### projection system[​](#projection-system "Direct link to projection system")

* The [common space](https://deck.gl/next/docs/developer-guide/custom-layers/writing-shaders.md) is no longer scaled to the current zoom level. This is part of an effort to make the geometry calculation more consistent and predictable. While one old common unit is equivalent to 1 screen pixel at the viewport center, one new common unit is equivalent to `viewport.scale` pixels at the viewport center.

* `viewport.distanceScales` keys are renamed:

  <!-- -->

  * `pixelsPerMeter` -> `unitsPerMeter`
  * `metersPerPixel` -> `metersPerUnit`

* Low part of a `DOUBLE` attribute is renamed from `*64xyLow` to `*64Low` and uses the same size as the high part. This mainly affect position attributes, e.g. all `vec2 positions64xyLow` and `vec2 instancePositions64xyLow` are now `vec3 positions64Low` and `vec3 instancePositions64Low`.

  <!-- -->

  * `project`: `vec3 project_position(vec3 position, vec2 position64xyLow)` is now `vec3 project_position(vec3 position, vec3 position64Low)`.
  * `project`: `vec4 project_position(vec4 position, vec2 position64xyLow)` is now `vec4 project_position(vec4 position, vec3 position64Low)`.
  * `project32` and `project64`: `vec4 project_position_to_clipspace(vec3 position, vec2 position64xyLow, vec3 offset)` is now `vec4 project_position_to_clipspace(vec3 position, vec3 position64Low, vec3 offset)`.

* The shader module [project64](https://deck.gl/next/docs/api-reference/core/project64.md) is no longer included in `@deck.gl/core` and `deck.gl`. You can still import it from `@deck.gl/extensions`.

##### Shader modules[​](#shader-modules "Direct link to Shader modules")

This change affects custom layers. deck.gl is no longer registering shaders by default. This means any `modules` array defined in `layer.getShaders()` or `new Model()` must now use the full shader module objects, instead of just their names. All supported shader modules can be imported from `@deck.gl/core`.

```
/// OLD

new Model({

  // ...

  modules: ['picking', 'project32', 'gouraud-lighting']

});
```

Should now become

```
import {picking, project32, gouraudMaterial} from '@deck.gl/core';

/// NEW

new Model({

  // ...

  modules: [picking, project32, gouraudMaterial]

});
```

##### Auto view state update[​](#auto-view-state-update "Direct link to Auto view state update")

A bug was fixed where initial view state tracking could sometimes overwrite user-provided `viewState` prop. Apps that rely on auto view state update by specifying `initialViewState` should make sure that `viewState` is never assigned. If manual view state update is desired, use `viewState` and `onViewStateChange` instead. See [developer guide](https://deck.gl/next/docs/developer-guide/views.md#using-a-view-with-view-state) for examples.

We have fixed a bug when using `initialViewState` with multiple views. In the past, the state change in one view is unintendedly propagated to all views. As a result of this fix, multiple views (e.g. mini map) are no longer synchronized by default. To synchronize them, define the views with an explicit `viewState.id`:

```
new Deck({

  // ...

  views: [

    new MapView({id: 'main'}),

    new MapView({id: 'minimap', controller: false, viewState: {id: 'main', pitch: 0, zoom: 10}})

  ]

})
```

See [View class](https://deck.gl/next/docs/api-reference/core/view.md) documentation for details.

## Upgrading from deck.gl v7.2 to v7.3[​](#upgrading-from-deckgl-v72-to-v73 "Direct link to Upgrading from deck.gl v7.2 to v7.3")

#### Core[​](#core-1 "Direct link to Core")

* `layer.setLayerNeedsUpdate` is renamed to `layer.setNeedsUpdate()` and the old name will be removed in the next major release.
* Previously deprecated `Layer` class method, `screenToDevicePixels`, is removed. Use luma.gl [utility methods](https://luma.gl/docs/packages/core/api/canvas-context) instead.

#### Layers[​](#layers-2 "Direct link to Layers")

* `ScreenGridLayer`: support is now limited to browsers that implement either WebGL2 or the `OES_texture_float` extension. [coverage stats](https://webglstats.com/webgl/extension/OES_texture_float)
* Some shader attributes are renamed for consistency:

| Layer             | Old                                       | New                              |
| ----------------- | ----------------------------------------- | -------------------------------- |
| `LineLayer`       | `instanceSourceTargetPositions64xyLow.xy` | `instanceSourcePositions64xyLow` |
|                   | `instanceSourceTargetPositions64xyLow.zw` | `instanceTargetPositions64xyLow` |
| `PathLayer`       | `instanceLeftStartPositions64xyLow.xy`    | `instanceLeftPositions64xyLow`   |
|                   | `instanceLeftStartPositions64xyLow.zw`    | `instanceStartPositions64xyLow`  |
|                   | `instanceEndRightPositions64xyLow.xy`     | `instanceEndPositions64xyLow`    |
|                   | `instanceEndRightPositions64xyLow.zw`     | `instanceRightPositions64xyLow`  |
| `ArcLayer`        | `instancePositions64Low`                  | `instancePositions64xyLow`       |
| `ScenegraphLayer` | `instancePositions64xy`                   | `instancePositions64xyLow`       |
| `SimpleMeshLayer` | `instancePositions64xy`                   | `instancePositions64xyLow`       |

#### @deck.gl/json[​](#deckgljson "Direct link to @deck.gl/json")

* Non-breaking Change: The `_JSONConverter` class has been renamed to `JSONConverter` (deprecated alias still available).
* Non-breaking Change: The `_JSONConverter.convertJson()` method has been renamed to `JSONConverter.convert()` (deprecated stub still available).
* Breaking Change: The `_JSONConverter` no longer automatically injects deck.gl `View` classes and enumerations. If required need to import and add these to your `JSONConfiguration`.
* Removed: The `JSONLayer` is no longer included in this module. The code for this layer has been moved to an example in [`/test/apps/json-layer`](https://github.com/visgl/deck.gl/tree/7.3-release/test/apps/json-layer), and would need to be copied into applications to be used.

## Upgrading from deck.gl v7.1 to v7.2[​](#upgrading-from-deckgl-v71-to-v72 "Direct link to Upgrading from deck.gl v7.1 to v7.2")

#### Breaking Changes[​](#breaking-changes-5 "Direct link to Breaking Changes")

##### Layer methods[​](#layer-methods "Direct link to Layer methods")

Following `Layer` class methods have been removed :

| Removed              | Alternate           | Comment                              |
| -------------------- | ------------------- | ------------------------------------ |
| `use64bitProjection` | use `Fp64Extension` | details in `fp64 prop` section below |
| `is64bitEnabled`     | use `Fp64Extension` | details in `fp64 prop` section below |
| `updateAttributes`   | `_updateAttributes` | method is renamed                    |

##### fp64 prop[​](#fp64-prop "Direct link to fp64 prop")

The deprecated `fp64` prop is removed. The current 32-bit projection is generally precise enough for almost all use cases. If you previously use this feature:

```
/// old

import {COORDINATE_SYSTEM} from '@deck.gl/core';



new ScatterplotLayer({

  coordinateSystem: COORDINATE_SYSTEM.LNGLAT_DEPRECATED,

  fp64: true,

  ...

})
```

It can be changed to:

```
/// new

import {COORDINATE_SYSTEM} from '@deck.gl/core';

import {Fp64Extension} from '@deck.gl/extensions';



new ScatterplotLayer({

  coordinateSystem: COORDINATE_SYSTEM.LNGLAT_DEPRECATED,

  extensions: [new Fp64Extension()],

  ...

})
```

##### Color Attributes and Uniforms[​](#color-attributes-and-uniforms "Direct link to Color Attributes and Uniforms")

All core layer shaders now receive **normalized** color attributes and uniforms. If you were previously subclassing a core layer with custom vertex shaders, you should expect the color attributes to be in `[0, 1]` range instead of `[0, 255]`.

##### project64 Shader Module[​](#project64-shader-module "Direct link to project64 Shader Module")

The `project64` shader module is no longer registered by default. If you were previously using a custom layer that depends on this module:

```
getShaders() {

  return {vs, fs, modules: ['project64']};

}
```

It can be changed to:

```
import {project64} from '@deck.gl/core';



getShaders() {

  return {vs, fs, modules: [project64]};

}
```

#### CPU Grid layer and Hexagon layer updateTriggers[​](#cpu-grid-layer-and-hexagon-layer-updatetriggers "Direct link to CPU Grid layer and Hexagon layer updateTriggers")

`getElevationValue`, `getElevationWeight` and `getColorValue`, `getColorWeight` are now compared using `updateTriggers` like other layer [accessors](https://github.com/visgl/deck.gl/blob/master/docs/developer-guide/using-layers.md#accessors). Update them without passing updateTriggers will no longer trigger layer update.

#### Deprecations[​](#deprecations-2 "Direct link to Deprecations")

IE support is deprecated and will be removed in the next major release.

## Upgrading from deck.gl v7.0 to v7.1[​](#upgrading-from-deckgl-v70-to-v71 "Direct link to Upgrading from deck.gl v7.0 to v7.1")

#### Breaking Changes[​](#breaking-changes-6 "Direct link to Breaking Changes")

* Fixed a bug where `coordinateOrigin`'s `z` is not applied in `METER_OFFSETS` and `LNGLAT_OFFSETS` coordinate systems.

* If your application was subclassing `GridLayer`, you should now subclass `CPUGridLayer` instead, and either use it directly, or provide it as the sublayer class for `GridLayer` using `_subLayerProps`:

  ```
  class EnhancedCPUGridLayer extends CPUGridLayer {

  // enhancments

  }



  // Code initilizing GridLayer

  const myGridLayer = new GridLayer({

    // props

    ...

    // Override sublayer type for 'CPU'

    _subLayerProps: {

      CPU: {

        type: EnhancedCPUGridLayer

      }

    }

  });
  ```

#### Deprecations[​](#deprecations-3 "Direct link to Deprecations")

* `getColor` props in `ColumnLayer` and `H3HexagonLayer` are deprecated. Use `getLineColor` and `getFillColor` instead.

## Upgrading from deck.gl v6.4 to v7.0[​](#upgrading-from-deckgl-v64-to-v70 "Direct link to Upgrading from deck.gl v6.4 to v7.0")

#### Submodule Structure and Dependency Changes[​](#submodule-structure-and-dependency-changes "Direct link to Submodule Structure and Dependency Changes")

* `@deck.gl/core` is moved from `dependencies` to `devDependencies` for all submodules. This will reduce the runtime error caused by installing multiple copies of the core.

* The master module `deck.gl` now include all submodules except `@deck.gl/test-utils`. See [list of submodules](https://deck.gl/next/docs/get-started/getting-started.md#selectively-install-dependencies) for details.

* `ContourLayer`, `GridLayer`, `HexagonLayer` and `ScreenGridLayer` are moved from `@deck.gl/layers` to `@deck.gl/aggregation-layers`. No action is required if you are importing them from `deck.gl`.

* `@deck.gl/experimental-layers` is deprecated. Experimental layers will be exported from their respective modules with a `_` prefix.

  <!-- -->

  * `BitmapLayer` is moved to `@deck.gl/layers`.
  * `MeshLayer` is renamed to `SimpleMeshLayer` and moved to `@deck.gl/mesh-layers`.
  * `TileLayer` and `TripsLayer` are moved to `@deck.gl/geo-layers`.

#### Deck Class[​](#deck-class "Direct link to Deck Class")

Breaking Changes:

* `onLayerHover` and `onLayerClick` props are replaced with `onHover` and `onClick`. The first argument passed to the callback will always be a valid [picking info](https://deck.gl/next/docs/developer-guide/interactivity.md#the-pickinginfo-object) object, and the second argument is the pointer event. This change makes these two events behave consistently with other event callbacks.

#### Layers[​](#layers-3 "Direct link to Layers")

Deprecations:

* `ArcLayer` and `LineLayer`'s `getStrokeWidth` props are deprecated. Use `getWidth` instead.

Breaking Changes:

* `HexagonCellLayer` is removed. Use [ColumnLayer](https://deck.gl/next/docs/api-reference/layers/column-layer.md) with `diskResolution: 6` instead.

* A bug in projecting elevation was fixed in `HexagonLayer`, `GridLayer` and `GridCellLayer`. The resulting heights of extruded grids/hexagons have changed. You may adjust them to match previous behavior by tweaking `elevationScale`.

* The following former experimental layers' APIs are redesigned as they graduate to official layers. Refer to their documentations for details:

  <!-- -->

  * [BitmapLayer](https://deck.gl/next/docs/api-reference/layers/column-layer.md)
  * [SimpleMeshLayer](https://deck.gl/next/docs/api-reference/mesh-layers/simple-mesh-layer.md)
  * [TileLayer](https://deck.gl/next/docs/api-reference/geo-layers/tile-layer.md)
  * [TripsLayer](https://deck.gl/next/docs/api-reference/geo-layers/trips-layer.md)

#### Lighting[​](#lighting "Direct link to Lighting")

The old experimental prop `lightSettings` in many 3D layers is no longer supported. The new and improved settings are split into two places: a [material](https://github.com/visgl/luma.gl/tree/master/docs/api-reference/core/materials) prop for each 3D layer and a shared set of lights specified by [LightingEffect](https://deck.gl/next/docs/api-reference/core/lighting-effect.md) with the [effects prop of Deck](https://deck.gl/next/docs/api-reference/core/deck.md#effects). Check [Using Lighting](https://deck.gl/next/docs/developer-guide/using-effects.md) in developer guide for more details.

#### Views[​](#views "Direct link to Views")

v7.0 includes major bug fixes for [OrbitView](https://deck.gl/next/docs/api-reference/core/orbit-view.md) and [OrthographicView](https://deck.gl/next/docs/api-reference/core/orthographic-view.md). Their APIs are also changed for better clarity and consistency.

Breaking Changes:

* View state: `zoom` is now logarithmic in all `View` classes. `zoom: 0` maps one unit in world space to one pixel in screen space.
* View state: `minZoom` and `maxZoom` now default to no limit.
* View state: `offset` (pixel-shift of the viewport center) is removed, use `target` (world position `[x, y, z]` of the viewport center) instead.
* Constructor prop: added `target` to specify the viewport center in world position.
* `OrthographicView`'s constructor props `left`, `right`, `top` and `bottom` are removed. Use `target` to specify viewport center.
* `OrbitView`'s constructor prop `distance` and static method `getDistance` are removed. Use `fovy` and `zoom` instead.

#### project Shader Module[​](#project-shader-module "Direct link to project Shader Module")

Deprecations:

* `project_scale` -> `project_size`
* `project_to_clipspace` -> `project_common_position_to_clipspace`
* `project_to_clipspace_fp64` -> `project_common_position_to_clipspace_fp64`
* `project_pixel_to_clipspace` -> `project_pixel_size_to_clipspace`

#### React[​](#react-1 "Direct link to React")

If you are using DeckGL with react-map-gl, `@deck.gl/react@^9.0.0` no longer works with react-map-gl v3.x.

## Upgrading from deck.gl v6.3 to v6.4[​](#upgrading-from-deckgl-v63-to-v64 "Direct link to Upgrading from deck.gl v6.3 to v6.4")

#### OrthographicView[​](#orthographicview-1 "Direct link to OrthographicView")

The experimental `OrthographicView` class has the following breaking changes:

* `zoom` is reversed (larger value means zooming in) and switched to logarithmic scale.

* Changed view state defaults:

  <!-- -->

  * `zoom` - `1` -> `0`
  * `offset` - `[0, 1]` -> `[0, 0]`
  * `minZoom` - `0.1` -> `-10`

* `eye`, `lookAt` and `up` are now set in the `OrthographicView` constructor instead of `viewState`.

#### ScatterplotLayer[​](#scatterplotlayer "Direct link to ScatterplotLayer")

Deprecations:

* `outline` is deprecated: use `stroked` instead.
* `strokeWidth` is deprecated: use `getLineWidth` instead. Note that while `strokeWidth` is in pixels, line width is now specified in meters. The old appearance can be achieved by using `lineWidthMinPixels` and/or `lineWidthMaxPixels`.
* `getColor` is deprecated: use `getFillColor` and `getLineColor` instead.

Breaking changes:

* `outline` / `stroked` no longer turns off fill. Use `filled: false` instead.

#### GeoJsonLayer[​](#geojsonlayer "Direct link to GeoJsonLayer")

Breaking changes:

* `stroked`, `getLineWidth` and `getLineColor` props now apply to point features (rendered with a ScatterplotLayer) in addition to polygon features. To revert to the old appearance, supply a `_subLayerProps` override:

```
new GeoJsonLayer({

  // ...other props

  stroked: true,

  _subLayerProps: {

    points: {stroked: false}

  }

});
```

## Upgrading from deck.gl v6.2 to v6.3[​](#upgrading-from-deckgl-v62-to-v63 "Direct link to Upgrading from deck.gl v6.2 to v6.3")

#### GridLayer and HexagonLayer[​](#gridlayer-and-hexagonlayer "Direct link to GridLayer and HexagonLayer")

Shallow changes in `getColorValue` and `getElevationValue` props are now ignored by default. To trigger an update, use the `updateTriggers` prop. This new behavior is aligned with other core layers and improves runtime performance.

#### Prop Types in Custom Layers[​](#prop-types-in-custom-layers "Direct link to Prop Types in Custom Layers")

Although the [prop types system](https://deck.gl/next/docs/developer-guide/custom-layers/prop-types.md) is largely backward-compatible, it is possible that some custom layers may stop updating when a certain prop changes. This is because the automatically deduced prop type from `defaultProps` does not match its desired usage. Switch to explicit descriptors will fix the issue, e.g. from:

```
MyLayer.defaultProps = {

  prop: 0

};
```

To:

```
MyLayer.defaultProps = {

  prop: {type: 'number', value: 0, min: 0}

};
```

## Upgrading from deck.gl v6.1 to v6.2[​](#upgrading-from-deckgl-v61-to-v62 "Direct link to Upgrading from deck.gl v6.1 to v6.2")

#### fp64[​](#fp64 "Direct link to fp64")

The default coordinate system `COORDINATE_SYSTEM.LNGLAT` is upgraded to offer high-precision results in a way that is much faster and more cross-platform compatible. The `fp64` layer prop is ignored when using this new coordinate system. You can get the old fp64 mode back by using `coordinateSystem: COORDINATE_SYSTEM.LNGLAT_DEPRECATED` with `fp64: true`.

## Upgrading from deck.gl v5.3 to v6.0[​](#upgrading-from-deckgl-v53-to-v60 "Direct link to Upgrading from deck.gl v5.3 to v6.0")

#### luma.gl v6.0[​](#lumagl-v60 "Direct link to luma.gl v6.0")

deck.gl v6.0 brings in luma.gl v6.0 which is a major release with a few breaking changes. The change that is most likely to affect deck.gl applications is probably that the way the `GL` constant is imported has changed. For details, see to the luma.gl [Upgrade Guide](https://luma.gl/docs/upgrade-guide).

#### Pixel sizes[​](#pixel-sizes "Direct link to Pixel sizes")

Pixel sizes in line, icon and text layers now match their HTML/SVG counterparts. To achieve the same rendering output as v5, you should use half the previous value in the following props:

* `ArcLayer.getStrokeWidth`
* `LineLayer.getStrokeWidth`
* `IconLayer.getSize` or `IconLayer.sizeScale`
* `TextLayer.getSize` or `TextLayer.sizeScale`
* `PointCloudLayer.radiusPixels`

#### Accessors[​](#accessors "Direct link to Accessors")

All layer accessors that support constant values have had their default values changed to constants. For example, `ScatterplotLayer`'s default `getRadius` prop is changed from `d => d.radius || 1` to `1`. All dynamic attributes now must be explicitly specified. This change makes sure that using default values results in best performance.

#### Views and Controllers[​](#views-and-controllers "Direct link to Views and Controllers")

* (React only) Viewport constraint props: `maxZoom`, `minZoom`, `maxPitch`, `minPitch` are no longer supported by the `DeckGL` component. They must be specified as part of the `viewState` object.
* (React only) `ViewportController` React component has been removed. The functionality is now built in to the `Deck` and `DeckGL` classes.
* `Deck.onViewportChange(viewport)` etc callbacks are no longer supported. Use `Deck.onViewStateChange({viewState})`
* `DeckGL.viewport` and `DeckGL.viewports` props are no longer supported. Use `DeckGL.views`.

#### ScreenGridLayer[​](#screengridlayer "Direct link to ScreenGridLayer")

`minColor` and `maxColor` props are deprecated. Use `colorRange` and `colorDomain` props.

#### Shader Modules[​](#shader-modules-1 "Direct link to Shader Modules")

Some previously deprecated `project_` module GLSL functions have now been removed.

#### Attribute[​](#attribute "Direct link to Attribute")

`isGeneric` field of attribute object returned by `AttributeManager`'s update callbacks is replaced by `constant`. For more details check [`attribute manager`](https://deck.gl/next/docs/api-reference/core/attribute-manager.md).

## Upgrading from deck.gl v5.2 to v5.3[​](#upgrading-from-deckgl-v52-to-v53 "Direct link to Upgrading from deck.gl v5.2 to v5.3")

### Viewport classes[​](#viewport-classes "Direct link to Viewport classes")

Continuing the changes that started in 5.2: while the base `Viewport` class will remain supported, the various `Viewport` subclasses are now deprecated. For now, if for projection purposes you need to create a `Viewport` instance matching one of your `View` instances you can use `View.makeViewport`:

```
new MapView().makeViewport({width, height, viewState: {longitude, latitude, zoom}});
```

### Layer properties[​](#layer-properties "Direct link to Layer properties")

| Layer       | Removed Prop  | New Prop         | Comment                      |
| ----------- | ------------- | ---------------- | ---------------------------- |
| `ArcLayer`  | `strokeWidth` | `getStrokeWidth` | Can be set to constant value |
| `LineLayer` | `strokeWidth` | `getStrokeWidth` | Can be set to constant value |

### Pure JS applications[​](#pure-js-applications "Direct link to Pure JS applications")

Core layers are broken out from `@deck.gl/core` to a new submodule `@deck.gl/layers`. Non-React users of deck.gl should now install both submodules:

```
npm install @deck.gl/core @deck.gl/layers
```

And import layers from the new submodule instead of core:

```
import {ScatterplotLayer} from '@deck.gl/layers';
```

Users of `deck.gl` are not affected by this change.

## Upgrading from deck.gl v5.1 to v5.2[​](#upgrading-from-deckgl-v51-to-v52 "Direct link to Upgrading from deck.gl v5.1 to v5.2")

### DeckGL component[​](#deckgl-component "Direct link to DeckGL component")

* `DeckGL.viewports` and `DeckGL.viewport` are deprecated and should be replaced with `DeckGL.views`.

### Viewport classes[​](#viewport-classes-1 "Direct link to Viewport classes")

* A number of `Viewport` subclasses have been deprecated. They should be replaced with their `View` counterparts.

### Experimental Features[​](#experimental-features "Direct link to Experimental Features")

Some experimental exports have been removed:

* The experimental React controller components (`MapController` and `OrbitController`) have been removed. These are now replaced with JavaScript classes that can be used with the `Deck.controller` / `DeckGL.controller` property.

## Upgrading from deck.gl v5 to v5.1[​](#upgrading-from-deckgl-v5-to-v51 "Direct link to Upgrading from deck.gl v5 to v5.1")

N/A

## Upgrading from deck.gl v4.1 to v5[​](#upgrading-from-deckgl-v41-to-v5 "Direct link to Upgrading from deck.gl v4.1 to v5")

### Dependencies[​](#dependencies "Direct link to Dependencies")

deck.gl 4.1 requires luma.gl as peer dependency, but 5.0 specifies it as a normal "dependency". This means that many applications no longer need to list luma.gl in their package.json. Applications that do might get multiple copies of luma.gl installed, which will not work. **luma.gl will detect this situation during run-time throwing an exception**, but **npm and yarn will not detect it during install time**. Thus your build can look successful during upgrade but fail during runtime.

### Layer Props[​](#layer-props "Direct link to Layer Props")

Coordinate system related props have been renamed for clarity. The old props are no longer supported and will generate errors when used.

| Layer | Removed Prop       | New Prop           | Comment                               |
| ----- | ------------------ | ------------------ | ------------------------------------- |
| Layer | `projectionMode`   | `coordinateSystem` | Any constant from `COORDINATE_SYSTEM` |
| Layer | `projectionOrigin` | `coordinateOrigin` | \[lng, lat]                           |

Note; There is also an important semantical change in that using `coordinateSystem` instead of `projectionMode` causes the superimposed `METER_OFFSET` system's y-axis to point north instead of south. This was always the intention so in some sense this was regarded as a bug fix.

### DeckGL component[​](#deckgl-component-1 "Direct link to DeckGL component")

Following methods and props have been renamed for clarity. The semantics are unchanged. The old props are still available but will generate a deprecation warning.

| Old Method            | New Method    | Comment                                                                                                                                                                                                     |
| --------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `queryObject`         | `pickObject`  | These names were previously aligned with react-map-gl, but ended up confusing users. Since rest of the deck.gl documentation talks extensively about "picking" it made sense to stay with that terminology. |
| `queryVisibleObjects` | `pickObjects` | The word "visible" was intended to remind the user that this function only selects the objects that are actually visible in at least one pixel, but again it confused more than it helped.                  |

### Removed picking Uniforms[​](#removed-picking-uniforms "Direct link to Removed picking Uniforms")

| Removed uniform      | Comment                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| renderPickingBuffer  | [picking shader module](https://github.com/visgl/luma.gl/tree/5.0-release/src/shadertools/modules/picking) |
| pickingEnabled       | [picking shader module](https://github.com/visgl/luma.gl/tree/5.0-release/src/shadertools/modules/picking) |
| selectedPickingColor | [picking shader module](https://github.com/visgl/luma.gl/tree/5.0-release/src/shadertools/modules/picking) |

The shader uniforms are used for implementing picking in custom shaders, these uniforms are no longer set by the deck.gl. Custom shaders can now use luma.gl [picking shader module](https://github.com/visgl/luma.gl/tree/5.0-release/src/shadertools/modules/picking).

### Initial WebGL State[​](#initial-webgl-state "Direct link to Initial WebGL State")

Following WebGL parameters are set during DeckGL component initialization.

| WebGL State       | Value                                                                   |
| ----------------- | ----------------------------------------------------------------------- |
| depthTest         | true                                                                    |
| depthFunc         | gl.LEQUAL                                                               |
| blendFuncSeparate | \[gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA] |

All our layers enable depth test so we are going set this state during initialization. We are also changing blend function for more appropriate rendering when multiple elements are blended.

For any custom needs, these parameters can be overwritten by updating them in `onWebGLInitialized` callback or by passing them in `parameters` object to `drawLayer` method of `Layer` class.

### assembleShaders[​](#assembleshaders "Direct link to assembleShaders")

The `assembleShaders` function was moved to luma.gl in v4.1 and is no longer re-exported from deck.gl. As described in v4.1 upgrade guide please use `Model` class instead or import it from luma.gl.

### Removed Immutable support[​](#removed-immutable-support "Direct link to Removed Immutable support")

`ScatterplotLayer` and `PolygonLayer` supported immutable/ES6 containers using [`get`](https://github.com/visgl/deck.gl/blob/5.0-release/src/core/utils/get.js) method, due to performance reasons this support has been dropped.

## Upgrading from deck.gl v4 to v4.1[​](#upgrading-from-deckgl-v4-to-v41 "Direct link to Upgrading from deck.gl v4 to v4.1")

deck.gl v4.1 is a backward-compatible release. Most of the functionality and APIs remain unchanged but there are smaller changes that might requires developers' attention if they **develop custom layers**. Note that applications that are only using the provided layers should not need to make any changes issues.

### Dependencies[​](#dependencies-1 "Direct link to Dependencies")

Be aware that deck.gl 4.1 bumps the luma.gl peer dependency from 3.0 to 4.0. There have been instances where this was not detected by the installer during update.

### Layer Life Cycle Optimization[​](#layer-life-cycle-optimization "Direct link to Layer Life Cycle Optimization")

* **shouldUpdateState** - deck.gl v4.1 contains additional optimizations of the layer lifecycle and layer diffing algorithms. Most of these changes are completely under the hood but one visible change is that the default implementation of `Layer.shouldUpdate` no longer returns true if only the viewport has changed. This means that layers that need to update state in response to changes in screen space (viewport) will need to redefine `shouldUpdate`:

```
  shouldUpdateState({changeFlags}) {

    return changeFlags.somethingChanged; // default is now changeFlags.propsOrDataChanged;

  }
```

Note that this change has already been done in all the provided deck.gl layers that are screen space based, including the `ScreenGridLayer` and the `HexagonLayer`.

### luma.gl `Model` class API change[​](#lumagl-model-class-api-change "Direct link to lumagl-model-class-api-change")

* deck.gl v4.1 bumps luma.gl to from v3 to v4. This is major release that brings full WebGL2 enablement to deck.gl. This should not affect you if you are mainly using the provided deck.gl layers but if you are writing your own layers using luma.gl classes you may want to look at the upgrade guide of luma.gl.

The `gl` parameter is provided as a separate argument in luma.gl v4, instead of part of the options object.

```
// luma.gl v4

new Model(gl, {opts});

// luma.gl v3

new Model({gl, ...opts});
```

### Shader Assembly[​](#shader-assembly "Direct link to Shader Assembly")

Custom layers are **no longer expected** to call `assembleShaders` directly. Instead, the new `Model` class from luma.gl v4 will take shaders and the modules they are using as parameters and assemble shaders automatically.

```
// luma.gl v4

const model = new Model(gl, {

  vs: VERTEX_SHADER,

  fs: FRAGMENT_SHADER,

  modules: ['fp64', ...],

  shaderCache: this.context.shaderCache

  ...

}));



// luma.gl v3

const shaders = assembleShaders(gl, {

  vs: VERTEX_SHADER,

  fs: FRAGMENT_SHADER,

  modules: ['fp64', 'project64'],

  shaderCache: this.context.shaderCache

});

const model = new Model({

  gl,

  vs: shaders.vs,

  fs: shaders.fs,

  ...

});
```

### Removed Layers[​](#removed-layers "Direct link to Removed Layers")

| Layer                     | Status  | Replacement                                    |
| ------------------------- | ------- | ---------------------------------------------- |
| `ChoroplethLayer`         | Removed | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |
| `ChoroplethLayer64`       | Removed | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |
| `ExtrudedChoroplethLayer` | Removed | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |

* ChoroplethLayer, ChoroplethLayer64, ExtrudedChoroplethLayer

These set of layers were deprecated in deck.gl v4, and are now removed in v5. You can still get same functionality using more unified, flexible and performant layers: `GeoJsonLayer`, `PolygonLayer` and `PathLayer`.

## Upgrading from deck.gl v3 to v4[​](#upgrading-from-deckgl-v3-to-v4 "Direct link to Upgrading from deck.gl v3 to v4")

### Changed Import: The `DeckGL` React component[​](#changed-import-the-deckgl-react-component "Direct link to changed-import-the-deckgl-react-component")

A small but breaking change that will affect all applications is that the 'deck.gl/react' import is no longer available. As of v4.0, the app is required to import deck.gl as follows:

```
// V4

import DeckGL from 'deck.gl';

// V3

import DeckGL from 'deck.gl/react';
```

While it would have been preferable to avoid this change, a significant modernization of the deck.gl build process and preparations for "tree-shaking" support combined to make it impractical to keep supporting the old import style.

### Deprecated/Removed Layers[​](#deprecatedremoved-layers "Direct link to Deprecated/Removed Layers")

| Layer                     | Status            | Replacement                                    |
| ------------------------- | ----------------- | ---------------------------------------------- |
| `ChoroplethLayer`         | Deprecated        | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |
| `ChoroplethLayer64`       | Deprecated        | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |
| `ExtrudedChoroplethLayer` | Deprecated        | `GeoJsonLayer`, `PolygonLayer` and `PathLayer` |
| `EnhancedChoroplethLayer` | Moved to examples | `PathLayer`                                    |

* ChoroplethLayer, ChoroplethLayer64, ExtrudedChoroplethLayer

These set of layers are deprecated in deck.gl v4, with their functionality completely substituted by more unified, flexible and performant new layers: `GeoJsonLayer`, `PolygonLayer` and `PathLayer`.

Developers should be able to just supply the same geojson data that are used with `ChoroplethLayer`s to the new `GeoJsonLayer`. The props of the `GeoJsonLayer` are a bit different from the old `ChoroplethLayer`, so proper testing is recommended to achieve satisfactory result.

* EnhancedChoroplethLayer

This was a a sample layer in deck.gl v3 and has now been moved to a stand-alone example and is no longer exported from the deck.gl npm module.

Developers can either copy this layer from the example folder into their application's source tree, or consider using the new `PathLayer` which also handles wide lines albeit in a slightly different way.

### Removed, Changed and Deprecated Layer Properties[​](#removed-changed-and-deprecated-layer-properties "Direct link to Removed, Changed and Deprecated Layer Properties")

| Layer            | Old Prop       | New Prop         | Comment                          |
| ---------------- | -------------- | ---------------- | -------------------------------- |
| Layer            | `dataIterator` | N/A              | Prop was not functional in v3    |
| ScatterplotLayer | `radius`       | `radiusScale`    | Default has changed from 30 to 1 |
| ScatterplotLayer | `drawOutline`  | `outline`        |                                  |
| ScreenGridLayer  | `unitWidth`    | `cellSizePixels` |                                  |
| ScreenGridLayer  | `unitHeight`   | `cellSizePixels` |                                  |

#### Note about `strokeWidth` props[​](#note-about-strokewidth-props "Direct link to note-about-strokewidth-props")

All line based layers (`LineLayer and `ArcLayer`and the`ScatterplotLayer`in outline mode) now use use shaders to render an exact pixel thickness on lines, instead of using the`GL.LINE\` drawing mode.

This particular change was caused by browsers dropping support for this feature ([Chrome](https://bugs.chromium.org/p/chromium/issues/detail?id=60124) and [Firefox](https://bugzilla.mozilla.org/show_bug.cgi?id=634506)).

Also `GL.LINE` mode rendering always had significant limitations in terms of lack of support for mitering, unreliable support for anti-aliasing and platform dependent line width limits so this should represent an improvement in visual quality and consistency for these layers.

#### Removed prop: `Layer.dataIterator`[​](#removed-prop-layerdataiterator "Direct link to removed-prop-layerdataiterator")

This prop has been removed in deck.gl v4. Note that it was not functioning as documented in deck.gl v3.

#### Renamed Props: The `...Scale` suffix[​](#renamed-props-the-scale-suffix "Direct link to renamed-props-the-scale-suffix")

Props that have their name end of `Scale` is a set of props that multiply some existing value for all objects in the layers. These props usually correspond to WebGL shader uniforms that "scaling" all values of specific attributes simultaneously.

For API consistency reasons these have all been renamed with the suffix `..Scale`. See the property table above.

#### Removed lifecycle method: `Layer.willReceiveProps`[​](#removed-lifecycle-method-layerwillreceiveprops "Direct link to removed-lifecycle-method-layerwillreceiveprops")

This lifecycle was deprecated in v3 and is now removed in v4. Use `Layer.updateState` instead.

#### Changes to `updateTriggers`[​](#changes-to-updatetriggers "Direct link to changes-to-updatetriggers")

Update triggers can now be specified by referring to the name of the accessor, instead of the name of the actual WebGL attribute.

Note that this is supported on all layers supplied by deck.gl v4, but if you are using older layers, they need a small addition to their attribute definitions to specify the name of the accessor.

### AttributeManager changes[​](#attributemanager-changes "Direct link to AttributeManager changes")

#### Removed method: `AttributeManager.setLogFunctions`[​](#removed-method-attributemanagersetlogfunctions "Direct link to removed-method-attributemanagersetlogfunctions")

Use the new static function `AttributeManager.setDefaultLogFunctions` to set loggers for all AttributeManagers (i.e. for all layers).

#### Removed method: `AttributeManager.addDynamic`[​](#removed-method-attributemanageradddynamic "Direct link to removed-method-attributemanageradddynamic")

This method has been deprecated since version 2.5 and is now removed in v4. Use `AttributeManager.add()` instead.
