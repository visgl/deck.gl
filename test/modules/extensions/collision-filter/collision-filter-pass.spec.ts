// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import CollisionFilterPass from '@deck.gl/extensions/collision-filter/collision-filter-pass';
import {CollisionFilterExtension} from '@deck.gl/extensions';
import {ScatterplotLayer} from '@deck.gl/layers';
import {testLayer, device} from '@deck.gl/test-utils/vitest';

test('CollisionFilterPass#getShaderModuleProps', () => {
  const collisionFilterPass = new CollisionFilterPass(device);
  const shaderModuleProps = collisionFilterPass.getShaderModuleProps();

  expect(
    shaderModuleProps.collision.drawToCollisionMap,
    `CollisionFilterPass has drawToCollisionMap module parameter`
  ).toBe(true);
  expect(
    shaderModuleProps.picking.isActive,
    `CollisionFilterPass has picking.isActive module parameter`
  ).toBe(1);
  expect(
    shaderModuleProps.picking.isAttribute,
    `CollisionFilterPass has picking.isAttribute module parameter`
  ).toBe(false);
  expect(shaderModuleProps.lighting, `CollisionFilterPass disables lighting module`).toEqual({
    enabled: false
  });
});

test('collision draws preserve effective values except explicit collision overrides', () => {
  const extension = new CollisionFilterExtension();
  testLayer({
    Layer: ScatterplotLayer,
    testCases: [
      {
        props: {data: [], extensions: [extension], collisionTestProps: {lineWidthScale: 3}},
        onAfterUpdate: ({layer}) => {
          layer.internalState!._setDerivedProps({radiusScale: 5, lineWidthScale: 2});
          const effective = layer.props;
          try {
            extension.draw.call(layer, {
              shaderModuleProps: {collision: {drawToCollisionMap: true}}
            });
            expect(layer.props.radiusScale).toBe(5);
            expect(layer.props.lineWidthScale).toBe(3);
            expect(effective.lineWidthScale).toBe(2);
          } finally {
            layer.props = effective;
          }
        }
      }
    ]
  });
});
