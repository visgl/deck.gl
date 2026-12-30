// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ClipSpace} from '@luma.gl/engine';
import {GLSLShaderAssembler} from '@luma.gl/shaders';

import {createRenderTarget} from './utils';
import {MERCATOR_UNITS_PER_METER, mercatorCommonToRadians} from '../utils/projection-utils';

import type {Device, Framebuffer} from '@luma.gl/core';
import type {ShaderModule} from '@luma.gl/shaders';
import type {ExternalTerrain} from './external-terrain';
import type {Bounds} from '../utils/projection-utils';

/** Uniforms of the pass that converts meters to common space units */
type HeightUnitsProps = {
  /** Web Mercator y in radians at the first and the last row of the height map */
  mercatorRange: [number, number];
  /** Common space units per meter at the equator */
  unitsPerMeter: number;
};

/** Uniforms of the conversion from meters to common space units */
const heightUnits = {
  name: 'heightUnits',
  fs: /* glsl */ `
layout(std140) uniform heightUnitsUniforms {
  vec2 mercatorRange;
  float unitsPerMeter;
} heightUnits;
`,
  uniformTypes: {mercatorRange: 'vec2<f32>', unitsPerMeter: 'f32'}
} as const satisfies ShaderModule<HeightUnitsProps>;

/** Scales meters by 1 / cos(latitude), which is cosh(y), as Web Mercator common space does */
const fs = /* glsl */ `\
#version 300 es
precision highp float;
uniform highp sampler2D elevationMap;
in vec2 uv;
out vec4 fragColor;

void main() {
  vec4 elevation = texelFetch(elevationMap, ivec2(gl_FragCoord.xy), 0);
  float mercatorY = mix(heightUnits.mercatorRange.x, heightUnits.mercatorRange.y, uv.y);
  fragColor = vec4(elevation.r * heightUnits.unitsPerMeter * cosh(mercatorY), 0.0, 0.0, elevation.a);
}
`;

/**
 * Draws the elevation of external terrain into the height map that offset layers read.
 * The terrain draws meters into a texture of its own, which keeps it independent of how the height
 * map encodes elevation, and a second pass converts them to common space units.
 */
export class ExternalHeightMap {
  /** Holds the elevation in meters, as the external terrain draws it */
  private elevationMap: Framebuffer;
  /** Converts the elevation map into the height map */
  private converter: ClipSpace;

  /** Creates the elevation map and the converter on the device that owns the height map. */
  constructor(device: Device) {
    this.elevationMap = createRenderTarget(device, {
      id: 'external-elevation-map',
      float: true,
      interpolate: false
    });
    this.converter = new ClipSpace(device, {
      id: 'external-height-map',
      geometryType: 'triangle',
      fs,
      modules: [heightUnits],
      // Without the default modules of layers, such as the terrain module
      shaderAssembler: new GLSLShaderAssembler(),
      parameters: {blend: false, cullMode: 'none', depthWriteEnabled: false, depthCompare: 'always'}
    });
  }

  /** Draws the elevation of `externalTerrain` over `bounds` into `heightMap`, and converts it. */
  render(externalTerrain: ExternalTerrain, heightMap: Framebuffer, bounds: Bounds): void {
    const {elevationMap, converter} = this;
    const {device, width, height} = heightMap;
    elevationMap.resize({width, height});
    device.beginRenderPass({framebuffer: elevationMap, clearColor: [0, 0, 0, 0]}).end();
    externalTerrain.renderHeightMap({framebuffer: elevationMap, bounds});

    converter.setBindings({elevationMap: elevationMap.colorAttachments[0].texture});
    converter.shaderInputs.setProps({
      heightUnits: {
        mercatorRange: [mercatorCommonToRadians(bounds[1]), mercatorCommonToRadians(bounds[3])],
        unitsPerMeter: MERCATOR_UNITS_PER_METER
      }
    });
    const renderPass = device.beginRenderPass({framebuffer: heightMap, clearColor: [0, 0, 0, 0]});
    converter.draw(renderPass);
    renderPass.end();
  }

  /** Releases the GPU resources. */
  delete(): void {
    this.converter.destroy();
    // The render target owns its texture (see createRenderTarget)
    this.elevationMap.destroy();
  }
}
