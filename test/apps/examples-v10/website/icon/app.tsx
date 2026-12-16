// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {createLayerComponent, Html} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import {LoadingWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import {IconLayer} from '@deck.gl/react/layers';
import type {Table} from 'apache-arrow';
import {ParquetLoader} from '@loaders.gl/tables/parquet';
import {JSONTableLoader} from '@loaders.gl/tables/json';
import {isArrowTable} from '@math.gl/core/arrow';

import {IconClusterLayer as DeckIconClusterLayer} from './icon-cluster-layer';
import type {IconClusterLayerPickingInfo} from './icon-cluster-layer';
import type {PickingInfo, MapViewState} from '@deck.gl/core';
import {Device} from '@luma.gl/core';

// Full meteorite landings table
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/479ec6c4c9788b2e80df9a1fe3e42443208523e2/examples/icon/meteorites.parquet';

/** `IconClusterLayer` as a React component. */
const IconClusterLayer = createLayerComponent(DeckIconClusterLayer);

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -35,
  latitude: 36.7,
  zoom: 1.8,
  maxZoom: 20,
  pitch: 0,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

type Meteorite = {
  coordinates: [longitude: number, latitude: number];
  name: string;
  class: string;
  mass: number;
  year: number;
};

/**
 * Ref callback for the cluster list. It keeps wheel events on the list from reaching the map,
 * which would zoom and close the list, so the list scrolls. The listener is native because the
 * map's own listener runs before React's handlers.
 */
function keepWheelFromMap(element: HTMLDivElement | null) {
  if (!element) {
    return undefined;
  }
  /** Ends the wheel event at the list, before the map's listener sees it. */
  const stopPropagation = (event: WheelEvent) => event.stopPropagation();
  element.addEventListener('wheel', stopPropagation);
  return () => element.removeEventListener('wheel', stopPropagation);
}

function renderTooltip(info: IconClusterLayerPickingInfo<Meteorite>) {
  const {object, objects, x, y} = info;

  if (objects) {
    return (
      <div className="tooltip interactive" style={{left: x, top: y}} ref={keepWheelFromMap}>
        {objects.map(({name, year, mass, class: meteorClass}) => {
          return (
            <div key={name}>
              <h5>{name}</h5>
              <div>Year: {year || 'unknown'}</div>
              <div>Class: {meteorClass}</div>
              <div>Mass: {mass}g</div>
            </div>
          );
        })}
      </div>
    );
  }

  if (!object) {
    return null;
  }

  return 'cluster' in object && object.cluster ? (
    <div className="tooltip" style={{left: x, top: y}}>
      {object.point_count} records
    </div>
  ) : (
    <div className="tooltip" style={{left: x, top: y}}>
      {object.name} {object.year ? `(${object.year})` : ''}
    </div>
  );
}

/* eslint-disable react/no-deprecated */
export default function App({
  device,
  data = DATA_URL,
  onDataLoad,
  iconMapping = new URL('./data/location-icon-mapping.json', import.meta.url).href,
  iconAtlas = new URL('./data/location-icon-atlas.png', import.meta.url).href,
  showCluster = true,
  mapStyle = MAP_STYLE
}: {
  device?: Device;
  showCluster?: boolean;
  data?: string | Table;
  /** Called after data loads with the total row count, before visibility or filtering. */
  onDataLoad?: (count: number) => void;
  iconMapping?: string;
  iconAtlas?: string;
  mapStyle?: string;
}) {
  /** The MapLibre map, once react-map-gl has created it. */
  const [map, setMap] = useState<MapRef | null>(null);
  const [hoverInfo, setHoverInfo] = useState<IconClusterLayerPickingInfo<Meteorite> | null>(null);

  const hideTooltip = useCallback(() => {
    setHoverInfo(null);
  }, []);
  const expandTooltip = useCallback(
    (info: PickingInfo) => {
      if (info.picked && showCluster) {
        setHoverInfo(info);
      } else {
        setHoverInfo(null);
      }
    },
    [showCluster]
  );

  /** Props both layers share. */
  const layerProps = {
    // Sample row: {coordinates: [-5.86666, 30.23322], name: "Northwest Africa 724", class: "LL3", mass: 1200, year: 0}
    data,
    loaders: [ParquetLoader, JSONTableLoader],
    loadOptions: {core: {worker: false}},
    onDataLoad: table => {
      if (isArrowTable(table)) {
        onDataLoad?.(table.numRows);
      }
    },
    pickable: true,
    getPosition: (d: Meteorite) => Array.from(d.coordinates) as [number, number],
    iconAtlas,
    iconMapping,
    // An expanded cluster's list stays open until the map moves or the user clicks elsewhere
    onHover: hoverInfo?.objects ? undefined : setHoverInfo
  };

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={INITIAL_VIEW_STATE.maxZoom}
      dragRotate={false}
      onMove={hideTooltip}
    >
      <DeckGL map={map} device={device} onClick={expandTooltip}>
        <LoadingWidget />
        {showCluster ? (
          <IconClusterLayer<Meteorite> {...layerProps} id="icon-cluster" sizeScale={40} />
        ) : (
          <IconLayer<Meteorite>
            {...layerProps}
            id="icon"
            getPosition={{sql: 'coordinates::ARRAY[2]'}}
            getIcon={() => 'marker'}
            sizeUnits="meters"
            sizeScale={2000}
            sizeMinPixels={6}
          />
        )}
        <Html>{hoverInfo && renderTooltip(hoverInfo)}</Html>
      </DeckGL>
    </Map>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
