// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Component} from 'react';
import App from 'v10-website-examples/terrain/app';
import {GITHUB_TREE, MAPBOX_STYLES} from '../constants/defaults';

import {makeExample} from '../components';

/** Provides locations for the example. */
const LOCATIONS = {
  'Mt. St Helens': {
    latitude: 46.2,
    longitude: -122.18,
    zoom: 12.5,
    bearing: 120
  },
  'Grand Canyon': {
    latitude: 36.1101,
    longitude: -112.1906,
    zoom: 12.5
  },
  'San Francisco': {
    latitude: 37.6,
    longitude: -122.1173,
    zoom: 10
  },
  'Los Angeles': {
    latitude: 34.0524,
    longitude: -118.2413,
    zoom: 10
  },
  'New York City': {
    latitude: 40.7311,
    longitude: -73.9838,
    zoom: 13
  },
  Melbourne: {
    latitude: -37.8173,
    longitude: 144.9656,
    zoom: 11.5
  },
  Dallas: {
    latitude: 32.8,
    longitude: -97.0376,
    zoom: 10
  }
};

/** Provides surface images for the example. */
const SURFACE_IMAGES = {
  Satellite: 'https://tiles.versatiles.org/tiles/satellite/{z}/{x}/{y}.webp',
  Street: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  None: null
};

/** Connects the Arrow terrain example to the website controls. */
class TerrainDemo extends Component {
  /** Title shown above the example controls. */
  static title = 'Terrains';

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  /** Source directory for this Arrow example. */
  static code = `${GITHUB_TREE}/test/apps/examples-v10/website/terrain`;

  /** Interactive controls and their initial values. */
  static parameters = {
    globeView: {displayName: 'Globe View', type: 'checkbox', value: false},
    location: {
      displayName: 'Location',
      type: 'select',
      options: Object.keys(LOCATIONS),
      value: 'Mt. St Helens'
    },
    surface: {
      displayName: 'Surface',
      type: 'select',
      options: Object.keys(SURFACE_IMAGES),
      value: 'Satellite'
    },
    wireframe: {displayName: 'Wireframe', type: 'checkbox', value: false},
    minZoom: {
      displayName: 'Min Zoom',
      type: 'range',
      value: 0,
      step: 1,
      min: 0,
      max: 12,
      accentColor: '#0275ff'
    },
    maxZoom: {
      displayName: 'Max Zoom',
      type: 'range',
      value: 12,
      step: 1,
      min: 0,
      max: 12,
      accentColor: '#0275ff'
    },
    visibleMinZoom: {
      displayName: 'Visible Min Zoom',
      type: 'range',
      value: 0,
      step: 1,
      min: 0,
      max: 19,
      accentColor: '#1a2b4a'
    },
    visibleMaxZoom: {
      displayName: 'Visible Max Zoom',
      type: 'range',
      value: 19,
      step: 1,
      min: 0,
      max: 19,
      accentColor: '#1a2b4a'
    },
    zoomOffset: {
      displayName: 'Zoom Offset',
      type: 'range',
      value: 0,
      min: -2,
      max: 2,
      step: 1
    }
  };

  /** Base map style used by the demo. */
  static mapStyle = MAPBOX_STYLES.BLANK;

  /** Renders the description, legend, and data summary. */
  static renderInfo(meta) {
    return (
      <div>
        <p>Reconstructed 3D terrain from Mapterhorn elevation tiles.</p>
        <div>
          Data sources:
          <div>
            <a href="https://mapterhorn.com/attribution">Mapterhorn terrain</a>
          </div>
          <div>
            <a href="https://versatiles.org/sources/">VersaTiles satellite imagery</a>
          </div>
          <div>
            <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>
          </div>
        </div>
        <div className="layout">
          <div className="stat col-1-2">
            Viewport Zoom<b>{meta.zoom != null ? meta.zoom.toFixed(1) : '-'}</b>
          </div>
        </div>
      </div>
    );
  }

  /** Manages on zoom change for the example. */
  _onZoomChange = zoom => {
    this.props.onStateChange({zoom});
  };

  /** Renders the Arrow demo with the current controls and data. */
  render() {
    /** Provides params, data, ...other props for the example. */
    const {params, data, ...otherProps} = this.props;
    /** Provides location,
      surface,
      wireframe,
      globe view,
      min zoom,
      max zoom,
      visible min zoom,
      visible max zoom,
      zoom offset for the example. */
    const {
      location,
      surface,
      wireframe,
      globeView,
      minZoom,
      maxZoom,
      visibleMinZoom,
      visibleMaxZoom,
      zoomOffset
    } = params;

    /** Provides initial view state for the example. */
    const initialViewState = LOCATIONS[location.value];
    initialViewState.pitch = 45;

    return (
      <div style={{background: '#111', height: '100%'}}>
        <App
          {...otherProps}
          data={data}
          initialViewState={initialViewState}
          texture={SURFACE_IMAGES[surface.value]}
          wireframe={wireframe.value}
          globeView={globeView.value}
          minZoom={minZoom.value}
          maxZoom={maxZoom.value}
          visibleMinZoom={visibleMinZoom.value}
          visibleMaxZoom={visibleMaxZoom.value}
          zoomOffset={zoomOffset.value}
          onZoomChange={this._onZoomChange}
        />
      </div>
    );
  }
}

export default makeExample(TerrainDemo);
