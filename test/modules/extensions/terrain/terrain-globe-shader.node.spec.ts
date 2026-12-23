// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {terrainPlugin} from '../../../../modules/extensions/src/terrain/shader-module';

test.each([
  ['GLSL', 'glsl:vs:DECKGL_FILTER_GL_POSITION', 'anchorCommon'],
  ['WGSL', 'wgsl:vs:DECKGL_FILTER_GL_POSITION', 'anchor']
])('TerrainExtension uses absolute globe positions in %s', (_, hook, anchor) => {
  const shader = terrainPlugin.injections![hook];
  expect(shader).toContain('globePosition = project_globe_absolute_(commonPos)');
  expect(shader).toContain(`globeAnchor = project_globe_absolute_(${anchor})`);
  expect(shader).toContain('terrain_globe_to_mercator(globePosition)');
  expect(shader).toContain('terrain_globe_to_mercator(globeAnchor)');
  expect(shader).toContain('length(globePosition) - GLOBE_RADIUS');
  expect(shader).toContain('terrain_globe_latitude_scale(globeAnchor)');
  expect(shader).toContain('normalize(globePosition)');
});
