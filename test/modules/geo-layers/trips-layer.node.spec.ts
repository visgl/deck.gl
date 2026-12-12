// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Viewport} from '@deck.gl/core';
import {TripsLayer} from '@deck.gl/geo-layers';
import {tripsUniforms} from '@deck.gl/geo-layers/trips-layer/trips-layer-uniforms';
import {tripsShaderPluginWGSL} from '@deck.gl/geo-layers/trips-layer/trips-layer.wgsl';
import {resolveShaderPlugins} from '@luma.gl/shaders';

test('TripsLayer packs the GLSL fadeTrail bool as i32 on both backends', () => {
  expect(tripsUniforms.vs).toContain('bool fadeTrail;');
  expect(tripsUniforms.uniformTypes.fadeTrail).toBe('i32');
  expect(tripsUniforms.source).toContain('fadeTrail: i32');
});

test('TripsLayer GLSL uses zero progress for zero-length segments', () => {
  const layer = new TripsLayer();
  layer.context = {
    device: {type: 'webgl'},
    viewport: new Viewport(),
    defaultShaderModules: []
  } as typeof layer.context;

  const {injections} = resolveShaderPlugins(layer.getShaders().plugins, 'glsl');
  const source = injections['vs:#main-end']?.find(
    injection => injection.pluginName === 'trips'
  )?.injection;
  expect(source).toContain('vPathLength > 0.0 ? vPathPosition.y / vPathLength : 0.0');
  expect(source).toContain('vDashSegment.y > 0.0 ? vDashSegment.x / vDashSegment.y : 0.0');
});

test('TripsLayer WGSL uses zero progress for zero-length segments', () => {
  const {injections} = resolveShaderPlugins([tripsShaderPluginWGSL], 'wgsl');
  const source = injections['vs:DECKGL_FILTER_PATH_COLOR_VERTEX']?.[0]?.injection;
  expect(source).toContain(`var tripsPathProgress = 0.0;
  if (pathLength > 0.0) {
    tripsPathProgress = pathPosition.y / pathLength;
  }
  vTime = mix(instanceTimestamps.x, instanceTimestamps.y, tripsPathProgress);`);
});
