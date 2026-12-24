// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import styled from 'styled-components';
import {GITHUB_TREE} from '../constants/defaults';
import {readableInteger} from '../utils/format-utils';
import App, {COLOR_SCALE} from 'website-examples/projections/app';
import {PROJECTIONS} from 'website-examples/projections/projections';
// TODO: move the file to visgl/deck.gl-data and load it with `static data`
import earthquakes from 'website-examples/projections/public/earthquake-cells.json';

import {makeExample} from '../components';
import {isMobile} from '../components/common';

/** Number of earthquakes in all cells. */
const EARTHQUAKE_COUNT = earthquakes.reduce((sum, cell) => sum + cell.count, 0);

/** Keeps the info panel beside the map, or above it on a phone, so that it does not cover a continent. */
const Frame = styled.div`
  box-sizing: border-box;
  height: 100%;
  padding-right: min(392px, 50%);
  background: #0c0f20;

  ${isMobile} {
    padding: 126px 0 0;
  }
`;

/** Connects the projections example to the website. */
class CustomProjectionViewDemo extends Component {
  static title = 'Earthquakes in Eight Map Projections';

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  static data = {
    url: 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_land.geojson'
  };

  static code = `${GITHUB_TREE}/examples/website/projections`;

  static parameters = {
    projection: {
      displayName: 'Projection',
      type: 'select',
      options: PROJECTIONS.map(({name}) => name),
      value: 'Equal Earth, Pacific'
    }
  };

  static renderInfo({projection}) {
    const counts = COLOR_SCALE.domain();
    const width = `${100 / counts.length}%`;

    return (
      <div>
        <p>
          Earthquakes of magnitude 4.5 and above from 1979 to 2019. The height and color of a cell
          show how many it had.
        </p>
        <div className="layout">
          {counts.map(count => (
            <div
              key={count}
              className="legend"
              style={{background: `rgb(${COLOR_SCALE(count).join(',')})`, width}}
            />
          ))}
        </div>
        <div className="layout">
          {counts.map(count => (
            <div key={count} style={{width}}>
              {count.toLocaleString('en-US')}
            </div>
          ))}
        </div>
        <p>
          Data source: <a href="https://earthquake.usgs.gov/data/comcat/">USGS ComCat</a> and{' '}
          <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        </p>
        <div className="layout">
          <div className="stat col-1-2">
            No. of Earthquakes
            <b>{readableInteger(EARTHQUAKE_COUNT)}</b>
          </div>
        </div>
        {projection && (
          <p>
            {projection.note}
            <br />
            <code>crs: '{projection.crs}'</code>
          </p>
        )}
      </div>
    );
  }

  componentDidMount() {
    this._showProjection();
  }

  componentDidUpdate({params}) {
    if (params.projection.value !== this.props.params.projection.value) {
      this._showProjection();
    }
  }

  /** Finds the projection that is selected in the info panel. */
  _getProjection() {
    return PROJECTIONS.find(({name}) => name === this.props.params.projection.value);
  }

  /** Describes the projection in the info panel. */
  _showProjection() {
    this.props.onStateChange({projection: this._getProjection()});
  }

  render() {
    const {device, data} = this.props;
    return (
      <Frame>
        <App
          key={device?.type}
          device={device}
          projection={this._getProjection()}
          land={data}
          earthquakes={earthquakes}
        />
      </Frame>
    );
  }
}

export default makeExample(CustomProjectionViewDemo);
