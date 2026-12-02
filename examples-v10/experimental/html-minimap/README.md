# Html minimap

Two MapLibre maps follow two deck.gl views, with deck.gl owning the camera. Each map renders with `<Html behind viewId>`, and a marker is pinned to a coordinate with `<Html position>`.

- `?mode=controlled` re-renders a controlled react-map-gl `<Map>` on every camera change, with `useViewport`.
- The default moves each map with `jumpTo` from `useViewportListener`, without re-rendering React.
- `?animate=1` flies the camera back and forth.
- `?root=map` uses a map root instead (`DeckGL` from `@deck.gl/react/maplibre` in a react-map-gl `<Map>`), where MapLibre owns the camera. It has an `<Html position>` marker, an `<Html behind>` box, a `CompassWidget` with a React tooltip and a custom widget rendered with `createWidgetComponent(Class, {render})`. Add `&interleaved=1` to draw deck.gl inside MapLibre's render loop, and `&animate=1` to fly the map.

```bash
yarn
yarn start-local
```
