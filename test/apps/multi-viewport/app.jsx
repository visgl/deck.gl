// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
import React, {Component} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';

import {DeckGL, Html} from '@deck.gl/react';
import {MapView, FirstPersonView} from '@deck.gl/react/core';
import {PolygonLayer, PointCloudLayer} from '@deck.gl/react/layers';
import {TripsLayer} from '@deck.gl/react/geo-layers';
import 'maplibre-gl/dist/maplibre-gl.css';

// Source data CSV
const DATA_URL = {
  BUILDINGS:
    'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/buildings.json', // eslint-disable-line
  TRIPS: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/trips.json' // eslint-disable-line
};

const LIGHT_SETTINGS = {
  lightsPosition: [-74.05, 40.7, 8000, -73.5, 41, 5000],
  ambientRatio: 0.05,
  diffuseRatio: 0.6,
  specularRatio: 0.8,
  lightsStrength: [3.0, 0.0, 0.5, 0.0],
  numberOfLights: 2
};

const DEFAULT_VIEWPORT_PROPS = {
  longitude: -74,
  latitude: 40.72,
  zoom: 13,
  bearing: 270
};

/** Fills the `<Html>` element, which has the map view's size. */
const MAP_SIZE = {width: '100%', height: '100%'};

/** A red point at the first-person camera's position. */
const REF_POINTS = [
  {
    position: [0, 0, 2],
    color: [255, 0, 0, 255]
  }
];

/**
 * A first-person view above a map view of the same place. Moving either view moves the other.
 */
class Root extends Component {
  constructor(props) {
    super(props);
    this.state = {
      time: 1000,
      trailLength: 50,
      viewStates: {
        firstPerson: {...DEFAULT_VIEWPORT_PROPS, pitch: 0, zoom: 0, position: [0, 0, 2]},
        baseMap: {...DEFAULT_VIEWPORT_PROPS, pitch: 60}
      }
    };

    this._onViewStateChange = this._onViewStateChange.bind(this);
  }

  _onViewStateChange({viewId, viewState}) {
    const viewStates = {...this.state.viewStates, [viewId]: viewState};

    if (viewId === 'baseMap') {
      viewStates.firstPerson = {
        ...viewStates.firstPerson,
        ...viewState,
        pitch: viewStates.firstPerson.pitch,
        zoom: viewStates.firstPerson.zoom
      };
    }
    if (viewId === 'firstPerson') {
      viewStates.baseMap = {
        ...viewStates.baseMap,
        ...viewState,
        pitch: viewStates.baseMap.pitch,
        zoom: viewStates.baseMap.zoom
      };
    }

    this.setState({viewStates});
  }

  render() {
    const {longitude, latitude} = DEFAULT_VIEWPORT_PROPS;
    const {trailLength, time} = this.state;

    return (
      <DeckGL
        id="first-person"
        width="100%"
        height="100%"
        viewState={this.state.viewStates}
        onViewStateChange={this._onViewStateChange}
      >
        <FirstPersonView id="firstPerson" controller={true} height="50%" fovy={50} />
        <MapView id="baseMap" controller={true} y="50%" height="50%" position={[0, 0, 0]} />

        {/* The base map of the lower view follows deck.gl's camera */}
        <Html behind viewId="baseMap">
          {viewState => (
            <Map
              {...viewState}
              mapStyle="https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json"
              interactive={false}
              style={MAP_SIZE}
            />
          )}
        </Html>

        <TripsLayer
          id="trips"
          data={DATA_URL.TRIPS}
          getPath={d => d.segments}
          getColor={d => (d.vendor === 0 ? [253, 128, 93] : [23, 184, 190])}
          opacity={0.3}
          getWidth={2}
          widthMinPixels={2}
          trailLength={trailLength}
          currentTime={time}
        />
        <PolygonLayer
          id="buildings"
          data={DATA_URL.BUILDINGS}
          extruded={true}
          wireframe={false}
          fp64={true}
          opacity={0.5}
          getPolygon={f => f.polygon}
          getElevation={f => f.height}
          getFillColor={() => [74, 80, 87]}
          lightSettings={LIGHT_SETTINGS}
        />
        <PointCloudLayer
          id="ref-point"
          data={REF_POINTS}
          getColor={d => d.color}
          coordinateSystem="meter-offsets"
          coordinateOrigin={[longitude, latitude]}
          opacity={1}
          pointSize={5}
        />
      </DeckGL>
    );
  }
}

const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<Root />);
