# Tile2DLayer and MVT2DLayer replacement parity

## TileLayer

Both layers use `Tileset2D` and `Tile2DHeader`. URL expansion, index generation, request scheduling, and the cache are shared. The default and independent view consumers match recorded pre-proposal snapshots for the three built-in refinement strategies across a zoom-in and zoom-out sequence. This is a tile visibility test for one map viewport. The layers still have distinct view lifecycle, render, and picking paths.

| Area | Replacement check |
| --- | --- |
| View state and zoom | `Tile2DLayer` tracks every eligible viewport independently and supplies the viewport to `onViewportLoad`. Compare callback order, requests, and sublayer creation at visibility limits, with and without an extent. Include viewports with different zooms. |
| Sublayers and picking | Compare asynchronous props, nested auto-highlight, transformed orthographic culling and picking, wrapped map copies, and normalized colors. The legacy default GeoJSON renderer explicitly forwards the parent's normalized color convention ([#11170](https://github.com/visgl/deck.gl/pull/11170)). |
| Ownership and cleanup | Compare aborts, failed and empty tiles, data replacement, and unload callbacks. Layer-owned tiles emit unload callbacks on finalization. External tilesets have their own lifetime. |
| Subclasses | Audit CARTO spatial-index and cluster layers and custom `TilesetClass` implementations. Legacy `tile.layers`, `tile.isSelected`, and `tile.isVisible` describe the compatibility path. The new API owns sublayers and view state separately. |

Historical fixtures worth porting include transformed picking ([#9703](https://github.com/visgl/deck.gl/pull/9703)), update trigger propagation ([#8035](https://github.com/visgl/deck.gl/pull/8035)), nested auto-highlight ([#7650](https://github.com/visgl/deck.gl/pull/7650)), and unload on finalization ([#10883](https://github.com/visgl/deck.gl/pull/10883)).

### Shared regression cases

The same headless cases run against both layer classes.

| Behavior | Replacement decision and coverage |
| --- | --- |
| Transformed picking | Preserve it. A real Deck pick hits the same object and tile after translation and after a rotation and translation in an orthographic view. The old screen position stops hitting after the transform changes. |
| Normalized colors | Preserve the Deck-level color convention for the built-in GeoJSON renderer. The test toggles from byte to normalized colors and back without refetching. Custom sublayers own their color contract. |
| Custom traversal | Preserve custom index selection, tile IDs, zooms, and metadata. The fixture verifies those hooks through the layer, including the request URL and the rendered tile bounds. The parent chain must lead to lower zooms. Custom parent refinement and specialized CARTO paths still need coverage. |

Keep view state and rendered sublayers outside shared tile headers. A tile can be visible in one view while hidden in another, and two layers can use the same tile data to render different sublayers. The legacy flags and render references cannot represent both cases.

## MVTLayer

| Area | Replacement check |
| --- | --- |
| Input and decoding | Legacy `MVTLayer` defaults to binary and supports TileJSON objects and URLs with metadata and `onDataLoad`. `MVT2DLayer` uses tile-local GeoJSON features and URL templates or compatible external tilesets. Cover TileJSON bounds, attribution, and source swaps. Compare worker and main-thread decode, memory, and frame time with dense tiles before changing the binary default. |
| Queries and extensions | Legacy exposes `getRenderedFeatures`, `tile.dataInWGS84`, typed feature properties, and subclass hooks used by CARTO `VectorTileLayer`. Decide which interfaces the replacement must retain and test the CARTO MVT and alternate data paths. |
| Clipping and rendering | Legacy clips buffered geometry and point anchors at tile boundaries. The proposal uses geographic geometry for globe views and low-zoom extrusions, and its globe path preserves buffered geometry. Compare transparent features, icons and labels on shared edges, polygon holes, and globe seams against the legacy fixtures. Include a caller-provided `ClipExtension`. |
| Picking and highlighting | Both return geographic picked features. Compare explicit and hover IDs across tiles, missing and repeated IDs, filtered sublayer data, and map/globe transitions. Include both legacy decode modes. |

Use the same deterministic tiles and viewport sequences to compare requests and aborts, selected and visible IDs, callback counts, picked objects, and rendered output. Keep the existing shared-view tests for behavior specific to the proposal. A clean single-view comparison would support migrating standard `TileLayer` callers first. Replacing `MVTLayer` also requires a decision on its binary and TileJSON defaults and the specialized callers that rely on them.
