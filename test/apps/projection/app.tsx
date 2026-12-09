import * as React from 'react';
import {createRoot} from 'react-dom/client';

import {DeckGL, Html} from '@deck.gl/react';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {
  View,
  PickingInfo,
  MapView,
  MapViewState,
  GlobeView,
  GlobeViewState,
  OrthographicView,
  OrthographicViewState
} from '@deck.gl/core';
import {makePointGrid, makeLineGrid, Point} from './data';
import {Map, Source, Layer} from 'react-map-gl/maplibre';
// Use dev build for source map and debugging
import maplibregl from 'maplibre-gl/dist/maplibre-gl-dev';
import 'maplibre-gl/dist/maplibre-gl.css';
import {CPULineLayer} from './cpu-line-layer';

/** Fills the `<Html>` element, which has the canvas's size. */
const MAP_SIZE = {width: '100%', height: '100%'};

/** The view, camera, data grid and base map of each mode. */
const VIEWS: Record<
  string,
  {
    view: View;
    viewState: any;
    xRange: [number, number];
    yRange: [number, number];
    step: number;
    baseMap: 'mercator' | 'globe' | false;
  }
> = {
  map: {
    view: new MapView(),
    viewState: {
      longitude: 0,
      latitude: 0,
      zoom: 1
    } satisfies MapViewState,
    baseMap: 'mercator',
    xRange: [-180, 180],
    yRange: [-85, 85],
    step: 5
  },
  'map-high-zoom': {
    view: new MapView(),
    viewState: {
      longitude: 24.87,
      latitude: 60.175,
      zoom: 16
    } satisfies MapViewState,
    baseMap: 'mercator',
    xRange: [24.86, 24.88],
    yRange: [60.17, 60.18],
    step: 1 / 3000
  },
  globe: {
    view: new GlobeView(),
    viewState: {
      longitude: 0,
      latitude: 0,
      zoom: 2
    } satisfies GlobeViewState,
    baseMap: 'globe',
    xRange: [-180, 180],
    yRange: [-85, 85],
    step: 5
  },
  orthographic: {
    view: new OrthographicView({flipY: false}),
    viewState: {
      target: [0, 0, 0],
      zoom: 0
    } satisfies OrthographicViewState,
    baseMap: false,
    xRange: [-500, 500],
    yRange: [-400, 400],
    step: 40
  },
  'orthographic-high-zoom': {
    view: new OrthographicView({flipY: false}),
    viewState: {
      target: [20001, 10001, 0],
      zoom: 16
    } satisfies OrthographicViewState,
    baseMap: false,
    xRange: [20000.99, 20001.01],
    yRange: [10000.99, 10001.01],
    step: 1 / 3000
  }
} as const;

/** Shows the picked point's coordinates. */
function getTooltip({object}: PickingInfo): string | null {
  return object ? JSON.stringify(object) : null;
}

/**
 * A grid of points in deck.gl over the same grid as lines in the base map, to compare how the
 * two project. The select switches between views.
 */
function App() {
  /** The mode to show, a key of `VIEWS`. */
  const [viewMode, setViewMode] = React.useState<keyof typeof VIEWS>('map');

  const opts = VIEWS[viewMode];

  const pointData = React.useMemo(() => makePointGrid(opts), [viewMode]);
  const lineData = React.useMemo(() => makeLineGrid(opts), [viewMode]);
  const lineDataGeoJson = React.useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: lineData.map(line => ({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: line
        }
      }))
    };
  }, [lineData]);

  return (
    <>
      <DeckGL
        controller
        parameters={{cullMode: 'back'}}
        initialViewState={opts.viewState}
        getTooltip={getTooltip}
      >
        <deckView view={opts.view} />
        {/* The base map follows deck.gl's camera, so its grid lines show where it projects */}
        {opts.baseMap && (
          <Html behind>
            {viewState => (
              <Map
                {...viewState}
                reuseMaps
                mapLib={maplibregl}
                projection={opts.baseMap || undefined}
                mapStyle="https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
                interactive={false}
                style={MAP_SIZE}
              >
                <Source type="geojson" data={lineDataGeoJson}>
                  <Layer
                    type="line"
                    paint={{
                      'line-color': 'black',
                      'line-width': 1
                    }}
                  />
                </Source>
              </Map>
            )}
          </Html>
        )}
        {/* Reference grid when base map is not available (non-geo) */}
        {!opts.baseMap && (
          <deckLayer
            layer={
              new CPULineLayer<Point[]>({
                id: 'lines',
                data: lineData,
                getStartPosition: d => d[0],
                getEndPosition: d => d[1]
              })
            }
          />
        )}
        <ScatterplotLayer<Point>
          id="points"
          data={pointData}
          getPosition={d => d}
          getRadius={5}
          getFillColor={d => [
            ((d[0] - opts.xRange[0]) / (opts.xRange[1] - opts.xRange[0])) * 255,
            ((d[1] - opts.yRange[0]) / (opts.yRange[1] - opts.yRange[0])) * 255,
            0
          ]}
          opacity={0.8}
          radiusUnits="pixels"
          radiusMaxPixels={5}
          pickable={true}
        />
      </DeckGL>
      <select
        value={viewMode}
        onChange={evt => setViewMode(evt.target.value as keyof typeof VIEWS)}
      >
        {Object.keys(VIEWS).map(mode => (
          <option key={mode} value={mode}>
            {mode}
          </option>
        ))}
      </select>
    </>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
