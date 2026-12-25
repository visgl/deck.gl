---
description: "Render deck.gl layers in ArcGIS Maps SDK for JavaScript maps and scenes with @deck.gl/arcgis."
---

# Using with ArcGIS

| Pure JS | React | Overlaid | Interleaved |
| ----- | ----- | ----- | ----- |
| ✓ | ✓ | | [example](https://github.com/visgl/deck.gl/tree/10.0-release/examples/get-started/pure-js/arcgis) |

Starting with v8.1, deck.gl has support for ArcGIS with the [@deck.gl/arcgis](../../api-reference/arcgis/overview.md) module.

![deck.gl as a ArcGIS map layer](https://raw.github.com/visgl/deck.gl-data/master/images/whats-new/arcgis.jpg)

2D integration with `MapView` is supported by the [DeckLayer](../../api-reference/arcgis/deck-layer.md) class, see [pure JS example](https://github.com/visgl/deck.gl/tree/10.0-release/examples/get-started/pure-js/arcgis).

3D integration with `SceneView` is experimental and currently targets `viewingMode: 'local'`; `DeckRenderer` attaches as a RenderNode rather than a map layer. See the [DeckRenderer](../../api-reference/arcgis/deck-renderer.md) class.