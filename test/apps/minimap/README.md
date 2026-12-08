A main view and a minimap over a TripsLayer, each with its own base map, with deck.gl owning the camera.

Each map is a react-map-gl `Map` in an [`<Html behind viewId>`](https://deck.gl/docs/api-reference/react/html) function child, which passes it the view's view state. Panning either view moves the other's center.

### Usage
Copy the content of this folder to your project. Run
```
npm install
npm start
```
