// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Timeline} from '@luma.gl/engine';
import {device} from '@deck.gl/test-utils/vitest';
import type {Buffer} from '@luma.gl/core';

import Attribute from '@deck.gl/core/lib/attribute/attribute';
import {GPUTransitionBase} from '@deck.gl/core/transitions/gpu-transition';
import type {TransitionSettings} from '@deck.gl/core/lib/attribute/transition-settings';
import {
  cloneAttribute,
  getAttributeBufferLength
} from '@deck.gl/core/transitions/gpu-transition-utils';

class TestGPUTransition extends GPUTransitionBase<TransitionSettings> {
  readonly type = 'test';

  onUpdate(): void {}

  setTransitionBuffer(buffer: Buffer): void {
    this.setBuffer(buffer);
  }
}

test('WebGPU Float32-backed fp64 transition uses a split buffer layout', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return skip();
  }
  const attribute = new Attribute(device, {
    id: 'instancePositions',
    type: 'float64',
    fp64: false,
    size: 3,
    accessor: 'getPosition',
    transition: true
  });
  attribute.setData({value: new Float32Array(6)});

  expect(attribute.isDoublePrecisionBuffer).toBe(true);
  expect(getAttributeBufferLength(attribute, 2)).toBe(12);

  const clonedAttribute = cloneAttribute(attribute);
  expect(clonedAttribute.getBufferLayout().byteStride).toBe(24);

  const transition = new TestGPUTransition({device, attribute, timeline: new Timeline()});
  const transitionBuffer = device.createBuffer({byteLength: 48});
  transition.setTransitionBuffer(transitionBuffer);

  expect(transition.attributeInTransition.getBufferLayout().byteStride).toBe(24);
  expect(transition.attributeInTransition.getValue().instancePositions64Low).toBe(transitionBuffer);

  transition.delete();
  transitionBuffer.destroy();
  clonedAttribute.delete();
  attribute.delete();
});

test('delete destroys the clone placeholder but not an external transition buffer; double delete is safe', () => {
  const attribute = new Attribute(device, {
    id: 'instancePositions',
    size: 3,
    accessor: 'getPosition',
    transition: true
  });
  attribute.setData({value: new Float32Array(6)});

  const transition = new TestGPUTransition({device, attribute, timeline: new Timeline()});
  // The clone owns a placeholder buffer created by cloneAttribute
  const placeholder = (transition.attributeInTransition as any)._buffer;
  expect(placeholder).toBeTruthy();

  // Simulate GPUInterpolationTransition/GPUSpringTransition setting an external buffer
  const transitionBuffer = device.createBuffer({byteLength: 48});
  transition.setTransitionBuffer(transitionBuffer);

  transition.delete();

  // The placeholder buffer that the clone owned must be destroyed
  expect(placeholder.destroyed).toBe(true);
  // The external transition buffer must NOT be destroyed -- the clone does not own it
  expect(transitionBuffer.destroyed).toBe(false);

  // A second delete must be safe (no double-free)
  transition.delete();

  transitionBuffer.destroy();
  attribute.delete();
});
