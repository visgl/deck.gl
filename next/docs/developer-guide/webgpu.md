# WebGPU

Standalone Deck v10 prefers WebGPU. The tables below describe support by layer, extension, and feature.

This page is conservative and source-based:

* `✅ vX.Y` means the current tree contains an explicit WebGPU/WGSL implementation, or the API is a thin wrapper over one. The version identifies the first deck.gl minor release with full WebGPU support.
* `🚧` means some code paths work, but the full API surface is not yet ported.
* `❌` means there is no in-tree WebGPU implementation yet.

For composite and wrapper layers, statuses are based on their default or general rendering path, not on every possible custom sublayer configuration.

## Device selection and migration[​](#device-selection-and-migration "Direct link to Device selection and migration")

When Deck creates its own device, it asks luma.gl for the best available adapter. The standard build includes WebGPU and WebGL2. luma.gl prefers WebGPU and uses WebGL2 when the WebGPU API is unavailable or the browser returns no WebGPU adapter. An explicit WebGPU request reports the error if no adapter is available. Automatic selection can also fall back after repeated WebGPU device loss during startup. Other initialization errors are reported through `onError`. An application-supplied device or WebGL context takes precedence.

To request a specific backend, pass `deviceProps.type`:

```
new Deck({deviceProps: {type: 'webgl'}}); // Request WebGL2

new Deck({deviceProps: {type: 'webgpu'}}); // Require WebGPU
```

If the canvas you pass to Deck already has a WebGL2 context, set `deviceProps: {type: 'webgl'}` to reuse it, or pass a luma.gl `device` directly. For a WebGL2 context you already have, `webgl2Adapter.attach(gl)` from `@luma.gl/core/webgl` returns a promise for one. A canvas with a WebGL2 context cannot also provide a WebGPU context.

The [WebGL-only build](https://deck.gl/next/docs/developer-guide/building-apps.md) defaults to WebGL2. Read `device.type` in `onDeviceInitialized` to see which backend a running application uses.

* **Render callbacks.** Use `onDeviceInitialized` for either backend. `onBeforeRender` and `onAfterRender` receive the `device`.
* **Picking.** WebGPU requires asynchronous picking and rejects `pickAsync: 'sync'`. Use `await deck.pickObjectAsync(...)` for one object and `await deck.pickObjectsAsync(...)` for a rectangle. Request WebGL2 for synchronous or multi-depth picking. [ContextMenuWidget](https://deck.gl/next/docs/api-reference/widgets/context-menu-widget.md) picks asynchronously on both backends.
* **Layers and effects.** Check the tables below for the layers, transitions and effects your application uses. Some CARTO layers, attribute transitions, shadows and postprocessing have backend-specific limitations.
* **Thin lines.** The WebGPU canvas is not multisampled, so lines about 1 pixel wide can show gaps. Set [`antialiasing`](https://deck.gl/next/docs/api-reference/layers/path-layer.md#antialiasing) on `PathLayer`, `LineLayer` and `ArcLayer`, or [`lineAntialiasing`](https://deck.gl/next/docs/api-reference/layers/geojson-layer.md#lineantialiasing) on `PolygonLayer` and `GeoJsonLayer`.
* **Custom shaders and binary data.** Custom layers need WGSL implementations and compatible extension hooks. Test application-supplied buffer layouts on WebGPU, especially external float64 buffers and packed attributes. Binary `Uint8Array` colors need four components (`size: 4`); RGB colors (`size: 3`) draw nothing.
* **Multiple canvases.** Canvases passed to the experimental [`_canvases`](https://deck.gl/next/docs/api-reference/core/deck.md#_canvases) prop are opaque on WebGPU, so the page behind them does not show through.
* **Map integrations.** Mapbox, MapLibre and Google Maps overlays default to WebGL2 when creating their own device to support synchronous picking. Interleaved integrations use the rendering context supplied by the host map.

## Layers[​](#layers "Direct link to Layers")

The table below covers the public layer exports from the layer packages. It is derived from the current source tree rather than the website badges, which may lag behind in-tree ports.

| Module                        | Layer               | WebGL | WebGPU                                                                                                                                              |
| ----------------------------- | ------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@deck.gl/layers`             | `ArcLayer`          | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `BitmapLayer`       | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `IconLayer`         | ✅    | ✅ v9.3                                                                                                                                             |
| `@deck.gl/layers`             | `LineLayer`         | ✅    | ✅ v9.2                                                                                                                                             |
| `@deck.gl/layers`             | `PointCloudLayer`   | ✅    | ✅ v9.2                                                                                                                                             |
| `@deck.gl/layers`             | `ScatterplotLayer`  | ✅    | ✅ v9.2                                                                                                                                             |
| `@deck.gl/layers`             | `ColumnLayer`       | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `GridCellLayer`     | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `PathLayer`         | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `PolygonLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `GeoJsonLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `TextLayer`         | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/layers`             | `SolidPolygonLayer` | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/aggregation-layers` | `ScreenGridLayer`   | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/aggregation-layers` | `HexagonLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/aggregation-layers` | `ContourLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/aggregation-layers` | `GridLayer`         | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/aggregation-layers` | `HeatmapLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/mesh-layers`        | `SimpleMeshLayer`   | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/mesh-layers`        | `ScenegraphLayer`   | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `A5Layer`           | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `S2Layer`           | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `QuadkeyLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `TileLayer`         | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `TripsLayer`        | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `H3ClusterLayer`    | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `H3HexagonLayer`    | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `Tile3DLayer`       | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `TerrainLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/geo-layers`         | `MVTLayer`          | ✅    | ✅ Use [getRenderedFeaturesAsync](https://deck.gl/next/docs/api-reference/geo-layers/mvt-layer.md#getrenderedfeaturesasync) on either backend. |
| `@deck.gl/geo-layers`         | `GeohashLayer`      | ✅    | ✅ v9.4                                                                                                                                             |
| `@deck.gl/carto`              | `ClusterTileLayer`  | ✅    | ❌                                                                                                                                                  |
| `@deck.gl/carto`              | `H3TileLayer`       | ✅    | ❌                                                                                                                                                  |
| `@deck.gl/carto`              | `HeatmapTileLayer`  | ✅    | ❌                                                                                                                                                  |
| `@deck.gl/carto`              | `PointLabelLayer`   | ✅    | 🚧                                                                                                                                                  |
| `@deck.gl/carto`              | `QuadbinTileLayer`  | ✅    | ❌                                                                                                                                                  |
| `@deck.gl/carto`              | `RasterTileLayer`   | ✅    | ❌                                                                                                                                                  |
| `@deck.gl/carto`              | `VectorTileLayer`   | ✅    | ❌                                                                                                                                                  |

`GeoJsonLayer` supports polygon, line, and text point rendering on WebGPU. `TextLayer` supports glyph rendering and text backgrounds. The `PointLabelLayer` render suite covers label backgrounds and collision filtering on WebGPU.

* `S2Layer`, `QuadkeyLayer`, and `GeohashLayer` inherit their WebGPU rendering from `PolygonLayer`, including extruded, stroked, and wireframe cells.
* `H3HexagonLayer` supports both its high-precision `PolygonLayer` path and its instanced `ColumnLayer` path on WebGPU.
* `H3ClusterLayer` renders through the polygon path.
* `A5Layer` inherits its WebGPU rendering from `PolygonLayer` and supports both bigint and hexadecimal A5 cell identifiers.
* `Tile3DLayer` supports point-cloud, glTF scenegraph, and I3S mesh tile content on WebGPU.

ScreenGridLayer and GridLayer can aggregate on the GPU with automatic domains and picking metadata. GridLayer also supports percentile filtering and quantile/ordinal color scales. CPU-facing metadata uses asynchronous snapshots; explicit-domain rendering without picking or distribution scales keeps the result path on the GPU.

## Extensions[​](#extensions "Direct link to Extensions")

The table below covers the public extensions in `@deck.gl/extensions`. All listed extensions support WebGPU. Custom shaders need compatible hooks. ScreenGridLayer and GridLayer execute compatible extension hooks on input points before reduction; DataFilterExtension filtering and ClipExtension are covered by aggregation regression tests.

| Module                | Extension                  | WebGL | WebGPU |
| --------------------- | -------------------------- | ----- | ------ |
| `@deck.gl/extensions` | `BrushingExtension`        | ✅    | ✅     |
| `@deck.gl/extensions` | `DataFilterExtension`      | ✅    | ✅     |
| `@deck.gl/extensions` | `Fp64Extension`            | ✅    | ✅     |
| `@deck.gl/extensions` | `PathStyleExtension`       | ✅    | ✅     |
| `@deck.gl/extensions` | `FillStyleExtension`       | ✅    | ✅     |
| `@deck.gl/extensions` | `ClipExtension`            | ✅    | ✅     |
| `@deck.gl/extensions` | `CollisionFilterExtension` | ✅    | ✅     |
| `@deck.gl/extensions` | `MaskExtension`            | ✅    | ✅     |
| `@deck.gl/extensions` | `TerrainExtension`         | ✅    | ✅     |

`TerrainExtension` supports both `terrainDrawMode` values on WebGPU. Terrain sources used for offset fitting must report their elevation range. See the [terrain extension reference](https://deck.gl/next/docs/api-reference/extensions/terrain-extension.md#limitations).

## Effects[​](#effects "Direct link to Effects")

The table below covers the public effect classes exported by `@deck.gl/core`.

| Module          | Effect                                                                                          | WebGL | WebGPU | Notes                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------- | ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@deck.gl/core` | [`LightingEffect`](https://deck.gl/next/docs/api-reference/core/lighting-effect.md)        | ✅    | ✅     | Material lighting and [`castShadows`](https://deck.gl/next/docs/api-reference/core/directional-light.md#castshadows) shadows work on both backends. |
| `@deck.gl/core` | [`PostProcessEffect`](https://deck.gl/next/docs/api-reference/core/post-process-effect.md) | ✅    | ✅     | WebGPU requires effect passes with WGSL source.                                                                                                          |
| `@deck.gl/core` | [`ShadowMapEffect`](https://deck.gl/next/docs/api-reference/core/shadow-map-effect.md)     | ❌    | ✅     | Provides soft, cascaded shadows for one directional light and one viewport with a finite, positive camera depth range.                                   |

## Features[​](#features "Direct link to Features")

| Feature                   | Status | Comment                                                                                                                                                                                                                                                                                         |
| ------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Views                     | 🚧     | The core `project` and `project32` shader modules have WGSL ports, so standard view/projection paths should work.                                                                                                                                                                               |
| Picking                   | ✅     | `Deck` does **async** picking on WebGPU, including hover and click picking paths.                                                                                                                                                                                                               |
| Built-in layer extensions | ✅     | See the [extension compatibility table](#extensions).                                                                                                                                                                                                                                           |
| Custom layer shaders      | 🚧     | To use extensions, declare compatible [WGSL shader hooks](https://deck.gl/next/docs/developer-guide/custom-layers/layer-extensions.md#webgpu-shader-plugins).                                                                                                                              |
| GPU transforms            | 🚧     | Underlying GPU transform APIs are evolving, but deck.gl still has transform-gated tests and no documented WebGPU support for transform-based workflows.                                                                                                                                         |
| Constant attributes       | ✅     | `AttributeManager` now materializes constant attributes into full buffers on WebGPU as a compatibility path for layers that rely on constant accessors.                                                                                                                                         |
| Attribute transitions     | ❌     | Accessors set in a layer's [`transitions`](https://deck.gl/next/docs/api-reference/core/layer.md#transitions) prop change to their new values without animating, and deck.gl logs a warning. Callbacks such as `onEnd` are not called. Transitions of number props such as `opacity` work. |
| Base map overlays         | 🚧     | Transparent overlay integration still requires premultiplied-alpha work across deck and the base map stack.                                                                                                                                                                                     |
| Base map interleaving     | ❌     | No current base map integration path supports WebGPU interleaving.                                                                                                                                                                                                                              |

## Background[​](#background "Direct link to Background")

While the visible WebGPU surface is still limited, much of the groundwork has already happened in luma.gl, the GPU framework powering deck.gl. deck.gl is following that work by porting its shader modules, layers, and render features incrementally.

## Participating[​](#participating "Direct link to Participating")

If you want to contribute to deck.gl WebGPU development, or just follow along, we have a dedicated channel in the OpenJS / Open Visualization slack community.

You can also check release tracker tasks and ongoing implementation work on GitHub.
