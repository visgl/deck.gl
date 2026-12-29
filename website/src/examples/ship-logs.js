// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'website-examples/ship-logs/app';

import {makeExample} from '../components';

/** Connects the ship logs example to the website. */
class ShipLogsDemo extends Component {
  /** Title shown above the description. */
  static title = 'A Century of Ship Logs';

  /** Source directory of the example. */
  static code = `${GITHUB_TREE}/examples/website/ship-logs`;

  /** Enables graphics backend selection for this demo. */
  static hasDeviceTabs = true;

  /** Renders the description and data credits. */
  static renderInfo() {
    return (
      <div>
        <p>
          Where did these ships come from, and where did they go? Click the map or drag the circle
          to pick a place. Voyages are blue before they passed it and orange after.
        </p>
        <p>
          The data is 1.5 million positions from the logbooks of sailing ships, 1750 to 1859. DuckDB
          runs in the browser, finds the voyages that passed the place and joins them to the rest of
          their positions. Drag across the chart to select years.
        </p>
        <p>
          The map shows the logbooks that survived and were digitized, which are a small part of all
          voyages. They include ships of the Middelburgsche Commercie Compagnie, which trafficked
          enslaved people across the Atlantic.
        </p>
        <p>
          Data: <a href="https://doi.org/10.5065/D6ZS2TR3">ICOADS Release 3.0</a>,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, reduced to one
          position for each ship and day and split into voyages. Land:{' '}
          <a href="https://www.naturalearthdata.com">Natural Earth</a>.
        </p>
      </div>
    );
  }

  /** Renders the example, with a new instance for each graphics backend. */
  render() {
    const {device} = this.props;
    return <App key={device?.type} device={device} />;
  }
}

export default makeExample(ShipLogsDemo);
