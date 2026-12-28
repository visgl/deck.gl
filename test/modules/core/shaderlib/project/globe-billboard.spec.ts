// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {GlobeViewport, project} from '@deck.gl/core';
import {device} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import type {Device} from '@luma.gl/core';
import type {NumberArray4} from '@math.gl/core/matrix';
import {runOnGPU, runWGSL, testUniforms, wgslVec3} from './project-glsl-test-utils';

/** Pixels of the anchors in a view of 400 x 400 pixels. An anchor beside the globe is ignored. */
const ANCHOR_PIXELS = [
  [205, 200],
  [225, 215],
  [150, 190],
  [262, 230],
  [200, 330],
  [340, 60],
  [60, 380]
];
const VIEWS = [
  {zoom: 0, pitch: 0},
  {zoom: 0, pitch: 60},
  {zoom: 1, pitch: 60},
  {zoom: 2, pitch: 30},
  {zoom: 6, pitch: 30}
];
/** The documented radius of a billboard, in pixels at the depth of the middle of the view. */
const FOOTPRINT = 64;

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

/** The point of the globe at a pixel, or null beside the globe. */
function getSurface(viewport: GlobeViewport, [x, y]: number[]): number[] | null {
  const position = viewport.projectPosition(viewport.unproject([x, y]));
  const [projectedX, projectedY] = viewport.project(viewport.unproject([x, y]));
  // `unproject` gives the nearest point of the globe for a pixel beside it
  return Math.hypot(projectedX - x, projectedY - y) < 0.01 ? position : null;
}

const getViewDepth = ({viewProjectionMatrix: m}: GlobeViewport, [x, y, z]: number[]) =>
  m[3] * x + m[7] * y + m[11] * z + m[15];

/** The point of the globe with the smallest depth in the footprint of a billboard. */
function getNearestSurface(viewport: GlobeViewport, [x, y]: number[], anchor: number[]): number[] {
  // The size of a billboard decreases with its depth
  const footprint = (FOOTPRINT * viewport.focalDistance) / getViewDepth(viewport, anchor);
  let nearest = anchor;
  for (let radius = footprint / 32; radius <= footprint; radius += footprint / 32) {
    for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 32) {
      const pixel = [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
      const surface = getSurface(viewport, pixel);
      if (surface && getViewDepth(viewport, surface) < getViewDepth(viewport, nearest)) {
        nearest = surface;
      }
    }
  }
  return nearest;
}

/** Depth of an anchor and of its billboard. */
async function getDepths(
  targetDevice: Device,
  viewport: GlobeViewport,
  anchor: number[]
): Promise<number[]> {
  let result: Float32Array;
  if (targetDevice.type === 'webgl') {
    result = await runOnGPU({
      vs: `#version 300 es
        out vec4 outValue;
        void main() {
          vec4 anchor = project_common_position_to_clipspace(test.uCommonPos);
          vec4 billboard = project_globe_billboard_clipspace(anchor, test.uCommonPos.xyz);
          outValue = vec4(anchor.z / anchor.w, billboard.z / billboard.w, 0.0, 0.0);
        }`,
      varying: 'outValue',
      modules: [project, testUniforms],
      vertexCount: 1,
      shaderInputProps: {
        project: {viewport},
        test: {uCommonPos: [...anchor, 1] as NumberArray4}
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
      output[0] = vec4<f32>(anchor.z / anchor.w, billboard.z / billboard.w, 0.0, 0.0);`,
      1
    );
  }
  return Array.from(result.slice(0, 2));
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`project_globe_billboard_clipspace clears the globe below the billboard: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    for (const view of VIEWS) {
      const viewport = new GlobeViewport({...VIEW_STATE, ...view});
      for (const pixel of ANCHOR_PIXELS) {
        const anchor = getSurface(viewport, pixel);
        if (!anchor) continue;
        const nearest = getNearestSurface(viewport, pixel, anchor);
        const label = `${JSON.stringify(view)}, pixel ${pixel}`;
        const [anchorDepth, billboardDepth] = await getDepths(targetDevice, viewport, anchor);
        const [nearestDepth] = await getDepths(targetDevice, viewport, nearest);
        expect(nearestDepth, label).toBeLessThan(anchorDepth);
        // 1 is the complete move from the anchor to the nearest point of the globe
        const move = (anchorDepth - billboardDepth) / (anchorDepth - nearestDepth);
        expect(move, label).toBeGreaterThan(0.98);
        expect(move, label).toBeLessThan(1.1);
      }
    }
  });

  test(`project_globe_billboard_clipspace moves a billboard on an orthographic globe: ${backend}`, async ({
    skip
  }) => {
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const viewport = new GlobeViewport({...VIEW_STATE, zoom: 0, orthographic: true});
    const anchor = viewport.projectPosition([30, 0, 0]);
    const [anchorDepth, billboardDepth] = await getDepths(targetDevice, viewport, anchor);
    expect(anchorDepth).not.toBeNaN();
    expect(billboardDepth).toBeLessThan(anchorDepth);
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
          viewport.projectPosition([...lngLat, altitude])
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
    const [, billboardDepth] = await getDepths(targetDevice, viewport, middle);
    const [x, y] = viewport.project([0, 0, 0]);
    for (const offset of [20, 40, 50]) {
      const surface = viewport.projectPosition(viewport.unproject([x, y + offset]));
      const [surfaceDepth] = await getDepths(targetDevice, viewport, surface);
      expect(billboardDepth, `${offset} pixels below the anchor`).toBeLessThan(surfaceDepth);
    }
  });
}
