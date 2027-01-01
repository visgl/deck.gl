// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import scenegraphGLSL from '../../../modules/mesh-layers/src/scenegraph-layer/scenegraph-layer-vertex.glsl';
import scenegraphWGSL from '../../../modules/mesh-layers/src/scenegraph-layer/scenegraph-layer.wgsl';

test('ScenegraphLayer IBL uses the absolute globe anchor in GLSL', () => {
  expect(scenegraphGLSL).toContain(
    'project_get_orientation_matrix(project_globe_absolute_(anchor))'
  );
});

test('ScenegraphLayer IBL uses the absolute globe anchor in WGSL', () => {
  expect(scenegraphWGSL).toContain(
    'project_get_orientation_matrix(project_globe_absolute_(inputs.pbrAnchor))'
  );
});
