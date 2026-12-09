// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {PointCloudLayer} from '@deck.gl/layers';
import type {MeshAttributes} from '@loaders.gl/core/schema';
import {test} from 'vitest';

const attributes: MeshAttributes = {
  POSITION: {size: 3, value: new Float32Array([1, 2, 3])},
  COLOR_0: {size: 3, value: new Uint8Array([255, 0, 0])}
};
const data = {header: {vertexCount: 1}, attributes};

test('PointCloudLayer accepts loaders.gl point cloud data directly', () => {
  new PointCloudLayer({data});
});

test('PointCloudLayer accepts a promise of loaders.gl point cloud data', () => {
  new PointCloudLayer({data: Promise.resolve(data)});
});
