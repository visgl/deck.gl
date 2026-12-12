// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import PickLayersPass from '@deck.gl/core/passes/pick-layers-pass';

test('PickLayersPass#getLayerParameters draws the depth pick without polygon offset', () => {
  const pickLayersPass = new PickLayersPass(new NullDevice({}));
  const layer = {props: {parameters: {depthBias: 10}, pickable: true, operation: 'draw'}};
  // The depth pick stores gl_FragCoord.z, which includes the polygon offset of the layer
  (pickLayersPass as any).pickZ = true;
  const parameters = (pickLayersPass as any).getLayerParameters(layer, 3, null);
  expect(parameters.depthBias, 'no depth bias').toBe(0);
  expect(parameters.depthBiasSlopeScale, 'no slope-scaled depth bias').toBe(0);
});
