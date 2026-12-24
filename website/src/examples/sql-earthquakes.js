// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'website-examples/sql-earthquakes/app';
// TODO: move the file to visgl/deck.gl-data and point the app's DATA_URL there
import dataUrl from 'website-examples/sql-earthquakes/public/earthquakes.parquet?url';

import {makeExample} from '../components';

/** Connects the SQL earthquakes example to the website. */
class SQLEarthquakesDemo extends Component {
  /** Title shown above the description. */
  static title = 'Earthquakes in SQL';

  /** Source directory of the example. */
  static code = `${GITHUB_TREE}/examples/website/sql-earthquakes`;

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  /** Renders the description and data credits. */
  static renderInfo() {
    return (
      <div>
        <p>
          Earthquakes from 1979 to 2019. One SQL query picks the rows, and two SQL expressions set
          the size and color of each circle.
        </p>
        <p>
          Move a slider or type your own SQL. Try <code>AND depth_km &gt; 300</code> at the end of
          the query. The columns are <code>longitude</code>, <code>latitude</code>,{' '}
          <code>depth_km</code> and <code>magnitude</code>.
        </p>
        <p>
          Data: <a href="https://earthquake.usgs.gov/data/comcat/">U.S. Geological Survey</a>,
          magnitude 4.5 and above. Land:{' '}
          <a href="https://www.naturalearthdata.com">Natural Earth</a>.
        </p>
      </div>
    );
  }

  /** Renders the example, with a new instance for each graphics backend. */
  render() {
    const {device} = this.props;
    return <App key={device?.type} device={device} data={dataUrl} />;
  }
}

export default makeExample(SQLEarthquakesDemo);
