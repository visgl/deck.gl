// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './introduction.module.css';

/** The layers in the picture, from top to bottom. */
const layers = [
  {name: 'PathLayer', to: 'layers/path-layer', data: 'Trails'},
  {name: 'GeoJsonLayer', to: 'layers/geojson-layer', data: 'Glaciers'},
  {name: 'TerrainLayer', to: 'geo-layers/terrain-layer', data: 'Elevation and a satellite image'},
  {name: 'ScatterplotLayer', to: 'layers/scatterplot-layer', data: 'Earthquakes'}
];

/** Shows the four layers of a Mount Rainier map pulled apart, with a name beside each one. */
export default function LayerStack() {
  const imageUrl = useBaseUrl('/images/introduction');

  return (
    <figure className={styles.stack}>
      <div>
        {['light', 'dark'].map(theme => (
          <img
            key={theme}
            className={styles[theme]}
            src={`${imageUrl}/layers-${theme}.webp`}
            alt="The layers of a Mount Rainier map, from top to bottom: trails, glaciers, the mountain with a satellite image, and earthquakes below the summit"
            // Skips the picture of the other theme, which is hidden.
            loading="lazy"
          />
        ))}
        <ol>
          {layers.map(({name, to, data}) => (
            <li key={name}>
              <Link to={`/docs/api-reference/${to}`}>
                <code>{name}</code>
              </Link>
              <br />
              {data}
            </li>
          ))}
        </ol>
      </div>
      <figcaption>
        The four layers of the Mount Rainier map, pulled apart. USGS, Mapterhorn, VersaTiles.
      </figcaption>
    </figure>
  );
}
