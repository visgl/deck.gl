// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import type {SimpleMeshLayerProps} from '@deck.gl/mesh-layers';
import type {DefaultProps} from '@deck.gl/core';
import {SphereGeometry} from '@luma.gl/engine';
import type {ShaderPlugin} from '@luma.gl/shaders';

/** Radius of the globe that the glow surrounds, in meters. */
const EARTH_RADIUS_METERS = 6.3e6;
/** Height where the glow ends, in Earth radii. */
const GLOW_HEIGHT = 0.25;

/**
 * Colors each pixel by the point where its line of sight passes closest to the center of the
 * Earth. The glow is brightest at the horizon, and fades out into space and over the globe.
 * The first directional light is the sun: the glow is dim on the night side.
 */
const glowPlugin: ShaderPlugin = {
  name: 'globeGlow',
  // Position on the sphere and camera position, in Earth radii from the center of the Earth
  interStageVariables: {
    glowPosition: {type: 'vec3<f32>'},
    glowCamera: {type: 'vec3<f32>'}
  },
  injections: {
    'glsl:vs:DECKGL_FILTER_GL_POSITION': `\
  float earthRadius = project_size(${EARTH_RADIUS_METERS.toFixed(1)});
  glowPosition = geometry.position.xyz / earthRadius;
  glowCamera = project.cameraPosition / earthRadius;
`,
    'wgsl:vs:DECKGL_FILTER_GL_POSITION': `\
  let earthRadius = project_size_float(${EARTH_RADIUS_METERS.toFixed(1)});
  glowPosition = geometry.position.xyz / earthRadius;
  glowCamera = project.cameraPosition / earthRadius;
`,
    'glsl:fs:DECKGL_FILTER_COLOR': `\
  vec3 ray = normalize(glowPosition - glowCamera);
  vec3 closestPoint = glowCamera + ray * max(0.0, -dot(glowCamera, ray));
  float radius = length(closestPoint);
  float glow = radius > 1.0
    ? pow(max(0.0, 1.0 - (radius - 1.0) / ${GLOW_HEIGHT}), 4.0)
    : pow(1.0 - sqrt(1.0 - radius * radius), 4.0);
  if (lighting.directionalLightCount > 0) {
    vec3 sunDirection = -lighting_getDirectionalLight(0).direction;
    glow *= mix(0.15, 1.0, smoothstep(-0.6, 0.6, dot(closestPoint, sunDirection)));
  }
  // Clear the air near the ground, where it would cover the whole view
  color.a *= glow * smoothstep(0.0, 0.3, length(glowCamera) - 1.0);
`,
    'wgsl:fs:DECKGL_FILTER_COLOR': `\
  let ray = normalize(glowPosition - glowCamera);
  let closestPoint = glowCamera + ray * max(0.0, -dot(glowCamera, ray));
  let radius = length(closestPoint);
  var glow = pow(max(0.0, 1.0 - (radius - 1.0) / ${GLOW_HEIGHT}), 4.0);
  if (radius < 1.0) {
    glow = pow(1.0 - sqrt(1.0 - radius * radius), 4.0);
  }
  if (lighting.directionalLightCount > 0) {
    let sunDirection = -lighting_getDirectionalLight(0).direction;
    glow *= mix(0.15, 1.0, smoothstep(-0.6, 0.6, dot(closestPoint, sunDirection)));
  }
  (*color).a *= glow * smoothstep(0.0, 0.3, length(glowCamera) - 1.0);
`
  }
};

/**
 * Soft glow around the globe in a `GlobeView`. Draw it after the surface of the globe and before
 * other data. Set `getColor` to change its color.
 */
export default class GlobeGlowLayer extends SimpleMeshLayer {
  /** Name of the layer in deck.gl's logs. */
  static layerName = 'GlobeGlowLayer';
  /** The sphere to draw the glow on, its color and its blending. */
  static defaultProps: DefaultProps<SimpleMeshLayerProps> = {
    data: [0],
    // Slightly larger than the glow, so that the edges of the mesh never show
    mesh: new SphereGeometry({
      radius: EARTH_RADIUS_METERS * (1.02 + GLOW_HEIGHT),
      nlat: 36,
      nlong: 72
    }),
    coordinateSystem: 'cartesian',
    getPosition: {type: 'accessor', value: [0, 0, 0]},
    getColor: {type: 'accessor', value: [110, 165, 255]},
    material: false,
    // Draw the far half of the sphere, so that the glow also works when the camera is inside it
    parameters: {cullMode: 'front', depthCompare: 'always', depthWriteEnabled: false}
  };

  /** Adds the glow to the mesh shaders. */
  getShaders() {
    const shaders = super.getShaders();
    return {...shaders, plugins: [...(shaders.plugins || []), glowPlugin]};
  }
}
