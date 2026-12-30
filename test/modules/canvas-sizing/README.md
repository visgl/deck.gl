# Canvas sizing QA suite

Sizing changes in deck.gl have often fixed one environment and broken another, and some of those
regressions were not about size at all (blank canvases, layers missing from a map, offsets). This
suite runs every integration through the same resize scenarios and checks the result the same way,
so a change to canvas sizing, device creation or the basemap overlays can be checked in one run.

```bash
yarn test-canvas-sizing
```

This runs `canvas-sizing.spec.ts` in three Vitest projects: `headless` (device pixel ratio 1, also
part of `yarn test-ci`), `canvas-sizing-dpr-2` and `canvas-sizing-dpr-1.5`. A run takes about a
minute.

## When to run it

Run `yarn test-canvas-sizing`, then the manual checks below that apply, when a change touches:

- How `Deck` creates or attaches its device, or sizes its canvas and drawing buffer: `deck.ts`,
  `width`, `height`, `useDevicePixels`, `parent`, `canvas`, `gl`, `device` and resize handling.
- `@deck.gl/mapbox`, `@deck.gl/maplibre` or `@deck.gl/google-maps` overlays.
- A luma.gl upgrade, especially changes to `CanvasContext`, `attach` or device creation.
- Picking or rendering code that converts between CSS pixels and device pixels.

When you fix a sizing bug, add its scenario here, or a check that would have caught it, and its issue
to the table below.

## Matrix

**Integrations** (`harness.ts`)

| Integration | Setup |
| --- | --- |
| `deck` | `Deck` creates its canvas in a container |
| `deck-canvas` | `Deck` draws into a canvas the app supplies |
| `maplibre-overlaid` | `MapLibreOverlay` on MapLibre GL JS 6.22, `interleaved: false` |
| `maplibre-interleaved` | `MapLibreOverlay` on MapLibre GL JS 6.22, `interleaved: true` |
| `mapbox-overlaid` | `MapboxOverlay` on a Mapbox GL JS v3 map (MapLibre with an older Mapbox), `interleaved: false` |
| `mapbox-interleaved` | `MapboxOverlay` on a Mapbox GL JS v3 map (MapLibre with an older Mapbox), `interleaved: true` |

MapLibre comes from `maplibre-gl-v6-22`, the newest release the tests install. The root
`maplibre-gl` is v5. Sizing can change in a minor release: from 6.11.2, MapLibre sizes its canvas to
whole device pixels. [The MapLibre test README](../maplibre/README.md) lists the installed versions.

**Pixel ratios:** 1, 2 and 1.5 for every case, plus `useDevicePixels: false` and `2` for the first
scenarios on the integrations whose canvas Deck owns.

**Scenarios** (`canvas-sizing.spec.ts`), each listed with the issues and PRs it guards against

| Scenario | Integrations | Issues |
| --- | --- | --- |
| initial mount | all | #10599 #10624 #10842 |
| container grows to an odd size | all | #9666 #9886 #9918 |
| container shrinks | all | #9666 #9886 |
| window resizes | all | #9666 #9803 |
| hidden, resized, then shown | all | #9856 #10076 |
| mounted while hidden, then shown | all | #10076 #10599 #10842 |
| every draw during resizes and a drag matches the map | maps | #11668 |
| an earlier resize listener redraws the map | MapLibre | #11668 |
| overlay re-added after the map resized without it | maps | #10688 |
| map container moved to a larger host, then overlay re-added (`reuseMaps`) | maps | #10688 |
| overlay removed and re-added in the same tick (StrictMode) | maps | #10681 |
| Deck recreated on the same container | `deck`, `deck-canvas` | #10688 #11220 |
| fractional zoom with pitch and bearing | maps | #10173 |
| CSS zoom on an ancestor | all | #10703 #10909 |
| map with a border resizes | maps | #11668 |
| map resizes under a CSS zoom | maps | #11668 #10703 |

The ArcGIS check runs `@deck.gl/arcgis`'s draw code on a canvas that is sized like the ArcGIS one, with `width: 100%; height: 100%`. It removes the renderer, resizes the container and checks that the canvas follows it (#11970). The suite does not load ArcGIS itself.

**Checks** after every scenario (`checkFixture`). No scenario asks Deck to redraw, so a frame
that is stale after a change fails.

1. Deck's size and its viewport match the container's CSS size. Mapbox GL JS adds the container's
   border and CSS `zoom` to the map's size, so the last two scenarios compare with the map's canvas.
2. The rendering canvas covers the container exactly.
3. The drawing buffer matches the canvas, at the expected pixel ratio: the map's ratio when
   interleaved, `css-dpr` when overlaid (#10370), and device pixels, CSS zoom included, for Deck alone.
4. deck.gl projects each marker where the map does, or where a fresh viewport of the container's size
   does without a map.
5. The last drawn frame has each marker in view at that position. Markers sit near every corner, so
   a frame drawn at a stale size shows up as missing corner markers.
   Mapbox GL JS v3 draws nothing in headless Chromium, its own background included, so this check is
   skipped for an interleaved Mapbox map that drew no background.
6. Picking at each marker in view returns it.
7. Nothing is logged through `console.error` or `console.warn`, and `onError` is not called.

## Device pixel ratios in headless Chromium

The ratio comes from the Vitest project, not from the test. Two shortcuts don't work:

- Emulating a ratio through the DevTools protocol, which is also what Playwright's
  `deviceScaleFactor` context option does, changes `devicePixelRatio` but does not notify
  `device-pixel-content-box` resize observers. Deck sizes its own canvas from those observers, so
  its canvas stays at CSS size.
- Chromium's `--force-device-scale-factor` flag alone makes the observers report device pixels, but
  leaves `devicePixelRatio` at 1 in headless mode.

So the `canvas-sizing-dpr-*` projects use both. Changing the ratio while the page is open has the
same problem, so a moving window and browser zoom are manual checks below.

Vitest also scales its test frame down when the viewport is taller than the browser window, which
changes the frame's `devicePixelRatio`. The spec sets an 800x600 viewport, which fits.

## What this suite does not cover

Run these by hand in `examples/basemap-browser` before merging a sizing change:

- **Changing the pixel ratio while the page is open:** move the window between a Retina and a
  non-Retina display, and use browser zoom (Cmd/Ctrl + and -), with each basemap, interleaved and
  overlaid (#9887 #10703).
- **Google Maps**, raster and vector maps, interleaved and overlaid, including fullscreen and a CSS
  transform on the map container (#9856 #10056 #10587 #10792). It needs an API key.
- **Mapbox GL JS with hosted styles** and `MapboxOverlay` (#10509 #10709). The suite runs the
  installed Mapbox GL JS v3 with an inline style that needs no access token. Before v3, Mapbox uses
  WebGL 1, so the suite runs `MapboxOverlay` on MapLibre instead and Mapbox needs a manual check.
- **React with react-map-gl**: `useControl` under StrictMode and `<Map reuseMaps>` switching between
  tabs (#10681 #10688).
- **Firefox and Safari** (#10624 #9932).
- **Real basemap styles**, where layers sit under labels with `beforeId` or `slot` (#10734).

The race in #10681, where two attaches to one context both miss luma.gl's existing-device check, does
not happen in this harness. `Deck` attaches with luma.gl's `_reuseDevices`, which prevents it; the
react-map-gl `useControl` check above exercises it.
