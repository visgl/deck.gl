# Tile loading during camera transitions

Flies a `Tile2DLayer` from zoom 4 to zoom 14 over a synthetic tile server, so you can compare `lodStrategy: 'coverage'`, `_maxNewTilesPerFrame` and `_preloadTransitionTarget` on the same flight.

Tiles are colored by zoom. Each run starts with a cold cache and adds a row to the results table:

- **Req** and **Abort**: tile requests started and aborted during the flight.
- **Stop → full**: milliseconds from the camera stop until every tile at the destination has loaded. A negative value means the destination was ready that long before the camera stopped.
- **Max frame**: the longest gap between two animation frames during the flight, including the frame that follows the camera stop. Browsers throttle background tabs, so keep the tab in front for this column.

## What to look for

- **Coverage** fills the flight with coarser tiles instead of blank areas.
- **Preload** brings Stop → full close to zero. Without coverage, the flight itself shows more blank areas, because the destination takes request slots.
- **Pacing** lowers Max frame when tiles are costly to create. Set Points per tile to 20000 and turn on coverage, which adds hidden tiles.

## Running

From the repository root:

```bash
yarn
cd test/apps/tile-loading
yarn start-local
```
