# Html minimap

A main view and a minimap, each over its own MapLibre map, with deck.gl owning the camera. This is a reverse-controlled map: drag the main view and both maps follow.

- Each base map renders inside [`<Html behind viewId>`](https://deck.gl/docs/api-reference/react/html), so it sits in its view's area, under the deck.gl canvas.
- Each map is moved with `jumpTo` from [`useViewportListener`](https://deck.gl/docs/api-reference/react/hooks#useviewportlistener), after each frame that changes its view, without re-rendering React.
- A marker is pinned to a coordinate with `<Html position center>`.

### Usage

Copy the content of this folder to your project. Run

```bash
npm install
npm start
```

### Basemap

The base maps are provided by [OpenFreeMap](https://openfreemap.org/).
