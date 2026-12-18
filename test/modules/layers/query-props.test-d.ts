// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test} from 'vitest';
import {ColumnLayer, ScatterplotLayer} from '@deck.gl/layers';

test('aggregate queries target numeric props of the concrete layer', () => {
  new ScatterplotLayer({_queryProps: {radiusScale: '100 / COUNT(*)', opacity: 'AVG(weight)'}});
  new ColumnLayer({_queryProps: {elevationScale: 'MAX(height)'}});
  // @ts-expect-error A boolean prop cannot receive a numeric aggregate.
  new ScatterplotLayer({_queryProps: {pickable: 'COUNT(*)'}});
  // @ts-expect-error ColumnLayer has no radiusScale prop.
  new ColumnLayer({_queryProps: {radiusScale: 'COUNT(*)'}});
});
