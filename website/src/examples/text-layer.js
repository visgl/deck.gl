// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {MAPBOX_STYLES, GITHUB_TREE} from '../constants/defaults';
import {readableInteger} from '../utils/format-utils';
import App from 'website-examples/text/app';

import {makeExample} from '../components';

/** Connects the text example to the website controls. */
class TextDemo extends Component {
  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  /** Title shown above the example controls. */
  static title = 'World Cities by Population';

  /** Source directory for this Arrow example. */
  static code = `${GITHUB_TREE}/examples/website/text`;

  /** Interactive controls and their initial values. */
  static parameters = {
    noOverlap: {displayName: 'Prevent overlap', type: 'checkbox', value: true},
    fontSize: {displayName: 'Font Size', type: 'range', value: 32, step: 1, min: 20, max: 80}
  };

  /** Base map style used by the demo. */
  static mapStyle = MAPBOX_STYLES.DARK;

  /** This demo's map does not rotate. */
  static mapTip = null;

  /** Renders the description, legend, and data summary. */
  static renderInfo(meta) {
    return (
      <div>
        <p>World cities with population more than 1000</p>
        <p>
          Data source:
          <a href="https://data.opendatasoft.com/explore/dataset/geonames-all-cities-with-a-population-1000%40public/information/?disjunctive.cou_name_en">
            GeoNames
          </a>
        </p>
        <div className="layout">
          <div className="stat col-1-2">
            No. of cities
            <b>{readableInteger(meta.count || 0)}</b>
          </div>
        </div>
      </div>
    );
  }

  /** Disable collision filtering on WebGPU while preserving the WebGL setting. */
  componentDidMount() {
    // CollisionFilterExtension has not been ported to WebGPU yet. Switching devices remounts the
    // demo, so this runs once per device.
    const {device, params, useParam} = this.props;
    const isWebGPU = device?.type === 'webgpu';
    if (isWebGPU !== Boolean(params.noOverlap.disabled)) {
      useParam({
        noOverlap: isWebGPU
          ? {
              ...TextDemo.parameters.noOverlap,
              displayName: 'Prevent overlap (WebGL only)',
              value: false,
              disabled: true,
              webglValue: params.noOverlap.value
            }
          : {...TextDemo.parameters.noOverlap, value: params.noOverlap.webglValue}
      });
    }
  }

  /** Renders the demo with the current controls and data. */
  render() {
    /** Provides params, data for the example. */
    const {params} = this.props;

    return (
      <App
        device={this.props.device}
        mapStyle={this.props.mapStyle}
        key={this.props.device?.type}
        onDataLoad={count => this.props.onStateChange({count})}
        noOverlap={params.noOverlap.value}
        fontSize={params.fontSize.value}
      />
    );
  }
}

export default makeExample(TextDemo);
