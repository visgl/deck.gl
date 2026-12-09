// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window */
import React, {Component} from 'react';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL, Html} from '@deck.gl/react';
import {MapController, FlyToInterpolator, TRANSITION_EVENTS} from '@deck.gl/core';
import 'maplibre-gl/dist/maplibre-gl.css';

import ControlPanel from './control-panel';

const interruptionStyles = [
  {
    title: 'BREAK',
    style: TRANSITION_EVENTS.BREAK
  },
  {
    title: 'SNAP_TO_END',
    style: TRANSITION_EVENTS.SNAP_TO_END
  },
  {
    title: 'IGNORE',
    style: TRANSITION_EVENTS.IGNORE
  }
];

/** Fills the `<Html>` element, which has the canvas's size. */
const MAP_SIZE = {width: '100%', height: '100%'};

/** Flies the camera to the city picked in the panel, over a base map that follows it. */
export default class App extends Component {
  constructor(props) {
    super(props);
    this.state = {
      viewState: {
        latitude: 37.7751,
        longitude: -122.4193,
        zoom: 11,
        bearing: 0,
        pitch: 0,
        width: 500,
        height: 500
      }
    };
    this._interruptionStyle = TRANSITION_EVENTS.BREAK;
    this._resize = this._resize.bind(this);
    this._onViewStateChange = this._onViewStateChange.bind(this);
  }

  componentDidMount() {
    window.addEventListener('resize', this._resize);
    this._resize();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this._resize);
  }

  _resize() {
    this.setState({
      viewState: {
        ...this.state.viewState,
        width: this.props.width || window.innerWidth,
        height: this.props.height || window.innerHeight
      }
    });
  }

  _easeTo({longitude, latitude}) {
    this.setState({
      viewState: {
        ...this.state.viewState,
        longitude,
        latitude,
        zoom: 11,
        pitch: 0,
        bearing: 0,
        transitionDuration: 'auto',
        transitionInterpolator: new FlyToInterpolator({speed: 2}),
        transitionInterruption: this._interruptionStyle
      }
    });
  }

  _onStyleChange(style) {
    this._interruptionStyle = style;
  }

  _onViewStateChange({viewState}) {
    this.setState({viewState});
  }

  render() {
    const {viewState} = this.state;

    return (
      <div>
        <DeckGL
          viewState={viewState}
          controller={MapController}
          onViewStateChange={this._onViewStateChange}
        >
          {/* The base map follows deck.gl's camera. It gets the camera only: the view state
              also holds the transition settings. */}
          <Html behind>
            {({longitude, latitude, zoom, pitch, bearing}) => (
              <Map
                longitude={longitude}
                latitude={latitude}
                zoom={zoom}
                pitch={pitch}
                bearing={bearing}
                mapStyle="https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json"
                interactive={false}
                style={MAP_SIZE}
              />
            )}
          </Html>
        </DeckGL>

        <ControlPanel
          containerComponent={this.props.containerComponent}
          onViewportChange={this._easeTo.bind(this)}
          interruptionStyles={interruptionStyles}
          onStyleChange={this._onStyleChange.bind(this)}
        />
      </div>
    );
  }
}
