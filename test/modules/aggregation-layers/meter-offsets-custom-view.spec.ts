// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {
  LayerManager,
  _CustomProjectionView as CustomProjectionView,
  type _CustomProjectionViewport as CustomProjectionViewport
} from '@deck.gl/core';
import {ContourLayer, GridLayer, HexagonLayer} from '@deck.gl/aggregation-layers';
import {createAggregationViewport} from '@deck.gl/aggregation-layers/common/utils/projection-utils';
import {device} from '@deck.gl/test-utils/vitest';

const ORIGIN = [120, 45, 0] as [number, number, number];

async function makeCustomViewport(): Promise<CustomProjectionViewport> {
  const view = new CustomProjectionView({
    crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m +no_defs'
  });
  await view.initialize();
  return view.makeViewport({
    width: 100,
    height: 100,
    viewState: {center: ORIGIN, zoom: 5}
  }) as CustomProjectionViewport;
}

test.each([ContourLayer, GridLayer, HexagonLayer])(
  '%o aggregates meter offsets in a CustomProjectionView',
  async LayerType => {
    const viewport = await makeCustomViewport();
    const layerManager = new LayerManager(device, {viewport});
    const errors: Error[] = [];
    layerManager.setProps({onError: error => errors.push(error)});
    layerManager.setLayers([
      new (LayerType as typeof GridLayer)({
        id: 'aggregation',
        data: [
          [0, 0],
          [1000, 500],
          [30000, 20000]
        ],
        getPosition: d => d,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: ORIGIN,
        gpuAggregation: false,
        cellSize: 5000
      })
    ]);
    layerManager.finalize();
    expect(errors).toEqual([]);
  }
);

test('The aggregation viewport has the meter offsets matrix of its source', async () => {
  const viewport = await makeCustomViewport();
  const center = viewport.projectFlat([0, 0]);
  const aggregationViewport = createAggregationViewport(
    viewport,
    center
  ) as unknown as CustomProjectionViewport;
  const jacobian = viewport.getMeterOffsetsJacobian(ORIGIN);
  expect(jacobian).toBeTruthy();
  expect(aggregationViewport.getMeterOffsetsJacobian(ORIGIN)).toEqual(jacobian);
});
