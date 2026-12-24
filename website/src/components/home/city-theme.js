// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Lower Manhattan's shoreline. Shadows fall on this shape, because a base map cannot receive them. */
const GROUND = [
  [-74.0192, 40.7058],
  [-74.0145, 40.7004],
  [-74.0085, 40.7022],
  [-73.9985, 40.7078],
  [-73.9775, 40.7105],
  [-73.9715, 40.7275],
  [-73.971, 40.745],
  [-74.0085, 40.745],
  [-74.0125, 40.7265],
  [-74.0168, 40.7125]
];

/** Map, building and taxi colors for the site's two themes. */
export const CITY_THEMES = {
  light: {
    ground: GROUND,
    land: '#f3f5fa',
    water: '#d3dcea',
    park: '#dfe9e4',
    road: '#ffffff',
    building: [246, 248, 253],
    trails: [
      [255, 170, 60],
      [0, 150, 160]
    ],
    heads: [
      [255, 196, 77],
      [70, 222, 214]
    ],
    headStrokes: [
      [110, 62, 0],
      [0, 80, 84]
    ],
    material: {ambient: 0.55, diffuse: 0.55, shininess: 32, specularColor: [30, 30, 40]},
    ambient: 1,
    sun: 1.4,
    sunDirection: [1.6, 1, -1.8],
    shadow: [0.12, 0.17, 0.36, 0.28]
  },
  dark: {
    ground: GROUND,
    land: '#161b34',
    water: '#0c0f20',
    park: '#182139',
    road: '#212848',
    building: [66, 80, 140],
    trails: [
      [255, 179, 87],
      [70, 222, 214]
    ],
    heads: [
      [255, 236, 204],
      [210, 250, 247]
    ],
    headStrokes: [
      [206, 125, 40],
      [30, 150, 146]
    ],
    material: {ambient: 0.4, diffuse: 0.6, shininess: 32, specularColor: [40, 46, 80]},
    ambient: 0.8,
    sun: 1.2,
    sunDirection: [1.6, 1, -1.8],
    shadow: [0.02, 0.03, 0.08, 0.5]
  }
};

/** Makes a plain base map from OpenFreeMap tiles: land, water, parks, piers and roads. */
export function createCityStyle({land, water, park, road}) {
  const source = 'openmaptiles';
  return {
    version: 8,
    sources: {[source]: {type: 'vector', url: 'https://tiles.openfreemap.org/planet'}},
    layers: [
      {id: 'land', type: 'background', paint: {'background-color': land}},
      {
        id: 'park',
        type: 'fill',
        source,
        'source-layer': 'park',
        paint: {'fill-color': park}
      },
      {
        id: 'green',
        type: 'fill',
        source,
        'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]],
        paint: {'fill-color': park}
      },
      {
        id: 'water',
        type: 'fill',
        source,
        'source-layer': 'water',
        paint: {'fill-color': water}
      },
      {
        id: 'pier',
        type: 'fill',
        source,
        'source-layer': 'transportation',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {'fill-color': land}
      },
      {
        id: 'road',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: [
          'all',
          ['==', ['geometry-type'], 'LineString'],
          ['!', ['in', ['get', 'class'], ['literal', ['rail', 'transit', 'ferry', 'path', 'pier']]]],
          ['!=', ['get', 'brunnel'], 'tunnel']
        ],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': road,
          'line-width': [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk', 'primary'],
            7,
            ['secondary', 'tertiary'],
            5,
            3
          ]
        }
      }
    ]
  };
}
