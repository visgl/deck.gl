// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {GlobeViewport, project} from '@deck.gl/core';
import {device} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import type {Device} from '@luma.gl/core';
import type {NumberArray3, NumberArray4} from '@math.gl/core/matrix';
import {runOnGPU, runWGSL, testUniforms, wgslVec3} from './project-glsl-test-utils';

// The globe has a radius of about 81 pixels at zoom 0, so these anchors are 7 to 58 pixels from its
// middle, and the 64 pixel footprint of a billboard reaches past the middle
const ANCHOR_LONGITUDES = [5, 10, 20, 30, 45];

const VIEW_STATE = {width: 400, height: 400, longitude: 0, latitude: 0};

/** Anchors at different heights over one place. The highest ones are just behind the near plane. */
const ANCHOR_HEIGHTS = [
  {view: {zoom: 6}, lngLat: [0.3, 0], altitudes: [0, 300000, 450000, 480000, 484000, 485000]},
  {view: {zoom: 6}, lngLat: [0.6, 0], altitudes: [0, 300000, 450000, 480000, 484000, 485000]},
  {
    view: {zoom: 6, pitch: 60},
    lngLat: [0, -3.3],
    altitudes: [0, 100000, 200000, 250000, 252500, 255000, 260000]
  }
];

/** Depth of an anchor, of its billboard, and of the anchor direction at the distance of `nearest`. */
async function getDepths(
  targetDevice: Device,
  viewport: GlobeViewport,
  anchor: number[],
  nearest: number[]
): Promise<number[]> {
  let result: Float32Array;
  if (targetDevice.type === 'webgl') {
    result = await runOnGPU({
      vs: `#version 300 es
        out vec4 outValue;
        void main() {
          vec4 anchor = project_common_position_to_clipspace(test.uCommonPos);
          vec4 billboard = project_globe_billboard_clipspace(anchor, test.uCommonPos.xyz);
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
          uWorldPos: nearest as NumberArray3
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
        vec4<f32>(eye + direction * distance(eye, ${wgslVec3(nearest)}), 1.0)
      );
      output[0] = vec4<f32>(anchor.z / anchor.w, billboard.z / billboard.w, expected.z / expected.w, 0.0);`,
      1
    );
  }
  return Array.from(result.slice(0, 3));
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`project_globe_billboard_clipspace clears the middle of a small globe: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const viewport = new GlobeViewport({...VIEW_STATE, zoom: 0});
    // The point of the globe that is nearest to the camera
    const middle = viewport.projectPosition([0, 0, 0]);
    for (const longitude of ANCHOR_LONGITUDES) {
      const [anchorDepth, billboardDepth, expectedDepth] = await getDepths(
        targetDevice,
        viewport,
        viewport.projectPosition([longitude, 0, 0]),
        middle
      );
      expect(expectedDepth, `longitude ${longitude}`).toBeLessThan(anchorDepth);
      // 1 is the complete move from the anchor to the depth of the middle
      expect(
        (anchorDepth - billboardDepth) / (anchorDepth - expectedDepth),
        `longitude ${longitude}`
      ).toBeCloseTo(1, 2);
    }
  });

  test(`project_globe_billboard_clipspace keeps the order of heights: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const nearDepth = backend === 'webgpu' ? 0 : -1;
    for (const {view, lngLat, altitudes} of ANCHOR_HEIGHTS) {
      const viewport = new GlobeViewport({...VIEW_STATE, ...view});
      let previousDepth = Infinity;
      for (const altitude of altitudes) {
        const label = `${JSON.stringify(view)}, ${lngLat}, ${altitude} m`;
        const [anchorDepth, billboardDepth] = await getDepths(
          targetDevice,
          viewport,
          viewport.projectPosition([...lngLat, altitude]),
          viewport.projectPosition([0, 0, 0])
        );
        expect(anchorDepth, label).toBeGreaterThan(nearDepth);
        expect(billboardDepth, label).toBeGreaterThan(nearDepth);
        expect(billboardDepth, label).toBeLessThanOrEqual(anchorDepth);
        expect(billboardDepth, label).toBeLessThan(previousDepth);
        previousDepth = billboardDepth;
      }
    }
  });

  test(`project_globe_billboard_clipspace clears the globe below the anchor in a pitched view: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    // The camera is close, so the shift is a large part of the distance to the near plane
    const viewport = new GlobeViewport({...VIEW_STATE, zoom: 6, pitch: 60, altitude: 0.8});
    const middle = viewport.projectPosition([0, 0, 0]);
    const [, billboardDepth] = await getDepths(targetDevice, viewport, middle, middle);
    const [x, y] = viewport.project([0, 0, 0]);
    for (const offset of [20, 40, 50]) {
      const surface = viewport.projectPosition(viewport.unproject([x, y + offset]));
      const [surfaceDepth] = await getDepths(targetDevice, viewport, surface, middle);
      expect(billboardDepth, `${offset} pixels below the anchor`).toBeLessThan(surfaceDepth);
    }
  });
}
