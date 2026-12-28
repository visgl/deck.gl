// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import styles from './get-started.module.css';

/** One earthquake from the USGS file: M 5.9, 76 km SSW of Ende, Indonesia. */
const EARTHQUAKE = `{
  properties: {mag: 5.9},
  geometry: {coordinates: [
    121.3981, -9.4871, 104.467
  ]}
}`;

/** The accessor that sets the radius, with its result for this earthquake. */
const ACCESSOR = `quake => 2 ** (
  quake.properties.mag - 2
)

// 2 ** 3.9 is 14.9 pixels`;

/** Magnitudes with the radius that the accessor returns for each, and where to draw them. */
const CIRCLES = [
  {magnitude: 5, radius: 8, x: 62},
  {magnitude: 6, radius: 16, x: 138},
  {magnitude: 7, radius: 32, x: 230}
];

/** Shows how one earthquake in the data becomes a circle on the map. */
export default function EarthquakeDiagram() {
  return (
    <ol className={styles.diagram}>
      <li>
        <p>The file describes each earthquake.</p>
        <pre>{EARTHQUAKE}</pre>
      </li>
      <li>
        <p>
          <code>getPointRadius</code> returns a size.
        </p>
        <pre>{ACCESSOR}</pre>
      </li>
      <li>
        <p>
          <code>GeoJsonLayer</code> draws the circles.
        </p>
        <svg
          viewBox="0 0 300 200"
          role="img"
          aria-label="Three circles for magnitudes 5, 6 and 7. Each circle is twice as wide as the one before it."
        >
          {CIRCLES.map(({magnitude, radius, x}) => (
            <g key={magnitude}>
              <circle cx={x} cy="88" r={radius} />
              <text x={x} y="152">{`M ${magnitude}`}</text>
            </g>
          ))}
        </svg>
      </li>
    </ol>
  );
}
