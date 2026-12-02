# Html minimap

Two MapLibre maps follow two deck.gl views, with deck.gl owning the camera. Each map renders with `<Html behind viewId>`, and a marker is pinned to a coordinate with `<Html position>`.

- `?mode=controlled` re-renders a controlled react-map-gl `<Map>` on every camera change, with `useViewport`.
- The default moves each map with `jumpTo` from `useViewportListener`, without re-rendering React.
- `?animate=1` flies the camera back and forth.

```bash
yarn
yarn start-local
```
