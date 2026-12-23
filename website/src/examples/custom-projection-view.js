// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'website-examples/projections/app';

import {makeExample} from '../components';

class CustomProjectionViewDemo extends Component {
  static title = 'One World in Four Projections';

  static code = `${GITHUB_TREE}/examples/website/projections`;

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  static parameters = {
    showCircles: {displayName: 'Show circles', type: 'checkbox', value: true}
  };

  static renderInfo() {
    return (
      <div>
        <p>Every circle has a radius of 500 km on the ground.</p>
        <p>Hover over a country to compare its size in each projection.</p>
        <p>
          Data source: <a href="https://www.naturalearthdata.com">Natural Earth</a>
        </p>
      </div>
    );
  }

  render() {
    const {device, params} = this.props;
    return (
      <div style={{width: '100%', height: '100%', position: 'absolute', background: '#111'}}>
        <App key={device?.type} device={device} showCircles={params.showCircles.value} />
      </div>
    );
  }
}

export default makeExample(CustomProjectionViewDemo);
