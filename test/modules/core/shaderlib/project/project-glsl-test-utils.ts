// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {equals, NumericArray, NumberArray2, NumberArray3, NumberArray4} from '@math.gl/core/matrix';
import type {ShaderModule} from '@luma.gl/shaders';

import {Buffer, type Device} from '@luma.gl/core';
import {BufferTransform, BufferTransformProps, Computation} from '@luma.gl/engine';
import {ProjectProps} from '@deck.gl/core';
import {device} from '@deck.gl/test-utils';
import {getSourceCRS} from '@deck.gl/core/shaderlib/project/coordinate-systems';
import {
  type ProjectPositionParameters,
  projectPosition as projectResolvedPosition,
  getWorldPosition as getResolvedWorldPosition
} from '@deck.gl/core/shaderlib/project/project-functions';

export function getPixelOffset(p1, p2) {
  return [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2], 1];
}

const OUT_BUFFER = device.createBuffer({byteLength: 4 * 16});

const uniformBlock = /* glsl */ `\
uniform testUniforms {
  vec4 uCommonPos;
  vec3 uDirUp;
  vec3 uInput;
  float uMeterSize1;
  vec2 uMeterSize2;
  vec3 uMeterSize3;
  vec3 uPos;
  vec3 uPos64Low;
  vec3 uWorldPos;
} test;
`;

export type TestProps = {
  uCommonPos?: NumberArray4;
  uDirUp?: NumberArray3;
  uInput?: NumberArray3;
  uMeterSize1?: number;
  uMeterSize2?: NumberArray2;
  uMeterSize3?: NumberArray3;
  uPos?: NumberArray3;
  uPos64Low?: NumberArray3;
  uWorldPos?: NumberArray3;
};

export const testUniforms = {
  name: 'test',
  vs: uniformBlock,
  uniformTypes: {
    uCommonPos: 'vec4<f32>',
    uDirUp: 'vec3<f32>',
    uInput: 'vec3<f32>',
    uMeterSize1: 'f32',
    uMeterSize2: 'vec2<f32>',
    uMeterSize3: 'vec3<f32>',
    uPos: 'vec3<f32>',
    uPos64Low: 'vec3<f32>',
    uWorldPos: 'vec3<f32>'
  }
} as const satisfies ShaderModule<TestProps>;

export async function runOnGPU({
  shaderInputProps,
  varying,
  ...transformProps
}: BufferTransformProps & {
  shaderInputProps: {
    project: ProjectProps;
    project64?: ProjectProps;
    test: TestProps;
  };
  varying: string;
}): Promise<Float32Array> {
  const transform = new BufferTransform(device, {
    ...transformProps,
    feedbackBuffers: {[varying]: OUT_BUFFER},
    varyings: [varying]
  });
  try {
    transform.model.shaderInputs.setProps(shaderInputProps);
    transform.run({discard: true});
    const result: Uint8Array = await OUT_BUFFER.readAsync();
    return new Float32Array(result.buffer);
  } finally {
    transform.destroy();
  }
}

/** Runs a WGSL compute snippet that writes `count` vec4 results to `output`. */
export async function runWGSL(
  webgpuDevice: Device,
  modules: ShaderModule[],
  props: {project: ProjectProps},
  body: string,
  count: number
): Promise<Float32Array> {
  const output = webgpuDevice.createBuffer({
    byteLength: count * 16,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const computation = new Computation(webgpuDevice, {
    modules,
    source: `
      @group(0) @binding(0) var<storage, read_write> output: array<vec4<f32>>;
      @compute @workgroup_size(1)
      fn main() {
        ${body}
      }`,
    bindings: {output}
  });
  try {
    computation.shaderInputs.setProps(props);
    computation.predraw(webgpuDevice.commandEncoder);
    const pass = webgpuDevice.beginComputePass();
    computation.dispatch(pass, 1);
    pass.end();
    webgpuDevice.submit();
    const bytes = await output.readAsync();
    return new Float32Array(bytes.buffer, bytes.byteOffset, count * 4);
  } finally {
    computation.destroy();
    output.destroy();
  }
}

/** WGSL literal. Exponent notation keeps the tiny horizontal component of a position at a pole. */
export const wgslVec3 = (value: number[]) =>
  `vec3<f32>(${value.map(x => x.toExponential(9)).join(', ')})`;

export function verifyGPUResult(
  actual: Float32Array,
  expected: number | NumericArray
): string | true {
  const expectedArr: NumericArray = typeof expected === 'number' ? [expected] : expected;
  // truncate buffer to match expected length
  const actualArr = actual.slice(0, expectedArr.length);

  if (equals(actualArr, expectedArr)) {
    return true;
  } else {
    return `returns ${actualArr}, expecting ${expectedArr}`;
  }
}

// Resolve public shader fixture props at the boundary; CPU and GPU projection
// then calculate their own offsets from the same rendering reference.
type ProjectionFixtureProps = ProjectProps & {
  autoOffset?: boolean;
  offsetMode?: boolean;
};

export function getTestProjectionParameters(
  props: ProjectionFixtureProps
): ProjectPositionParameters {
  const {viewport, coordinateSystem = 'default', coordinateOrigin = [0, 0, 0]} = props;
  return {
    viewport,
    sourceCrs: getSourceCRS(coordinateSystem, viewport),
    coordinateSystem,
    modelMatrix: props.modelMatrix || null,
    coordinateOrigin
  };
}

export function projectPosition(position: number[], props: ProjectionFixtureProps) {
  return projectResolvedPosition(position, {
    ...getTestProjectionParameters(props),
    autoOffset: props.autoOffset
  });
}

export function getWorldPosition(position: number[], props: ProjectionFixtureProps) {
  return getResolvedWorldPosition(position, {
    ...getTestProjectionParameters(props),
    offsetMode: props.offsetMode ?? false
  });
}
