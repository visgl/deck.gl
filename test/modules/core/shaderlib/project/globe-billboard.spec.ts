// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {GlobeViewport, project} from '@deck.gl/core';
import {device} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import type {NumberArray4} from '@math.gl/core/matrix';
import {runOnGPU, runWGSL, testUniforms, wgslVec3} from './project-glsl-test-utils';

// The globe has a radius of about 81 pixels at zoom 0, so these anchors are 7 to 58 pixels from its
// middle, and the 64 pixel footprint of a billboard reaches past the middle
const ANCHOR_LONGITUDES = [5, 10, 20, 30, 45];

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`project_globe_billboard_clipspace clears the middle of a small globe: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const viewport = new GlobeViewport({
      width: 400,
      height: 400,
      longitude: 0,
      latitude: 0,
      zoom: 0
    });
    // The point of the globe that is nearest to the camera
    const middle = viewport.projectPosition([0, 0, 0]);

    for (const longitude of ANCHOR_LONGITUDES) {
      const anchor = viewport.projectPosition([longitude, 0, 0]);
      let result: Float32Array;
      if (backend === 'webgl') {
        result = await runOnGPU({
          vs: `#version 300 es
            out vec4 outValue;
            void main() {
              vec4 anchor = project_common_position_to_clipspace(test.uCommonPos);
              vec4 billboard = project_globe_billboard_clipspace(anchor, test.uCommonPos.xyz);
              // As near to the camera as the middle, in the direction of the anchor
              vec3 eye = project.cameraPosition;
              vec3 direction = normalize(test.uCommonPos.xyz - eye);
              vec4 expected = project_common_position_to_clipspace(
                vec4(eye + direction * distance(eye, test.uWorldPos), 1.0)
              );
              outValue = vec4(anchor.z / anchor.w, billboard.z / billboard.w, expected.z / expected.w, 0.0);
            }`,
          varying: 'outValue',
          modules: [project, testUniforms],
          vertexCount: 1,
          shaderInputProps: {
            project: {viewport},
            test: {
              uCommonPos: [...anchor, 1] as NumberArray4,
              uWorldPos: middle as [number, number, number]
            }
          }
        });
      } else {
        result = await runWGSL(
          targetDevice,
          [project],
          {project: {viewport}},
          `let position = ${wgslVec3(anchor)};
          let anchor = project_common_position_to_clipspace(vec4<f32>(position, 1.0));
          let billboard = project_globe_billboard_clipspace(anchor, position);
          let eye = project.cameraPosition;
          let direction = normalize(position - eye);
          let expected = project_common_position_to_clipspace(
            vec4<f32>(eye + direction * distance(eye, ${wgslVec3(middle)}), 1.0)
          );
          output[0] = vec4<f32>(anchor.z / anchor.w, billboard.z / billboard.w, expected.z / expected.w, 0.0);`,
          1
        );
      }
      const [anchorDepth, billboardDepth, expectedDepth] = result;
      expect(expectedDepth, `longitude ${longitude}`).toBeLessThan(anchorDepth);
      // 1 is the complete move from the anchor to the depth of the middle
      expect(
        (anchorDepth - billboardDepth) / (anchorDepth - expectedDepth),
        `longitude ${longitude}`
      ).toBeCloseTo(1, 2);
    }
  });
}
