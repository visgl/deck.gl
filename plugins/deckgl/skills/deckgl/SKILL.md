---
name: deckgl
description: >-
  Route deck.gl work to the canonical docs under docs/ (layers, accessors,
  views, Deck/DeckGL, React, Mapbox/MapLibre/Google Maps/ArcGIS/CARTO, widgets,
  extensions, JSON, performance, picking, effects, upgrades). Use when writing
  or reviewing deck.gl code in JavaScript, TypeScript, or React — do not copy
  API snippets from memory when a docs page exists.
---

# deck.gl docs router

Canonical docs live in `docs/` and at `https://deck.gl/docs/...`. Read those
pages instead of reinventing APIs. Raw Markdown is at the same path with a
`.md` suffix (docs home: `https://deck.gl/docs.md`). Remote agents can start
from [https://deck.gl/llms.txt](https://deck.gl/llms.txt).

Guidance that is easy to miss:

- Open the target class or layer's `docs/api-reference/...` page before writing props.
- Check `docs/upgrade-guide.md` for version differences; `docs/whats-new.md` for recent additions.
- The full sidebar catalog is in [references/doc-index.md](references/doc-index.md) (regenerate with `node plugins/deckgl/scripts/generate-doc-index.mjs`).

## Task → doc

| Task | Read first |
| --- | --- |
| Install / first app / CDN | `docs/get-started/getting-started.md` |
| Standalone JS (no React) | `docs/get-started/using-standalone.md` |
| React setup | `docs/get-started/using-with-react.md`, `docs/developer-guide/react/get-started.md`, `docs/api-reference/react/deckgl.md` |
| TypeScript types | `docs/get-started/using-with-typescript.md` |
| Base map overview | `docs/get-started/using-with-map.md` |
| Mapbox GL JS | `docs/developer-guide/base-maps/using-with-mapbox.md`, `docs/api-reference/mapbox/mapbox-overlay.md` |
| MapLibre GL JS | `docs/developer-guide/base-maps/using-with-maplibre.md`, `docs/api-reference/maplibre/overview.md` |
| Google Maps | `docs/developer-guide/base-maps/using-with-google-maps.md`, `docs/api-reference/google-maps/google-maps-overlay.md` |
| ArcGIS | `docs/developer-guide/base-maps/using-with-arcgis.md`, `docs/api-reference/arcgis/overview.md` |
| CARTO | `docs/api-reference/carto/overview.md` |
| React + maps | `docs/developer-guide/react/using-with-maps.md` and `docs/developer-guide/react/base-maps/` |
| Choose / configure a layer | `docs/developer-guide/using-layers.md`, then the layer page under `docs/api-reference/layers/`, `aggregation-layers/`, `geo-layers/`, or `mesh-layers/` (catalog: `docs/api-reference/layers/README.md`) |
| Layer base props / lifecycle | `docs/api-reference/core/layer.md`, `docs/api-reference/core/composite-layer.md` |
| Picking / tooltips / events | `docs/developer-guide/interactivity.md` |
| Views / viewports / controllers | `docs/developer-guide/views.md`, `docs/api-reference/core/` (`*-view`, `*-viewport`, `*-controller`) |
| Coordinate systems / projections | `docs/developer-guide/coordinate-systems.md`, `docs/developer-guide/projection-domains.md` |
| Data loading / Arrow / binary | `docs/developer-guide/loading-data.md`, `docs/developer-guide/using-with-arrow.md` |
| Effects / lighting | `docs/developer-guide/using-effects.md`, `docs/api-reference/core/` (`*-effect`, `*-light`) |
| Performance / scale | `docs/developer-guide/performance.md` |
| Debugging / logging | `docs/developer-guide/debugging.md`, `docs/developer-guide/tips-and-tricks.md` |
| Testing layers | `docs/developer-guide/testing.md`, `docs/api-reference/test-utils/overview.md` |
| WebGPU | `docs/developer-guide/webgpu.md` |
| Custom layers | `docs/developer-guide/custom-layers/README.md` |
| Extensions | `docs/api-reference/extensions/overview.md` |
| Widgets / UI chrome | `docs/api-reference/widgets/overview.md`, `docs/developer-guide/custom-widgets/README.md` |
| JSON / declarative config | `docs/api-reference/json/overview.md` |
| `Deck` / scripting | `docs/api-reference/core/deck.md`, `docs/api-reference/core/deckgl.md` |
| Breaking changes | `docs/upgrade-guide.md` |
| Release highlights | `docs/whats-new.md` |

URL pattern: `docs/<path>.md` → `https://deck.gl/docs/<path>` (and `https://deck.gl/docs/<path>.md`). Folder index pages named `README.md` publish without `/README` (e.g. `docs/api-reference/layers/README.md` → `https://deck.gl/docs/api-reference/layers`).
