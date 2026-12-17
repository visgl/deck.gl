// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {IconLayerProps} from '@deck.gl/layers';
import {expectTypeOf, test} from 'vitest';

test('IconLayer accepts a prepacked canvas atlas', () => {
  expectTypeOf<HTMLCanvasElement>().toMatchTypeOf<IconLayerProps['iconAtlas']>();
  expectTypeOf<number>().not.toMatchTypeOf<IconLayerProps['iconAtlas']>();
});
