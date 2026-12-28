// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {
  _CustomProjectionViewport as CustomProjectionViewport,
  GlobeViewport,
  WebMercatorViewport,
  project,
  project32
} from '@deck.gl/core';
import {projectPosition} from '@deck.gl/core/shaderlib/project/project-functions';
import {
  getMeterOffsetsMatrix,
  getUniformsFromViewport
} from '@deck.gl/core/shaderlib/project/viewport-uniforms';
import {device} from '@deck.gl/test-utils/vitest';
import {Buffer} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Computation} from '@luma.gl/engine';
import {Matrix4} from '@math.gl/core/matrix';
import {projectionEngine} from '@math.gl/geospatial/projection';
import {createProjectionTransformAnalysis} from '@math.gl/geospatial/projection-analysis-transform';
import {universalTransverseMercator} from '@math.gl/geospatial/projection-projections-utm';
import {stereographic} from '@math.gl/geospatial/projection-projections-stere';
import {mercator} from '@math.gl/geospatial/projection-projections-merc';
import type {MeterJacobianSource} from '@deck.gl/core/viewports/custom-projection-viewport';
import {OSM_TILE_CRS} from '@deck.gl/core/viewports/web-mercator-util';
import {createTestViewport} from '../../viewports/test-crs';
import {runOnGPU, testUniforms} from './project-glsl-test-utils';

// WGS84 ellipsoid
const SEMI_MAJOR_AXIS = 6378137;
const ECCENTRICITY_SQUARED = 6.69437999014e-3;
const DEGREES_TO_RADIANS = Math.PI / 180;

/** WGS84 longitude/latitude of a point given in the east/north tangent plane of `origin`. */
function addMetersOnEllipsoid(origin: number[], east: number, north: number): [number, number] {
  const lat = origin[1] * DEGREES_TO_RADIANS;
  const lng = origin[0] * DEGREES_TO_RADIANS;
  const n = SEMI_MAJOR_AXIS / Math.sqrt(1 - ECCENTRICITY_SQUARED * Math.sin(lat) ** 2);
  const x0 = n * Math.cos(lat) * Math.cos(lng);
  const y0 = n * Math.cos(lat) * Math.sin(lng);
  const z0 = n * (1 - ECCENTRICITY_SQUARED) * Math.sin(lat);
  const x = x0 - Math.sin(lng) * east - Math.sin(lat) * Math.cos(lng) * north;
  const y = y0 + Math.cos(lng) * east - Math.sin(lat) * Math.sin(lng) * north;
  const z = z0 + Math.cos(lat) * north;
  const p = Math.hypot(x, y);
  let phi = Math.atan2(z, p * (1 - ECCENTRICITY_SQUARED));
  for (let i = 0; i < 10; i++) {
    const nn = SEMI_MAJOR_AXIS / Math.sqrt(1 - ECCENTRICITY_SQUARED * Math.sin(phi) ** 2);
    phi = Math.atan2(z + ECCENTRICITY_SQUARED * nn * Math.sin(phi), p);
  }
  return [Math.atan2(y, x) / DEGREES_TO_RADIANS, phi / DEGREES_TO_RADIANS];
}

// UTM zone 32N. The origin is 2.5 degrees east of the central meridian (9 E),
// where the grid convergence is 2.165 degrees.
const crs = await projectionEngine.getCRS('EPSG:32632');
const origin: [number, number, number] = [11.5, 60, 0];
const viewport = new CustomProjectionViewport({
  crs,
  center: origin,
  zoom: 12,
  width: 800,
  height: 600
});
const metersPerCommonUnit = 1 / viewport.distanceScales.unitsPerWorldUnit[0];
const gpuTest = device.type === 'webgl' ? test : test.skip;

// A translation and a non-uniform scale do not commute with the rotation of the
// grid convergence: [x, y] -> [2x + 300, y / 2 - 200]
const MODEL_MATRIX = new Matrix4().translate([300, -200, 0]).scale([2, 0.5, 1]);

const TEST_CASES: {
  title: string;
  position: [number, number, number];
  /** Low part of a 64-bit position; the GPU adds it to `position` */
  positionLow?: [number, number, number];
  modelMatrix?: Matrix4;
  /** Expected east/north meters from the origin */
  expected: [number, number];
}[] = [
  {title: '1 km north', position: [0, 1000, 0], expected: [0, 1000]},
  {title: '10 km north', position: [0, 10000, 0], expected: [0, 10000]},
  {title: '1 km east', position: [1000, 0, 0], expected: [1000, 0]},
  {title: '10 km east', position: [10000, 0, 0], expected: [10000, 0]},
  {title: '5 km south-west', position: [-3000, -4000, 0], expected: [-3000, -4000]},
  {
    title: 'modelMatrix applies in meter space',
    position: [1000, 4000, 0],
    modelMatrix: MODEL_MATRIX,
    expected: [2300, 1800]
  },
  {
    title: 'low part of a 64-bit position',
    position: [1000, 0, 0],
    positionLow: [0, 2000, 0],
    expected: [1000, 2000]
  },
  {
    title: 'low part of a 64-bit position with modelMatrix',
    position: [1000, 0, 0],
    positionLow: [0, 4000, 0],
    modelMatrix: MODEL_MATRIX,
    expected: [2300, 1800]
  }
];

/** Distance in meters between a common-space position and the true position of an offset */
function getErrorMeters(actual: ArrayLike<number>, expected: [number, number]): number {
  const truth = viewport.projectPosition(addMetersOnEllipsoid(origin, expected[0], expected[1]));
  return Math.hypot(actual[0] - truth[0], actual[1] - truth[1]) * metersPerCommonUnit;
}

test('project#meter-offsets follow the grid convergence of a custom projection (CPU)', () => {
  const east = viewport.projectPosition(addMetersOnEllipsoid(origin, 1, 0));
  const center = viewport.projectPosition(origin);
  const convergence = Math.atan2(east[1] - center[1], east[0] - center[0]) / DEGREES_TO_RADIANS;
  expect(Math.abs(convergence), 'origin is away from the central meridian').toBeGreaterThan(2);

  for (const {title, position, positionLow, modelMatrix = null, expected} of TEST_CASES) {
    // The CPU path has no low part
    if (positionLow) continue;
    const actual = projectPosition(position, {
      viewport,
      coordinateSystem: 'meter-offsets',
      coordinateOrigin: origin,
      sourceCrs: null,
      modelMatrix,
      autoOffset: false
    });
    // A local linear model is within 1/1000 of the offset length at this distance
    expect(getErrorMeters(actual, expected) / Math.hypot(...expected), title).toBeLessThan(0.001);
  }
});

gpuTest(
  'project#meter-offsets follow the grid convergence of a custom projection (GPU)',
  async () => {
    for (const {
      title,
      position,
      positionLow = [0, 0, 0],
      modelMatrix = null,
      expected
    } of TEST_CASES) {
      const actual = await runOnGPU({
        vs: `#version 300 es
        out vec3 result;
        void main() { result = project_position(test.uPos, test.uPos64Low) + project.commonOrigin; }`,
        modules: [project, testUniforms],
        vertexCount: 1,
        varying: 'result',
        shaderInputProps: {
          project: {
            viewport,
            coordinateSystem: 'meter-offsets',
            coordinateOrigin: origin,
            modelMatrix
          },
          test: {uPos: position, uPos64Low: positionLow}
        }
      });
      expect(getErrorMeters(actual, expected) / Math.hypot(...expected), title).toBeLessThan(0.001);
    }
  }
);

test('project#meter-offsets use the per-axis scale where the Jacobian is unavailable', () => {
  // East is undefined at the pole
  const coordinateOrigin: [number, number, number] = [0, 90, 0];
  const testViewport = createTestViewport({center: [0, 0, 0]});
  const {unitsPerMeter} = testViewport.getDistanceScales(coordinateOrigin);
  const props = {
    viewport: testViewport,
    coordinateSystem: 'meter-offsets' as const,
    coordinateOrigin
  };
  const anchor = testViewport.projectPosition(coordinateOrigin);
  const actual = projectPosition([1000, 2000, 0], {
    ...props,
    sourceCrs: null,
    modelMatrix: null,
    autoOffset: false
  });
  expect(actual[0]).toBeCloseTo(anchor[0] + 1000 * unitsPerMeter[0], 9);
  expect(actual[1]).toBeCloseTo(anchor[1] + 2000 * unitsPerMeter[1], 9);
  expect(project.getUniforms(props).meterOffsetsMatrix).toEqual([1, 0, 0, 1]);
});

test('project#meter-offsets use the per-axis scale where the projection wraps', async () => {
  // East and west of the antimeridian project to opposite edges of the map
  const coordinateOrigin: [number, number, number] = [180, 0, 0];
  const seamViewport = new CustomProjectionViewport({
    crs: await projectionEngine.getCRS('EPSG:3857'),
    center: [179, 0, 0],
    zoom: 12,
    width: 800,
    height: 600
  });
  const targetOrigin = seamViewport.crs.converter.WGS84.from(coordinateOrigin);
  const {unitsPerMeter} = seamViewport.getDistanceScales(targetOrigin);
  const props = {
    viewport: seamViewport,
    coordinateSystem: 'meter-offsets' as const,
    coordinateOrigin
  };
  const anchor = seamViewport.projectPosition(coordinateOrigin);
  const actual = projectPosition([-1000, 2000, 0], {
    ...props,
    sourceCrs: null,
    modelMatrix: null,
    autoOffset: false
  });
  expect(actual[0]).toBeCloseTo(anchor[0] - 1000 * unitsPerMeter[0], 9);
  expect(actual[1]).toBeCloseTo(anchor[1] + 2000 * unitsPerMeter[1], 9);
  expect(project.getUniforms(props).meterOffsetsMatrix).toEqual([1, 0, 0, 1]);
});

// The north and south samples of this anchor clamp to the same latitude as the anchor
const clampOrigin: [number, number, number] = [0, 86, 0];
const clampViewport = new CustomProjectionViewport({
  crs: OSM_TILE_CRS,
  center: [0, 80, 0],
  zoom: 12,
  width: 800,
  height: 600
});

test('project#meter-offsets use the per-axis scale where the projection clamps (CPU)', () => {
  const coordinateOrigin = clampOrigin;
  const targetOrigin = clampViewport.crs.converter.WGS84.from(coordinateOrigin);
  const {unitsPerMeter} = clampViewport.getDistanceScales(targetOrigin);
  const props = {
    viewport: clampViewport,
    coordinateSystem: 'meter-offsets' as const,
    coordinateOrigin
  };
  const anchor = clampViewport.projectPosition(coordinateOrigin);
  const actual = projectPosition([1000, 2000, 0], {
    ...props,
    sourceCrs: null,
    modelMatrix: null,
    autoOffset: false
  });
  expect(actual[0]).toBeCloseTo(anchor[0] + 1000 * unitsPerMeter[0], 9);
  expect(actual[1]).toBeCloseTo(anchor[1] + 2000 * unitsPerMeter[1], 9);
  expect(actual[1], 'north offsets do not collapse onto the anchor').not.toBeCloseTo(anchor[1], 9);
  expect(project.getUniforms(props).meterOffsetsMatrix).toEqual([1, 0, 0, 1]);
});

gpuTest(
  'project#meter-offsets use the per-axis scale where the projection clamps (GPU)',
  async () => {
    const targetOrigin = clampViewport.crs.converter.WGS84.from(clampOrigin);
    const {unitsPerMeter} = clampViewport.getDistanceScales(targetOrigin);
    const anchor = clampViewport.projectPosition(clampOrigin);
    const expected = [anchor[0] + 1000 * unitsPerMeter[0], anchor[1] + 2000 * unitsPerMeter[1]];
    const actual = await runOnGPU({
      vs: `#version 300 es
    out vec3 result;
    void main() { result = project_position(test.uPos, test.uPos64Low) + project.commonOrigin; }`,
      modules: [project, testUniforms],
      vertexCount: 1,
      varying: 'result',
      shaderInputProps: {
        project: {
          viewport: clampViewport,
          coordinateSystem: 'meter-offsets',
          coordinateOrigin: clampOrigin
        },
        test: {uPos: [1000, 2000, 0], uPos64Low: [0, 0, 0]}
      }
    });
    // Within 1/1000 of the offset length
    const offset = Math.hypot(expected[0] - anchor[0], expected[1] - anchor[1]);
    expect(Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) / offset).toBeLessThan(
      0.001
    );
  }
);

test.each([
  {name: 'MapView', ViewportType: WebMercatorViewport},
  {name: 'GlobeView', ViewportType: GlobeViewport}
])('project#meter-offsets use the identity matrix in $name', ({ViewportType}) => {
  const uniforms = project.getUniforms({
    viewport: new ViewportType({longitude: origin[0], latitude: origin[1], zoom: 10}),
    coordinateSystem: 'meter-offsets',
    coordinateOrigin: origin,
    modelMatrix: MODEL_MATRIX
  });
  expect(uniforms.modelMatrix).toBe(MODEL_MATRIX);
  expect(uniforms.meterOffsetsMatrix).toEqual([1, 0, 0, 1]);
});

/** Sets up a quarter turn between true east and the projected X axis. */
async function getPolarFixture() {
  const coordinateOrigin: [number, number, number] = [90, 75, 0];
  const viewport = new CustomProjectionViewport({
    crs: await projectionEngine.getCRS('+proj=stere +lat_0=90 +lon_0=0 +datum=WGS84 +units=m'),
    center: coordinateOrigin,
    zoom: 12
  });
  const props = {
    viewport,
    coordinateSystem: 'meter-offsets' as const,
    coordinateOrigin,
    modelMatrix: new Matrix4().translate([100, 200, 0])
  };
  const [anchor, vertex] = [0, 1000].map(east =>
    projectPosition([east, 0, 0], {...props, sourceCrs: null})
  );
  const eastOffset = vertex.map((value, axis) => value - anchor[axis]);
  return {props, eastOffset};
}

test('project#polar meter offsets keep grid convergence separate from modelMatrix', async () => {
  const {props, eastOffset} = await getPolarFixture();
  const uniforms = getUniformsFromViewport(props);
  expect(uniforms.modelMatrix).toBe(props.modelMatrix);
  const [eastX, eastY, northX, northY] = uniforms.meterOffsetsMatrix;
  expect(eastX).toBeCloseTo(0, 5);
  expect(eastY).toBeGreaterThan(0);
  expect(northX).toBeLessThan(0);
  expect(northY).toBeCloseTo(0, 5);
  // East points along positive common-space Y at 90°E.
  expect(eastOffset[0]).toBeCloseTo(0, 7);
  expect(eastOffset[1]).toBeCloseTo(1000 * eastY * uniforms.commonUnitsPerWorldUnit[1], 8);
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`project#polar meter offsets turn footprints and normals together: ${backend}`, async ({
    skip
  }) => {
    if (backend === 'webgpu' && !globalThis.navigator?.gpu) return skip();
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const {
      props,
      eastOffset: [, expectedY]
    } = await getPolarFixture();

    let result: Float32Array;
    if (backend === 'webgl') {
      result = await runOnGPU({
        vs: `#version 300 es
          out vec4 result;
          void main() {
            vec3 anchor = project_position(vec3(0.0));
            // ColumnLayer uses a common-space footprint from project_size.
            project_position_to_clipspace(vec3(0.0), vec3(0.0), vec3(project_size(vec2(1000.0, 0.0)), 0.0), geometry.position);
            vec2 columnOffset = geometry.position.xy - anchor.xy;
            // SimpleMeshLayer composes the mesh offset in meter space.
            vec2 meshOffset = project_position(vec3(1000.0, 0.0, 0.0)).xy - anchor.xy;
            vec2 normal = project_normal(vec3(1.0, 0.0, 0.0)).xy;
            vec2 size = project_size(vec3(1000.0, 0.0, 0.0)).xy;
            result = gl_VertexID == 0 ? vec4(columnOffset, meshOffset) : vec4(normal, size);
          }`,
        modules: [project32],
        vertexCount: 2,
        varying: 'result',
        shaderInputProps: {project: props, test: {}}
      });
    } else {
      const output = targetDevice.createBuffer({
        byteLength: 32,
        usage: Buffer.STORAGE | Buffer.COPY_SRC
      });
      const computation = new Computation(targetDevice, {
        modules: [project32],
        source: `
          @group(0) @binding(0) var<storage, read_write> output: array<vec4<f32>>;
          @compute @workgroup_size(1)
          fn main() {
            let meters = vec3<f32>(1000.0, 0.0, 0.0);
            let anchor = project_position_vec3_f32(vec3<f32>(0.0));
            let footprint = project_position_to_clipspace_and_commonspace(vec3<f32>(0.0), vec3<f32>(0.0), vec3<f32>(project_size_vec2(meters.xy), 0.0));
            geometry.position = footprint.commonPosition;
            let meshOffset = project_position_vec3_f32(meters).xy - anchor.xy;
            let normal = project_normal(vec3<f32>(1.0, 0.0, 0.0));
            output[0] = vec4<f32>(geometry.position.xy - anchor.xy, meshOffset);
            output[1] = vec4<f32>(normal.xy, project_size_vec3(meters).xy);
          }`,
        bindings: {output}
      });
      try {
        computation.shaderInputs.setProps({project: props});
        computation.predraw(targetDevice.commandEncoder);
        const pass = targetDevice.beginComputePass();
        computation.dispatch(pass, 1);
        pass.end();
        targetDevice.submit();
        const bytes = await output.readAsync();
        result = new Float32Array(bytes.buffer, bytes.byteOffset, 8);
      } finally {
        computation.destroy();
        output.destroy();
      }
    }

    for (const [label, index] of [
      ['column footprint', 0],
      ['composed mesh footprint', 2],
      ['sized mesh footprint', 6]
    ] as const) {
      expect(result[index] / expectedY, `${label} X`).toBeCloseTo(0, 5);
      expect(result[index + 1] / expectedY, `${label} Y`).toBeCloseTo(1, 5);
    }
    expect(result[4], 'normal X').toBeCloseTo(0, 5);
    expect(result[5], 'normal Y').toBeCloseTo(1, 5);
  });
}

/** A UTM 32N viewport around `origin`; each call gives a new viewport. */
function createUTMViewport(projectionAnalysis?: MeterJacobianSource) {
  return new CustomProjectionViewport({
    crs,
    center: origin,
    zoom: 12,
    width: 800,
    height: 600,
    projectionAnalysis
  });
}

/** `getMeterOffsetsMatrix` with the per-axis scale that `getWorldPosition` uses. */
function getMatrix(testViewport: CustomProjectionViewport, coordinateOrigin: number[]) {
  const targetOrigin = testViewport.crs.converter.WGS84.from(coordinateOrigin);
  const {unitsPerMeter} = testViewport.getDistanceScales(targetOrigin);
  return getMeterOffsetsMatrix(
    testViewport,
    coordinateOrigin as [number, number, number],
    unitsPerMeter
  );
}

test('project#meter-offsets matrix without a cache: two origins in turns and an origin changed in place', () => {
  const origins = [
    [11.5, 60, 0],
    [7, 50, 0]
  ];
  // Each expected matrix comes from a new viewport
  const expected = origins.map(o => getMatrix(createUTMViewport(), o));
  expect(expected[0], 'the two origins have different convergences').not.toEqual(expected[1]);

  const testViewport = createUTMViewport();
  for (let turn = 0; turn < 3; turn++) {
    for (let i = 0; i < origins.length; i++) {
      expect(getMatrix(testViewport, origins[i]), `turn ${turn}, origin ${i}`).toEqual(expected[i]);
    }
  }

  // A caller changes the same origin array in place
  const movingOrigin = [...origins[0]];
  expect(getMatrix(testViewport, movingOrigin)).toEqual(expected[0]);
  movingOrigin[0] = origins[1][0];
  movingOrigin[1] = origins[1][1];
  expect(getMatrix(testViewport, movingOrigin)).toEqual(expected[1]);
});

test('project#meter-offsets use the meterJacobian of a projection analysis when it has one', () => {
  // Projected meters per ground meter: a turn of 30 degrees and different axis scales
  const turn = 30 * DEGREES_TO_RADIANS;
  const meterJacobian = [
    2 * Math.cos(turn),
    2 * Math.sin(turn),
    -3 * Math.sin(turn),
    3 * Math.cos(turn)
  ];
  const calls: number[][] = [];
  const testViewport = createUTMViewport({
    meterJacobian: (longitude, latitude, result) => {
      calls.push([longitude, latitude]);
      result.splice(0, 4, ...meterJacobian);
      return true;
    }
  });
  const targetOrigin = crs.converter.WGS84.from(origin);
  const {unitsPerMeter} = testViewport.getDistanceScales(targetOrigin);
  // EPSG:32632 stores east and north in meters
  const [scaleX, scaleY] = testViewport.distanceScales.unitsPerWorldUnit;
  const matrix = getMatrix(testViewport, origin);
  const expected = [
    (meterJacobian[0] * scaleX) / unitsPerMeter[0],
    (meterJacobian[1] * scaleY) / unitsPerMeter[1],
    (meterJacobian[2] * scaleX) / unitsPerMeter[0],
    (meterJacobian[3] * scaleY) / unitsPerMeter[1]
  ];
  for (let i = 0; i < 4; i++) {
    expect(matrix[i] / expected[i], `element ${i}`).toBeCloseTo(1, 12);
  }
  expect(calls, 'the analysis gets the origin in radians').toEqual([
    [origin[0] * DEGREES_TO_RADIANS, origin[1] * DEGREES_TO_RADIANS]
  ]);

  // CPU positions use the same matrix. There is no cache: each call asks the analysis again
  const anchor = testViewport.projectPosition(origin);
  const actual = projectPosition([1000, 0, 0], {
    viewport: testViewport,
    coordinateSystem: 'meter-offsets',
    coordinateOrigin: origin,
    sourceCrs: null,
    modelMatrix: null,
    autoOffset: false
  });
  expect((actual[0] - anchor[0]) / (1000 * meterJacobian[0] * scaleX)).toBeCloseTo(1, 9);
  expect((actual[1] - anchor[1]) / (1000 * meterJacobian[1] * scaleY)).toBeCloseTo(1, 9);
  expect(calls).toHaveLength(2);

  // false from the analysis gives the per-axis scale
  const unavailableViewport = createUTMViewport({meterJacobian: () => false});
  expect(getMatrix(unavailableViewport, origin)).toEqual([1, 0, 0, 1]);
});

const WORLD = {west: -Math.PI, east: Math.PI, south: -Math.PI / 2, north: Math.PI / 2};
/** WGS84 to `to` analysis, as an application can prepare it once for a view. */
function createAnalysis(to: string) {
  return createProjectionTransformAnalysis({
    to,
    projections: [universalTransverseMercator, stereographic, mercator],
    domain: WORLD
  }) as Promise<MeterJacobianSource>;
}
const hasMeterJacobian = typeof (await createAnalysis('EPSG:32632')).meterJacobian === 'function';

// Runs when the installed math.gl has `meterJacobian` (math.gl #819)
test.skipIf(!hasMeterJacobian)(
  'project#meter-offsets meterJacobian of math.gl agrees with the sampler',
  async () => {
    const polarCRS = '+proj=stere +lat_0=90 +lon_0=0 +datum=WGS84 +units=m';
    const cases: [string, number[]][] = [
      ['EPSG:32632', [11.5, 60, 0]],
      ['EPSG:32632', [7, 50, 0]],
      [polarCRS, [90, 75, 0]],
      ['EPSG:3857', [15, 45, 0]]
    ];
    for (const [definition, coordinateOrigin] of cases) {
      const options = {
        crs: await projectionEngine.getCRS(definition),
        center: coordinateOrigin as [number, number, number],
        zoom: 12,
        width: 800,
        height: 600
      };
      const analysisMatrix = getMatrix(
        new CustomProjectionViewport({
          ...options,
          projectionAnalysis: await createAnalysis(definition)
        }),
        coordinateOrigin
      );
      const sampled = getMatrix(new CustomProjectionViewport(options), coordinateOrigin);
      const norm = Math.hypot(...sampled);
      for (let i = 0; i < 4; i++) {
        const error = Math.abs(analysisMatrix[i] - sampled[i]) / norm;
        expect(error, `${definition} ${coordinateOrigin} [${i}]`).toBeLessThan(1e-8);
      }
    }
  }
);

/**
 * Equal Earth at 120°E, 50°N: away from the central meridian the projection shears, so the
 * images of true east and true north are not perpendicular.
 */
async function getShearedFixture() {
  const coordinateOrigin: [number, number, number] = [120, 50, 0];
  const viewport = new CustomProjectionViewport({
    crs: await projectionEngine.getCRS('+proj=eqearth +lon_0=0 +datum=WGS84 +units=m'),
    center: coordinateOrigin,
    zoom: 12
  });
  const props = {viewport, coordinateSystem: 'meter-offsets' as const, coordinateOrigin};
  const uniforms = getUniformsFromViewport(props);
  const [m00, m10, m01, m11] = uniforms.meterOffsetsMatrix;
  const [sx, sy, sz] = uniforms.commonUnitsPerMeter;
  /** Meters to common units: the local Jacobian, then the vertical scale. */
  const toCommon = ([x, y, z]: number[]) => [
    sx * (m00 * x + m01 * y),
    sy * (m10 * x + m11 * y),
    sz * z
  ];
  return {props, toCommon};
}

const cross = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a: number[]) => a.map(value => value / Math.sqrt(dot(a, a)));

// A tilted surface: its normal in east/north/up meters and two tangents of the surface.
const SURFACE_NORMAL = normalize([0.3, 0.8, 0.5]);
const SURFACE_TANGENT_U = normalize(cross(SURFACE_NORMAL, [0, 0, 1]));
const SURFACE_TANGENT_V = cross(SURFACE_NORMAL, SURFACE_TANGENT_U);

test('project#sheared meter offsets: the fixture shears', async () => {
  const {toCommon} = await getShearedFixture();
  const east = normalize(toCommon([1, 0, 0]));
  const north = normalize(toCommon([0, 1, 0]));
  // More than 10 degrees from perpendicular
  expect(Math.abs(dot(east, north))).toBeGreaterThan(Math.sin(10 * DEGREES_TO_RADIANS));
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`project#sheared meter offsets keep normals perpendicular to their surface: ${backend}`, async ({
    skip
  }) => {
    if (backend === 'webgpu' && !globalThis.navigator?.gpu) return skip();
    const targetDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!targetDevice || targetDevice.type !== backend) return skip();

    const {props, toCommon} = await getShearedFixture();
    const [nx, ny, nz] = SURFACE_NORMAL;

    let normal: Float32Array;
    if (backend === 'webgl') {
      normal = await runOnGPU({
        vs: `#version 300 es
          out vec4 result;
          void main() {
            result = vec4(project_normal(vec3(${nx}, ${ny}, ${nz})), 0.0);
          }`,
        modules: [project32],
        vertexCount: 1,
        varying: 'result',
        shaderInputProps: {project: props, test: {}}
      });
    } else {
      const output = targetDevice.createBuffer({
        byteLength: 16,
        usage: Buffer.STORAGE | Buffer.COPY_SRC
      });
      const computation = new Computation(targetDevice, {
        modules: [project32],
        source: `
          @group(0) @binding(0) var<storage, read_write> output: array<vec4<f32>>;
          @compute @workgroup_size(1)
          fn main() {
            output[0] = vec4<f32>(project_normal(vec3<f32>(${nx}, ${ny}, ${nz})), 0.0);
          }`,
        bindings: {output}
      });
      try {
        computation.shaderInputs.setProps({project: props});
        computation.predraw(targetDevice.commandEncoder);
        const pass = targetDevice.beginComputePass();
        computation.dispatch(pass, 1);
        pass.end();
        targetDevice.submit();
        const bytes = await output.readAsync();
        normal = new Float32Array(bytes.buffer, bytes.byteOffset, 4);
      } finally {
        computation.destroy();
        output.destroy();
      }
    }

    // The surface tangents map with the position Jacobian; the normal must stay perpendicular.
    const tangentU = normalize(toCommon(SURFACE_TANGENT_U));
    const tangentV = normalize(toCommon(SURFACE_TANGENT_V));
    expect(dot(normal, tangentU), 'normal . tangent U').toBeCloseTo(0, 5);
    expect(dot(normal, tangentV), 'normal . tangent V').toBeCloseTo(0, 5);
    expect(dot(normal, normal), 'unit length').toBeCloseTo(1, 5);
    const expected = normalize(cross(toCommon(SURFACE_TANGENT_U), toCommon(SURFACE_TANGENT_V)));
    for (let i = 0; i < 3; i++) expect(normal[i], `normal[${i}]`).toBeCloseTo(expected[i], 5);
  });
}
