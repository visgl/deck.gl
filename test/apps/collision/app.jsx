// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable no-console */
import React, {useCallback, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {createLayerComponent} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import {OPERATION} from '@deck.gl/core';
import {GeoJsonLayer, SolidPolygonLayer, TextLayer} from '@deck.gl/react/layers';
import {CollisionFilterExtension, MaskExtension} from '@deck.gl/extensions';
import {VectorTileLayer as DeckVectorTileLayer} from '@deck.gl/carto';
import {vectorTableSource} from '@carto/api-client';
import 'maplibre-gl/dist/maplibre-gl.css';

const accessToken =
  'eyJhbGciOiJIUzI1NiJ9.eyJhIjoiYWNfbHFlM3p3Z3UiLCJqdGkiOiJkOTU4OWMyZiJ9.78MdzU2J6y-J6Far71_Mh7IQO9eYIZD9nECUiZJAVL4';
const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/voyager-nolabels-gl-style/style.json';
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';
const PLACES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_populated_places_simple.geojson';
const US_STATES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_admin_1_states_provinces_shp.geojson'; //eslint-disable-line

const cartoData = vectorTableSource({
  accessToken,
  connectionName: 'carto_dw',
  tableName: 'carto-demo-data.demo_tables.populated_places'
});

/** The map's starting camera. */
const INITIAL_VIEW_STATE = {
  longitude: -80,
  latitude: 40,
  zoom: 2,
  pitch: 0,
  bearing: 0
};

/** Fills the `#app` element. */
const MAP_SIZE = {width: '100%', height: '100%'};

/** Style of the checkbox panel. `zIndex: 2` keeps it above the deck.gl canvas in the map. */
const PANEL_STYLE = {
  position: 'absolute',
  left: 200,
  top: 0,
  zIndex: 2,
  background: 'white',
  padding: 10
};

/** JSX component for CARTO's `VectorTileLayer`. */
const VectorTileLayer = createLayerComponent(DeckVectorTileLayer);

/** Extensions of the layers that can be masked. One array, so layers keep their extensions. */
const MASK_EXTENSIONS = [new MaskExtension()];
/** Extensions of the layers that hide colliding features and can be masked. */
const COLLISION_EXTENSIONS = [new CollisionFilterExtension(), new MaskExtension()];

/** The polygon of the masked rectangle over North America. */
const MASKED_RECTANGLE = [
  {
    polygon: [
      [-175, 80],
      [-175, 20],
      [-50, 20],
      [-50, 80],
      [-175, 80]
    ]
  }
];

/** Props shared by the point and label layers. */
const POINT_PROPS = {
  pointRadiusUnits: 'pixels',
  getPointRadius: 8,
  getFillColor: d => [25 * d.properties.scalerank, 255 - 25 * d.properties.scalerank, 123],
  onClick: ({object}) => console.log(object.properties)
};

/** Points and labels that hide when they collide, with an optional mask, over a base map. */
export function App() {
  /** The map, once it has mounted, for `DeckGL` to attach to. */
  const [map, setMap] = useState(null);
  /** Whether colliding features are hidden. */
  const [collisionEnabled, setCollisionEnabled] = useState(true);
  /** Whether the selected state masks the layers. */
  const [maskEnabled, setMaskEnabled] = useState(false);
  /** Whether the CARTO places layer shows. */
  const [showCarto, setShowCarto] = useState(false);
  /** Whether the points layer shows. */
  const [showPoints, setShowPoints] = useState(true);
  /** Whether the airport labels show. */
  const [showLabels, setShowLabels] = useState(false);
  /** The horizontal pixel offset of the airport labels. */
  const [offsetX, setOffsetX] = useState(0);
  /** The vertical pixel offset of the airport labels. */
  const [offsetY, setOffsetY] = useState(0);
  /** The horizontal anchor of the airport labels. */
  const [textAnchor, setTextAnchor] = useState('middle');
  /** The vertical alignment of the airport labels. */
  const [alignmentBaseline, setAlignmentBaseline] = useState('center');
  /** The scale of the airport labels in the collision passes. */
  const [textCollisionScale, setTextCollisionScale] = useState(1);
  /** The state whose shape is the mask. */
  const [selectedCounty, selectCounty] = useState(null);

  /** The mask to apply to the layers, if any. */
  const maskId = maskEnabled && 'mask';

  /** Uses the clicked state as the mask. */
  const onClickState = useCallback(info => selectCounty(info.object), []);
  /** Uses California as the mask once the states have loaded. */
  const onDataLoad = useCallback(geojson => {
    const california = geojson.features.find(f => f.properties.name === 'California');
    selectCounty(california);
  }, []);

  return (
    <>
      <Map
        ref={setMap}
        mapStyle={MAP_STYLE}
        initialViewState={INITIAL_VIEW_STATE}
        maxZoom={20}
        style={MAP_SIZE}
      >
        <DeckGL map={map}>
          <GeoJsonLayer id="mask" operation={OPERATION.MASK} data={selectedCounty || []} />
          {maskEnabled && (
            <SolidPolygonLayer
              id="masked-layer"
              data={MASKED_RECTANGLE}
              getFillColor={[77, 138, 244, 200]}
              extensions={MASK_EXTENSIONS}
              maskId={maskId}
            />
          )}
          {maskEnabled && (
            <GeoJsonLayer
              id="us-states"
              data={US_STATES}
              onDataLoad={onDataLoad}
              opacity={0.3}
              stroked={true}
              filled={true}
              getFillColor={[201, 210, 203, 80]}
              lineWidthMinPixels={2}
              onClick={onClickState}
              pickable={true}
              autoHighlight={true}
              highlightColor={[255, 255, 255, 150]}
            />
          )}
          {showCarto && (
            <VectorTileLayer
              id="places"
              data={cartoData}
              getFillColor={[200, 0, 80]}
              pointType="text"
              getText={f => f.properties.name}
              getTextColor={[0, 0, 0]}
              textSizeScale={12}
              parameters={{depthTest: false}}
              extensions={MASK_EXTENSIONS}
              collisionEnabled={collisionEnabled}
              collisionGroup="def"
              getCollisionPriority={0}
              collisionTestProps={{
                sizeScale: 2 // Enlarge text to increase hit area
              }}
              maskId={maskId}
            />
          )}
          {showPoints && (
            <GeoJsonLayer
              id="points"
              data={PLACES}
              pointType="circle"
              {...POINT_PROPS}
              extensions={COLLISION_EXTENSIONS}
              collisionEnabled={collisionEnabled}
              collisionGroup="def"
              getCollisionPriority={d => d.properties.scalerank}
              collisionTestProps={{
                pointAntialiasing: false, // Does this matter for collisions?
                radiusScale: 2 // Enlarge point to increase hit area
              }}
              maskId={maskId}
            />
          )}
          {showLabels && (
            <TextLayer
              id="labels"
              data={AIR_PORTS}
              dataTransform={d => d.features}
              getText={f => f.properties.name}
              getColor={[0, 155, 0]}
              getSize={24}
              getPosition={f => f.geometry.coordinates}
              getTextAnchor={textAnchor}
              getAlignmentBaseline={alignmentBaseline}
              getPixelOffset={[offsetX, offsetY]}
              {...POINT_PROPS}
              extensions={COLLISION_EXTENSIONS}
              getCollisionPriority={d => -d.properties.scalerank}
              collisionEnabled={collisionEnabled}
              collisionGroup="labels"
              collisionTestProps={{
                sizeScale: textCollisionScale
              }}
              maskId={maskId}
            />
          )}
        </DeckGL>
      </Map>
      <div style={PANEL_STYLE}>
        <label>
          <input
            type="checkbox"
            checked={collisionEnabled}
            onChange={() => setCollisionEnabled(!collisionEnabled)}
          />
          Collisions
        </label>
        <label>
          <input
            type="checkbox"
            checked={maskEnabled}
            onChange={() => setMaskEnabled(!maskEnabled)}
          />
          Use mask
        </label>
        <label>
          <input type="checkbox" checked={showCarto} onChange={() => setShowCarto(!showCarto)} />
          Show carto
        </label>
        <label>
          <input type="checkbox" checked={showPoints} onChange={() => setShowPoints(!showPoints)} />
          Show points
        </label>
        <label>
          <input type="checkbox" checked={showLabels} onChange={() => setShowLabels(!showLabels)} />
          Show labels
        </label>
        {showLabels && (
          <>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <label htmlFor="text-collision-scale" style={{whiteSpace: 'nowrap'}}>
                Collision scale
              </label>
              <input
                id="text-collision-scale"
                style={{width: 180}}
                type="range"
                min="1"
                max="3"
                step="0.1"
                value={textCollisionScale}
                onChange={event => setTextCollisionScale(Number(event.target.value))}
              />
              <span style={{width: 40, textAlign: 'right'}}>{textCollisionScale.toFixed(1)}×</span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <span style={{width: 72, whiteSpace: 'nowrap'}}>Anchor</span>
              <select value={textAnchor} onChange={event => setTextAnchor(event.target.value)}>
                <option value="start">start</option>
                <option value="middle">middle</option>
                <option value="end">end</option>
              </select>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <span style={{width: 72, whiteSpace: 'nowrap'}}>Baseline</span>
              <select
                value={alignmentBaseline}
                onChange={event => setAlignmentBaseline(event.target.value)}
              >
                <option value="top">top</option>
                <option value="center">center</option>
                <option value="bottom">bottom</option>
              </select>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <span style={{width: 72, whiteSpace: 'nowrap'}}>Offset X</span>
              <input
                style={{width: 180}}
                type="range"
                min="-200"
                max="200"
                step="1"
                value={offsetX}
                onChange={event => setOffsetX(Number(event.target.value))}
              />
              <span style={{width: 40, textAlign: 'right'}}>{offsetX}</span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <span style={{width: 72, whiteSpace: 'nowrap'}}>Offset Y</span>
              <input
                style={{width: 180}}
                type="range"
                min="-200"
                max="200"
                step="1"
                value={offsetY}
                onChange={event => setOffsetY(Number(event.target.value))}
              />
              <span style={{width: 40, textAlign: 'right'}}>{offsetY}</span>
            </div>
          </>
        )}
      </div>
    </>
  );
}

/* global document */
createRoot(document.getElementById('app')).render(<App />);
