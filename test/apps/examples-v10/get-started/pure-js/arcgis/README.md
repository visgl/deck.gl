## Example: Use deck.gl with Esri ArcGIS API for JavaScript

This sample shows how to use the `@deck.gl/arcgis` module to add a deck.gl layer to an [ArcGIS JavaScript](https://developers.arcgis.com/javascript/) app.

Uses [Vite](https://vitejs.dev/) to bundle and serve files.

## Usage

Run `yarn` at the repository root and again in this example directory. Then run either command from this directory:

- `yarn start-local` serves the example with hot reload.
- `yarn build-local` creates a production bundle in `dist/`.

Both commands use deck.gl source and the ArcGIS SDK installed at the repository root. To use the published deck.gl alpha, run `yarn start` or `yarn build`. Yarn reports an ArcGIS peer warning because alpha.3 declares a 4.x peer range.
