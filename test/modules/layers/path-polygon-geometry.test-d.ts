// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test} from 'vitest';
import {PathLayer, SolidPolygonLayer} from '@deck.gl/layers';

test('PathLayer getPath accepts plain number arrays', () => {
  new PathLayer<{path: number[][]}>({getPath: d => d.path});
  new PathLayer<{path: readonly number[][]}>({getPath: d => d.path});
  new PathLayer<{path: ReadonlyArray<readonly number[]>}>({getPath: d => d.path});
  new PathLayer<{path: [number, number][]}>({getPath: d => d.path});
  new PathLayer<{path: [number, number, number][]}>({getPath: d => d.path});
  new PathLayer<{path: Float64Array[]}>({getPath: d => d.path});
  new PathLayer<{path: number[]}>({getPath: d => d.path});
  new PathLayer<{path: Float32Array}>({getPath: d => d.path});
  // Inferred from data parsed as `number[][]`
  new PathLayer({
    data: [
      {
        path: [
          [0, 0],
          [1, 1]
        ]
      }
    ],
    getPath: d => d.path
  });
});

test('PathLayer getPath rejects non-numeric paths', () => {
  // @ts-expect-error A path must contain numbers.
  new PathLayer<{path: string[]}>({getPath: d => d.path});
  // @ts-expect-error A path must contain numbers.
  new PathLayer<{path: string[][]}>({getPath: d => d.path});
  // @ts-expect-error A path is an array, not a single number.
  new PathLayer<{path: number}>({getPath: d => d.path});
});

test('SolidPolygonLayer getPolygon accepts plain number arrays', () => {
  new SolidPolygonLayer<{polygon: number[][]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: readonly number[][]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: [number, number][]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: number[][][]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: readonly (readonly number[][])[]}>({
    getPolygon: d => d.polygon
  });
  new SolidPolygonLayer<{polygon: [number, number][][]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: number[]}>({getPolygon: d => d.polygon});
  new SolidPolygonLayer<{polygon: {positions: Float64Array; holeIndices: number[]}}>({
    getPolygon: d => d.polygon
  });
  // Inferred from data parsed as `number[][][]`
  new SolidPolygonLayer({
    data: [
      {
        polygon: [
          [
            [0, 0],
            [1, 0],
            [1, 1]
          ]
        ]
      }
    ],
    getPolygon: d => d.polygon
  });
});

test('SolidPolygonLayer getPolygon rejects non-numeric polygons', () => {
  // @ts-expect-error A polygon must contain numbers.
  new SolidPolygonLayer<{polygon: string[]}>({getPolygon: d => d.polygon});
  // @ts-expect-error A polygon must contain numbers.
  new SolidPolygonLayer<{polygon: string[][]}>({getPolygon: d => d.polygon});
  // @ts-expect-error A polygon must contain numbers.
  new SolidPolygonLayer<{polygon: string[][][]}>({getPolygon: d => d.polygon});
});
