# loadArcGISModules

deck.gl 10.0 (prerelease)

This utility function initializes the classes in this module by loading ArcGIS dependencies. Optionally, it can also load additional dependencies from the `esri` namespace.

## Usage

```
import {loadArcGISModules} from '@deck.gl/arcgis';

loadArcGISModules(['esri/Map', 'esri/views/MapView'], {version: '4.34'})
  .then(({DeckLayer, DeckRenderer, modules}) => {
    const [ArcGISMap, MapView] = modules;

    const layer = new DeckLayer({
      'deck.layers': [
        new ScatterplotLayer({
          data: [
            {position: [0.119, 52.205]}
          ],
          getPosition: d => d.position,
          getFillColor: [255, 0, 0],
          radiusMinPixels: 20
        })
      ]
    });

    const mapView = new MapView({
      container: "viewDiv",
      map: new ArcGISMap({
        basemap: "dark-gray-vector",
        layers: [layer]
      }),
      center: [0.119, 52.205],
      zoom: 5
    });
  });
```

Arguments:

```
loadArcGISModules(modules, loadScriptOptions);
```

* `modules` (string\[], optional) - Array of esri modules to load, passed to [esri-loader](https://github.com/Esri/esri-loader)'s `loadModules`
* `loadScriptOptions` (object, optional) - [esri-loader options](https://github.com/Esri/esri-loader#configuring-esri-loader). The ArcGIS Maps SDK must be 4.29 or later, the first version with `RenderNode`. When the options name no `version` or `url`, ArcGIS 4.34 is loaded, even if the app set a version with esri-loader's `setDefaultOptions`. Pass that version here instead. If the page already loaded ArcGIS, that copy is used and these options are ignored.

Returns: a promise that resolves to an object with the following fields:

* [DeckLayer](https://deck.gl/next/docs/api-reference/arcgis/deck-layer.md)
* [DeckRenderer](https://deck.gl/next/docs/api-reference/arcgis/deck-renderer.md)
* `modules` (object\[]) - if the `modules` argument was specified, will represent an array of the resolved objects

## Using ArcGIS 5.x

esri-loader can load only ArcGIS 4.x from the CDN, because the 5.x CDN is an ES module. To use 5.x, load the CDN in a module script. Then call `loadArcGISModules` from a later module script, with no `version` or `url`. It uses the ArcGIS copy on the page.

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>
<script src="https://unpkg.com/@deck.gl/arcgis@^10.0.0/dist.min.js"></script>
<script type="module" src="https://js.arcgis.com/5.2/"></script>
<script type="module">
  const {DeckLayer, modules} = await deck.loadArcGISModules(['esri/Map', 'esri/views/MapView']);
  const [ArcGISMap, MapView] = modules;
</script>
```

Apps that install `@arcgis/core` from npm import `DeckLayer` and `DeckRenderer` from `@deck.gl/arcgis` instead.
