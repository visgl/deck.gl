// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {test} from 'vitest';

test('SimpleMeshLayer accepts a plain object of typed arrays as its mesh', () => {
  new SimpleMeshLayer({
    data: [],
    mesh: {
      positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      texCoords: new Float32Array([0, 0, 1, 0, 0, 1])
    }
  });
});
