// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {convertGeojsonToBinaryFeatureCollection} from '@loaders.gl/core/geoarrow';
import {
  binaryToFeatureForAccesor,
  calculatePickingIndexes
} from '@deck.gl/layers/geojson-layer/geojson-binary';
import {createLayerPropsFromBinary} from '@deck.gl/layers/geojson-layer/geojson-layer-props';
import {geoJSONData, pickingIndexesSample} from './data/fixtures';

const geoJSONBinaryData = convertGeojsonToBinaryFeatureCollection(geoJSONData);

test('calculatePickingIndexes', () => {
  const customPickingIndexes = calculatePickingIndexes(geoJSONBinaryData);
  expect(
    Object.keys(customPickingIndexes),
    'creates a picking index object for the three types of geometry'
  ).toEqual(['points', 'lines', 'polygons']);
  expect(
    customPickingIndexes.polygons,
    'creates a right picking indexes array for binary geojson'
  ).toEqual(pickingIndexesSample);
});

test('binaryToFeatureForAccesor returns the feature id', () => {
  const binary = convertGeojsonToBinaryFeatureCollection([
    {
      type: 'Feature',
      id: 1,
      properties: {name: 'point', size: 2},
      geometry: {type: 'Point', coordinates: [0, 0]}
    },
    {
      type: 'Feature',
      id: 'line-2',
      properties: {name: 'line', size: 3},
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1]
        ]
      }
    },
    {
      type: 'Feature',
      id: 3,
      properties: {name: 'polygon', size: 4},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0]
          ]
        ]
      }
    }
  ]);

  expect(binaryToFeatureForAccesor(binary.points, 0)).toEqual({
    id: 1,
    properties: {name: 'point', size: 2}
  });
  expect(binaryToFeatureForAccesor(binary.lines, 0)).toEqual({
    id: 'line-2',
    properties: {name: 'line', size: 3}
  });
  expect(binaryToFeatureForAccesor(binary.polygons, 0)).toEqual({
    id: 3,
    properties: {name: 'polygon', size: 4}
  });
});

test('binaryToFeatureForAccesor keeps the feature id 0', () => {
  const binary = convertGeojsonToBinaryFeatureCollection([
    {type: 'Feature', id: 0, properties: {}, geometry: {type: 'Point', coordinates: [0, 0]}}
  ]);
  expect(binaryToFeatureForAccesor(binary.points, 0)).toEqual({id: 0, properties: {}});
});

test('binaryToFeatureForAccesor without feature ids', () => {
  const binary = convertGeojsonToBinaryFeatureCollection([
    {type: 'Feature', properties: {name: 'point'}, geometry: {type: 'Point', coordinates: [0, 0]}}
  ]);
  expect(binaryToFeatureForAccesor(binary.points, 0)).toEqual({properties: {name: 'point'}});
});

test('createLayerPropsFromBinary keeps the feature ids for accessors', () => {
  const binary = convertGeojsonToBinaryFeatureCollection([
    {type: 'Feature', id: 1, properties: {}, geometry: {type: 'Point', coordinates: [0, 0]}},
    {
      type: 'Feature',
      id: 'line-2',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1]
        ]
      }
    },
    {
      type: 'Feature',
      id: 3,
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0]
          ]
        ]
      }
    }
  ]);
  const layerProps = createLayerPropsFromBinary(binary as any);
  const getId = (key: string) => binaryToFeatureForAccesor(layerProps[key].data, 0)?.id;

  expect(getId('points')).toBe(1);
  expect(getId('lines')).toBe('line-2');
  expect(getId('polygons')).toBe(3);
  expect(getId('polygonsOutline')).toBe(3);
});
