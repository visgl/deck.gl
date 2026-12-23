// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL, Html} from '@deck.gl/react';
import {_CustomProjectionView as CustomProjectionView} from '@deck.gl/react/core';
import {GeoJsonLayer, PolygonLayer} from '@deck.gl/react/layers';

import type {Deck, Layer, PickingInfo, Viewport} from '@deck.gl/core';
import type {Device} from '@luma.gl/core';
import type {Feature, MultiLineString, MultiPolygon, Polygon} from 'geojson';

// Source data GeoJSON
const DATA_URL =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_admin_0_countries.geojson';

type Country = Feature<Polygon | MultiPolygon, {name: string}>;
type LngLat = [longitude: number, latitude: number];

type Projection = {
  id: string;
  title: string;
  description: string;
  /** EPSG code or PROJ string */
  crs: string;
  center: [longitude: number, latitude: number, altitude: number];
  x: string;
  y: string;
};

const PROJECTIONS: Projection[] = [
  {
    id: 'web-mercator',
    title: 'Web Mercator',
    description: 'Preserves angles, enlarges land near the poles',
    crs: 'EPSG:3857',
    center: [0, 20, 0],
    x: '0%',
    y: '0%'
  },
  {
    id: 'equal-earth',
    title: 'Equal Earth',
    description: 'Preserves area',
    crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m',
    center: [0, 0, 0],
    x: '0%',
    y: '50%'
  },
  {
    id: 'polar-stereographic',
    title: 'Polar stereographic',
    description: 'Preserves angles, centered on the North Pole',
    crs: '+proj=stere +lat_0=90 +lon_0=0 +k=1 +datum=WGS84 +units=m',
    center: [0, 90, 0],
    x: '50%',
    y: '0%'
  },
  {
    id: 'robinson',
    title: 'Robinson',
    description: 'A compromise between shape and area',
    crs: '+proj=robin +lon_0=0 +datum=WGS84 +units=m',
    center: [0, 0, 0],
    x: '50%',
    y: '50%'
  }
];

const INITIAL_VIEW_STATE = Object.fromEntries(
  PROJECTIONS.map(({id, center}) => [id, {center, zoom: 0}])
);

const GRATICULE = getGraticule(30);
const CIRCLES = getCircles(500_000);

type Hovered = {
  index: number;
  name: string;
  /** Drawn area divided by true area, by view id */
  scales: Record<string, number>;
};

export default function App({
  device,
  showCircles = true
}: {
  device?: Device;
  showCircles?: boolean;
}) {
  const deckRef = useRef<Deck<any>>(null);
  // The layers of all views share this promise, so the data loads once
  const [data] = useState(loadData);
  const [hovered, setHovered] = useState<Hovered | null>(null);

  const onHover = useCallback(({object, index}: PickingInfo<Country>) => {
    setHovered(current => {
      if (!object?.geometry || !deckRef.current) return null;
      if (current?.index === index) return current;
      const scales = getAreaScales(object, deckRef.current.getViewports());
      return {index, name: object.properties.name, scales};
    });
  }, []);

  // Each layer id starts with the id of the view that draws it
  const layerFilter = useCallback(
    ({layer, viewport}: {layer: Layer; viewport: Viewport}) =>
      layer.id.startsWith(`${viewport.id}-`),
    []
  );

  const hoveredIndex = hovered ? hovered.index : -1;
  const updateTriggers = useMemo(() => ({getFillColor: hoveredIndex}), [hoveredIndex]);

  return (
    <DeckGL
      ref={deckRef}
      device={device}
      initialViewState={INITIAL_VIEW_STATE}
      layerFilter={layerFilter}
    >
      {PROJECTIONS.map(({id, crs, x, y}) => (
        <CustomProjectionView
          key={id}
          id={id}
          crs={crs}
          resolution={120}
          controller={true}
          x={x}
          y={y}
          width="50%"
          height="50%"
        />
      ))}
      {PROJECTIONS.map(({id}) => (
        <React.Fragment key={id}>
          <GeoJsonLayer
            id={`${id}-graticule`}
            data={GRATICULE}
            getLineColor={[120, 150, 175, 90]}
            getLineWidth={1}
            lineWidthUnits="pixels"
          />
          <GeoJsonLayer<Country['properties']>
            id={`${id}-countries`}
            data={data}
            getFillColor={(_, {index}) => (index === hoveredIndex ? [255, 180, 84] : [62, 92, 112])}
            getLineColor={[17, 17, 17]}
            getLineWidth={0.5}
            lineWidthUnits="pixels"
            updateTriggers={updateTriggers}
            pickable={true}
            onHover={onHover}
          />
          <PolygonLayer<LngLat[]>
            id={`${id}-circles`}
            data={CIRCLES}
            visible={showCircles}
            getPolygon={d => d}
            getFillColor={[255, 90, 140, 90]}
            getLineColor={[255, 120, 160]}
            getLineWidth={1}
            lineWidthUnits="pixels"
          />
        </React.Fragment>
      ))}
      {PROJECTIONS.map(({id, title, description}) => (
        <Html key={id} viewId={id} pointerEvents="none">
          <div style={LABEL_STYLE}>
            <b>{title}</b>
            <div>
              {hovered ? `${hovered.name}: ${formatScale(hovered.scales[id])}` : description}
            </div>
          </div>
        </Html>
      ))}
    </DeckGL>
  );
}

const LABEL_STYLE: React.CSSProperties = {
  position: 'absolute',
  left: 8,
  bottom: 8,
  padding: '4px 8px',
  background: 'rgba(0, 0, 0, 0.6)',
  color: '#fff',
  font: '12px/1.4 sans-serif'
};

function formatScale(scale?: number): string {
  if (!scale) return '';
  // A country that contains a pole has no useful area in some projections
  if (!(scale < 20)) return 'drawn at over 20× its true area';
  return `drawn at ${scale.toFixed(scale < 10 ? 1 : 0)}× its true area`;
}

/** Compares the area of a country in each view with its area in the Equal Earth view, which preserves area. */
function getAreaScales(country: Country, viewports: Viewport[]): Record<string, number> {
  const {type, coordinates} = country.geometry;
  const polygons = type === 'Polygon' ? [coordinates] : coordinates;
  const areas: Record<string, number> = {};
  for (const viewport of viewports) {
    areas[viewport.id] = 0;
    for (const [outerRing] of polygons) {
      areas[viewport.id] += getArea(outerRing.map(p => viewport.projectPosition(p)));
    }
  }
  const trueArea = areas['equal-earth'];
  return Object.fromEntries(Object.entries(areas).map(([id, area]) => [id, area / trueArea]));
}

/** Area of a closed ring, by the shoelace formula */
function getArea(ring: number[][]): number {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  }
  return Math.abs(sum) / 2;
}

/** Meridians and parallels at an interval in degrees */
function getGraticule(step: number): Feature<MultiLineString> {
  const coordinates: LngLat[][] = [];
  for (let lng = -180; lng <= 180; lng += step) {
    coordinates.push([
      [lng, -85],
      [lng, 0],
      [lng, 85]
    ]);
  }
  for (let lat = -60; lat <= 60; lat += step) {
    coordinates.push([
      [-180, lat],
      [0, lat],
      [180, lat]
    ]);
  }
  return {type: 'Feature', properties: {}, geometry: {type: 'MultiLineString', coordinates}};
}

/** Circles with the same radius in meters on the ground, at different latitudes */
function getCircles(radius: number): LngLat[][] {
  const circles: LngLat[][] = [];
  for (let lng = -150; lng <= 150; lng += 30) {
    for (let lat = -60; lat <= 60; lat += 30) {
      circles.push(getCircle([lng, lat], radius));
    }
  }
  return circles;
}

function getCircle([lng, lat]: LngLat, radius: number): LngLat[] {
  const toRadians = Math.PI / 180;
  const angle = radius / 6371008.8;
  const sinLat = Math.sin(lat * toRadians);
  const cosLat = Math.cos(lat * toRadians);
  return Array.from({length: 73}, (_, i) => {
    const bearing = i * 5 * toRadians;
    const sinLat2 = sinLat * Math.cos(angle) + cosLat * Math.sin(angle) * Math.cos(bearing);
    const dLng = Math.atan2(
      Math.sin(bearing) * Math.sin(angle) * cosLat,
      Math.cos(angle) - sinLat * sinLat2
    );
    return [lng + dLng / toRadians, Math.asin(sinLat2) / toRadians];
  });
}

async function loadData(): Promise<Country[]> {
  const response = await fetch(DATA_URL);
  const {features}: {features: Country[]} = await response.json();
  for (const {geometry} of features) {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    for (const position of polygons.flat(2)) {
      // Some longitudes in this file are 180.00000000000014, which wraps to the other side of the map
      position[0] = Math.min(position[0], 180);
    }
  }
  return features;
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
