// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe} from 'vitest';
import {Field, FixedSizeList, Float64, vectorFromArray} from 'apache-arrow';
import {runRenderTestSuite} from '../render-test-suite';
import type {TestCase} from '../deck-test-utils';

import {ColumnLayer, GridCellLayer} from '@deck.gl/layers';
import {hexagons, worldGrid} from 'deck.gl-test/data';
import type {SnapshotTestCase} from '@deck.gl/test-utils';

const cullBackParameters = {
  cullMode: 'back' as const
};

const polygonCCW = [
  [1, 0, 0],
  [0.3, 1, 0],
  [-0.6, 1, 0],
  [-1, -0.3, 0],
  [0, -1, 0]
];

function genColumnLayerTestCase(settings, props = {}, visState = {}): SnapshotTestCase {
  return {
    name: settings.name,
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 30,
      bearing: 0,
      orthographic: true,
      ...visState
    },
    layers: [
      new ColumnLayer({
        id: settings.name,
        data: hexagons,
        radius: 250,
        angle: Math.PI / 2,
        coverage: 1,
        getPosition: h => h.centroid,
        getFillColor: h => [48, 128, h.value * 255, 255],
        parameters: cullBackParameters,
        ...props
      })
    ],
    goldenImage: `./test/render/golden-images/${settings.goldenImage || settings.name}.png`
  };
}

const testCases = [
  // Golden: flat, domed and conical columns from left to right, all with the same elevation.
  {
    name: 'column-caps',
    viewState: {longitude: 0, latitude: 0.018, zoom: 12.5, pitch: 60, orthographic: true},
    layers: (['flat', 'dome', 'cone'] as const).map(
      (cap, index) =>
        new ColumnLayer({
          id: `column-${cap}`,
          data: [{position: [(index - 1) * 0.025, 0]}],
          getElevation: 3000,
          radius: 1000,
          getFillColor: [38, 138, 205],
          cap,
          parameters: cullBackParameters
        })
    ),
    goldenImage: './test/render/golden-images/column-caps.png'
  },
  {
    name: 'gridcell-lnglat',
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new GridCellLayer({
        id: 'gridcell-lnglat',
        data: worldGrid.data,
        cellSize: worldGrid.cellSize,
        extruded: true,
        getFillColor: g => [245, 166, g.value * 255, 255],
        getElevation: h => h.value * 5000
      })
    ],
    goldenImage: './test/render/golden-images/gridcell-lnglat.png'
  },
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-extruded-wireframe'
    },
    {
      wireframe: true,
      extruded: true,
      getElevation: h => h.value * 5000
    }
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-extruded-wireframe-ccw',
      goldenImage: 'column-lnglat-extruded-wireframe-vertices'
    },
    {
      extruded: true,
      wireframe: true,
      diskResolution: polygonCCW.length,
      vertices: polygonCCW,
      getElevation: h => h.value * 5000
    }
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-extruded-wireframe-cw',
      goldenImage: 'column-lnglat-extruded-wireframe-vertices'
    },
    {
      extruded: true,
      wireframe: true,
      diskResolution: polygonCCW.length,
      vertices: polygonCCW.reverse(),
      getElevation: h => h.value * 5000
    }
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-flat-stroke'
    },
    {
      extruded: false,
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 4,
      getLineColor: [255, 255, 255]
    },
    {pitch: 0}
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-flat-stroke-ccw',
      goldenImage: 'column-lnglat-flat-stroke-vertices'
    },
    {
      extruded: false,
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 4,
      getLineColor: [255, 255, 255],
      diskResolution: polygonCCW.length,
      vertices: polygonCCW
    },
    {pitch: 0}
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-flat-stroke-cw',
      goldenImage: 'column-lnglat-flat-stroke-vertices'
    },
    {
      extruded: false,
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 4,
      getLineColor: [255, 255, 255],
      diskResolution: polygonCCW.length,
      vertices: polygonCCW.reverse()
    },
    {pitch: 0}
  ),
  genColumnLayerTestCase(
    {
      name: 'column-lnglat-extruded-wireframe-flatshading',
      goldenImage: 'column-lnglat-extruded-wireframe-flatshading'
    },
    {
      extruded: true,
      wireframe: true,
      flatShading: true,
      diskResolution: polygonCCW.length,
      vertices: polygonCCW,
      getElevation: h => h.value * 5000
    }
  )
];

// Golden: Arrow positions reproduce the existing extruded wireframe and flat-outline columns.
for (const name of ['column-lnglat-extruded-wireframe', 'column-lnglat-flat-stroke']) {
  const original = testCases.find(testCase => testCase.name === name)!;
  const midpoint = Math.floor(hexagons.length / 2);
  const column = rows =>
    vectorFromArray(
      rows.map(row => row.centroid),
      new FixedSizeList(2, new Field('value', new Float64(), false))
    );
  testCases.push({
    ...original,
    name: name + '-arrow',
    layers: [
      original.layers[0].clone({
        getPosition: column(hexagons.slice(0, midpoint)).concat(column(hexagons.slice(midpoint)))
      })
    ]
  });
}

describe.each(['webgl', 'webgpu'] as const)('%s', deviceType => {
  runRenderTestSuite(testCases as TestCase[], deviceType);
});
