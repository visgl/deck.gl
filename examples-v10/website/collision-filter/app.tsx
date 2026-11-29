// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global fetch */
import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import {GeoJsonLayer, TextLayer} from '@deck.gl/react/layers';
import {CollisionFilterExtension, CollisionFilterExtensionProps} from '@deck.gl/extensions';
import {calculateLabels, Label} from './calculate-labels';

import type {Position, MapViewState} from '@deck.gl/core';
import type {FeatureCollection, Geometry} from 'geojson';

const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/collision-filter/ne_10_roads.json';

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -100,
  latitude: 24,
  zoom: 5,
  pitch: 0,
  bearing: 0
};

type RoadProperties = {
  name: string;
  scalerank: number;
};

export default function App({
  device,
  mapStyle = 'https://tiles.openfreemap.org/styles/dark',
  sizeScale = 10,
  collisionEnabled = true,
  pointSpacing = 5
}: {
  device?: Device;
  mapStyle?: string;
  sizeScale?: number;
  collisionEnabled?: boolean;
  pointSpacing?: number;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [roads, setRoads] = useState<FeatureCollection<Geometry, RoadProperties>>();

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    fetch(DATA_URL)
      .then(resp => resp.json())
      .then(setRoads);
  }, []);

  const roadLabels = useMemo(
    () => calculateLabels(roads, d => d.name !== null, pointSpacing),
    [roads, pointSpacing]
  );

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={12}
      minZoom={5}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device}>
        <GeoJsonLayer
          id="roads-outline"
          data={roads}
          getLineWidth={f => f.properties.scalerank + 2}
          lineWidthScale={40}
          lineWidthMinPixels={3}
          getLineColor={[0, 173, 230]}
        />
        <GeoJsonLayer
          id="roads"
          data={roads}
          getLineWidth={f => f.properties.scalerank}
          lineWidthScale={40}
          lineWidthMinPixels={1}
          parameters={{depthCompare: 'always'}}
          getLineColor={[255, 255, 255]}
        />
        <TextLayer<Label<RoadProperties>, CollisionFilterExtensionProps>
          id="labels"
          data={roadLabels}
          getColor={[0, 0, 0]}
          getBackgroundColor={[255, 255, 255]}
          getBorderColor={[0, 173, 230]}
          getBorderWidth={1}
          getPosition={d => d.position as Position}
          getText={d => d.parent.name}
          getSize={d => Math.max(d.parent.scalerank * 2, 10)}
          getAngle={d => d.angle}
          billboard={false}
          background={true}
          backgroundPadding={[4, 1]}
          characterSet="auto"
          fontFamily="monospace"
          // CollisionFilterExtension props
          collisionEnabled={collisionEnabled}
          getCollisionPriority={d => d.priority}
          collisionTestProps={{sizeScale}}
          extensions={[new CollisionFilterExtension()]}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
