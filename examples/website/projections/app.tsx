// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {_CustomProjectionView as CustomProjectionView} from '@deck.gl/react/core';
import {PathLayer, SolidPolygonLayer} from '@deck.gl/react/layers';
import {scaleLog} from 'd3-scale';

import {clipPolygon, getGraticule, getMapOutline} from './clip-to-projection';
import {PROJECTIONS} from './projections';

import type {Device} from '@luma.gl/core';
import type {
  Color,
  CustomProjectionViewState,
  PickingInfo,
  _CustomProjectionView as DeckCustomProjectionView
} from '@deck.gl/core';
import type {FeatureCollection, MultiPolygon, Polygon} from 'geojson';
import type {LngLat, Rings} from './clip-to-projection';
import type {Projection} from './projections';

/** Land from Natural Earth. */
export const LAND_URL =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_land.geojson';
/** Earthquakes counted in H3 cells. */
export const EARTHQUAKES_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/df20ddcb9a6edd926a451fd8ae4f2f0f4db78173/examples/projections/earthquake-cells.json'; // eslint-disable-line

/** Color of a cell by its number of earthquakes. */
export const COLOR_SCALE = scaleLog<Color>()
  .domain([1, 10, 100, 1000, 3000])
  .range([
    [62, 50, 112],
    [122, 74, 156],
    [204, 88, 122],
    [255, 146, 72],
    [255, 221, 130]
  ]);

/** Height of a cell in meters for each of its earthquakes. */
const ELEVATION_PER_EARTHQUAKE = 800;

/** Flat layers share one plane, so they are drawn in order. */
const FLAT = {depthCompare: 'always', depthWriteEnabled: false} as const;

/** An H3 cell and the number of earthquakes in it. */
export type EarthquakeCell = {count: number; polygon: LngLat[]};

/** Land polygons as GeoJSON. */
export type Land = FeatureCollection<Polygon | MultiPolygon>;

/** Draws a world map in one of the `PROJECTIONS`. */
export default function App({
  device,
  projection = PROJECTIONS[2],
  land,
  earthquakes
}: {
  device?: Device;
  projection?: Projection;
  land?: Land;
  earthquakes?: EarthquakeCell[];
}) {
  const [mapSize, setMapSize] = useState({width: 0, height: 0});

  // Fits the map again for a new projection or canvas size
  const initialViewState = useMemo(() => fitMap(projection, mapSize), [projection, mapSize]);
  const clippedLand = useMemo(() => land && clipLand(land, projection), [land, projection]);
  const clippedEarthquakes = useMemo(
    () => earthquakes && clipEarthquakes(earthquakes, projection),
    [earthquakes, projection]
  );
  const outline = useMemo(() => [getMapOutline(projection)], [projection]);
  const graticule = useMemo(() => getGraticule(projection), [projection]);

  return (
    <div style={{position: 'relative', height: '100%', background: '#0c0f20'}}>
      <DeckGL<DeckCustomProjectionView>
        device={device}
        initialViewState={initialViewState}
        onResize={setMapSize}
        getTooltip={getTooltip}
      >
        {/*
            `resolution` cuts shapes into 5 degree pieces, so that their edges follow the projection.
            `orthographic` turns off perspective, so that equal areas stay equal when the map is tilted.
          */}
        <CustomProjectionView
          crs={projection.crs}
          resolution={72}
          orthographic={true}
          controller={true}
        />
        <SolidPolygonLayer<LngLat[]>
          id="ocean"
          data={outline}
          getPolygon={ring => ring}
          getFillColor={[18, 23, 46]}
          parameters={FLAT}
        />
        <SolidPolygonLayer<Rings>
          id="land"
          data={clippedLand}
          getPolygon={rings => rings}
          getFillColor={[40, 58, 120]}
          parameters={FLAT}
        />
        <PathLayer<LngLat[]>
          id="graticule"
          data={graticule}
          getPath={line => line}
          getColor={[130, 154, 210, 64]}
          getWidth={1.5}
          widthUnits="pixels"
          parameters={FLAT}
        />
        <SolidPolygonLayer<EarthquakeCell>
          id="earthquakes"
          data={clippedEarthquakes}
          getPolygon={cell => cell.polygon}
          extruded={true}
          getElevation={cell => cell.count * ELEVATION_PER_EARTHQUAKE}
          getFillColor={cell => COLOR_SCALE(cell.count)}
          material={{ambient: 0.6}}
          pickable={true}
        />
      </DeckGL>
    </div>
  );
}

/** Cuts the land at the edges of the map. */
function clipLand({features}: Land, projection: Projection): Rings[] {
  return features.flatMap(({geometry}) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polygons.flatMap(polygon => clipPolygon(polygon as Rings, projection));
  });
}

/** Cuts the earthquake cells at the edges of the map. */
function clipEarthquakes(cells: EarthquakeCell[], projection: Projection): EarthquakeCell[] {
  return cells.flatMap(({count, polygon}) =>
    clipPolygon([polygon], projection).map(([ring]) => ({count, polygon: ring}))
  );
}

/** Centers a map and zooms until it fills the canvas. */
function fitMap(
  {center, size}: Projection,
  {width, height}: {width: number; height: number}
): CustomProjectionViewState {
  // At zoom 0, 512 pixels show the Earth's circumference
  const pixelsPerKilometer = 512 / 40075;
  // Leave a margin around the map
  const scale = (0.92 * Math.min(width / size[0], height / size[1])) / pixelsPerKilometer;
  // The canvas has no size on the first render
  const zoom = Math.log2(scale || 1);
  return {
    center: [...center, 0],
    zoom,
    minZoom: zoom - 1,
    maxZoom: zoom + 4,
    pitch: 30,
    // The arrow keys throw an error if the view state has no bearing
    bearing: 0
  };
}

/** Describes the cell under the pointer. */
function getTooltip({object}: PickingInfo<EarthquakeCell>) {
  return object ? `Earthquakes: ${object.count.toLocaleString()}` : null;
}

/** Draws the example on a page of its own. */
export async function renderToDOM(container: HTMLDivElement) {
  const root = createRoot(container);
  root.render(<App />);

  const [land, earthquakes] = await Promise.all(
    [LAND_URL, EARTHQUAKES_URL].map(async url => (await fetch(url)).json())
  );
  root.render(<App land={land} earthquakes={earthquakes} />);
}
