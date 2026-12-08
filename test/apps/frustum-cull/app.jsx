// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window */
import React, {Component} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL, Html} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {LineLayer} from '@deck.gl/react/layers';
import {SimpleMeshLayer} from '@deck.gl/react/mesh-layers';
import {WebMercatorViewport} from '@deck.gl/core';
import 'maplibre-gl/dist/maplibre-gl.css';

import {SphereGeometry} from '@luma.gl/engine';

import {getCulling, getFrustumBounds} from './frustum-utils';

const INITIAL_VIEW_STATE = {
  main: {
    width: window.innerWidth,
    height: window.innerHeight,
    latitude: 51.47,
    longitude: 0.45,
    zoom: 8,
    pitch: 30,
    bearing: 45
  },
  minimap: {
    latitude: 51.47,
    longitude: 0.45,
    zoom: 4
  }
};

/** Background of the minimap, under the deck.gl canvas. */
const MINIMAP_STYLE = {
  width: '100%',
  height: '100%',
  background: '#444'
};

/** Fills the `<Html>` element, which has the main view's size. */
const MAP_SIZE = {width: '100%', height: '100%'};

const LABEL_STYLE = {
  position: 'absolute',
  right: '10px',
  top: '10px',
  padding: '10px',
  background: 'white',
  border: '1px solid black'
};

const POSITIONS = [[0.45, 51.47, 10000]];
const MESH = new SphereGeometry({radius: 5000});
/**
 * A main view over a base map and a minimap that shows the main view's frustum. The label says
 * whether a sphere is inside the frustum.
 */
class Root extends Component {
  constructor(props) {
    super(props);
    this.deckRef = React.createRef();
    this.state = {
      viewState: INITIAL_VIEW_STATE
    };

    this._onViewStateChange = this._onViewStateChange.bind(this);
  }

  _onViewStateChange({viewState}) {
    this.setState({
      viewState: {...INITIAL_VIEW_STATE, main: viewState}
    });
  }

  render() {
    const {viewState} = this.state;
    const viewport = new WebMercatorViewport(viewState.main);
    const outDir = getCulling(viewport, POSITIONS[0]);

    const frustomBounds = getFrustumBounds(viewport);
    const cullStatus = outDir ? `OUT (${outDir})` : 'IN';

    return (
      <DeckGL viewState={viewState} ref={this.deckRef} onViewStateChange={this._onViewStateChange}>
        <MapView id="main" controller />
        <MapView id="minimap" clear x={20} y={20} width="20%" height="20%" />

        <Html behind viewId="main">
          {mainViewState => (
            <Map
              {...mainViewState}
              mapStyle="https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json"
              interactive={false}
              style={MAP_SIZE}
            />
          )}
        </Html>
        <Html behind viewId="minimap">
          <div style={MINIMAP_STYLE} />
        </Html>
        <Html>
          <div style={LABEL_STYLE}>Culling Status: {cullStatus}</div>
        </Html>

        <SimpleMeshLayer
          id="mesh"
          data={POSITIONS}
          mesh={MESH}
          getPosition={p => p}
          getColor={[255, 0, 0]}
        />
        <LineLayer
          id="frustum"
          data={frustomBounds}
          getSourcePosition={d => d.source}
          getTargetPosition={d => d.target}
          getColor={d => d.color}
          getWidth={2}
        />
      </DeckGL>
    );
  }
}

/* global document */
const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<Root />);
