// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'website-examples/wind/app';

import {makeExample} from '../components';

/** Connects the wind example to the website. */
class WindDemo extends Component {
  /** Title shown above the description. */
  static title = 'Wind of Hurricane Melissa';

  /** Source directory of the example. */
  static code = `${GITHUB_TREE}/examples/website/wind`;

  /** Enables graphics backend selection for this demo. The wind needs WebGPU. */
  static hasDeviceTabs = true;

  /** Describes the data and the colors in the info panel. */
  static renderInfo() {
    return (
      <div>
        <p>
          Wind 10 m above the ground from 26 to 30 October 2025. A compute shader simulates
          particles, and a LineLayer draws them from the same GPU buffers.
        </p>
        <p>
          Blue is light wind, teal is about 12 m/s and amber is a storm of 25 m/s or more. Zoom in
          on the Caribbean to see the eye.
        </p>
        <p>
          Data source: <a href="https://registry.opendata.aws/noaa-gfs-bdp-pds/">NOAA GFS</a>, 0.25°
          grid, and <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        </p>
      </div>
    );
  }

  /** Renders the example on the selected device. */
  render() {
    return (
      <div style={{width: '100%', height: '100%', position: 'absolute', background: '#0c0f20'}}>
        <App key={this.props.device?.type} {...this.props} />
      </div>
    );
  }
}

export default makeExample(WindDemo);
