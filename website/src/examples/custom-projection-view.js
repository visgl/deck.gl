// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import styled from 'styled-components';
import {GITHUB_TREE} from '../constants/defaults';
import {readableInteger} from '../utils/format-utils';
import App, {COLOR_SCALE, EARTHQUAKES_URL, LAND_URL} from 'website-examples/projections/app';
import {PROJECTIONS} from 'website-examples/projections/projections';

import {makeExample} from '../components';
import {isMobile} from '../components/common';

/** Number of earthquakes in all cells. */
const EARTHQUAKE_COUNT = 218396;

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
  /** Title shown above the description. */
  static title = 'Earthquakes in Eight Map Projections';

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  /** Land and earthquake cells, in the order that `render` reads them. */
  static data = [{url: LAND_URL}, {url: EARTHQUAKES_URL}];

  /** Source directory of the example. */
  static code = `${GITHUB_TREE}/examples/website/projections`;

  /** The projection menu in the info panel. */
  static parameters = {
    projection: {
      displayName: 'Projection',
      type: 'select',
      options: PROJECTIONS.map(({name}) => name),
      value: 'Equal Earth, Pacific'
    }
  };

  /** Describes the data, the colors and the selected projection. */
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

  /** Fills in the info panel for the first projection. */
  componentDidMount() {
    this._showProjection();
  }

  /** Updates the info panel when the reader picks another projection. */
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

  /** Renders the example, with a new instance for each graphics backend. */
  render() {
    const {device, data} = this.props;
    return (
      <Frame>
        <App
          key={device?.type}
          device={device}
          projection={this._getProjection()}
          land={data[0]}
          earthquakes={data[1]}
        />
      </Frame>
    );
  }
}

export default makeExample(CustomProjectionViewDemo);
