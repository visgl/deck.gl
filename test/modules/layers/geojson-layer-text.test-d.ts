// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {GeoJsonLayer} from '@deck.gl/layers';
import {expectTypeOf, test} from 'vitest';

type Properties = {name: string};

test('GeoJsonLayer getText gets a typed feature', () => {
  new GeoJsonLayer<Properties>({
    data: [],
    pointType: 'circle+text',
    getText: f => {
      expectTypeOf(f.properties.name).toEqualTypeOf<string>();
      return f.properties.name;
    }
  });
});
