// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test} from 'vitest';
import {type ArcLayerProps, ColumnLayer, ScatterplotLayer} from '@deck.gl/layers';

test('aggregate queries target numeric props of the concrete layer', () => {
  new ScatterplotLayer({_queryProps: {radiusScale: '100 / COUNT(*)', opacity: 'AVG(weight)'}});
  new ColumnLayer({_queryProps: {elevationScale: 'MAX(height)'}});
  // @ts-expect-error A boolean prop cannot receive a numeric aggregate.
  new ScatterplotLayer({_queryProps: {pickable: 'COUNT(*)'}});
  // @ts-expect-error ColumnLayer has no radiusScale prop.
  new ColumnLayer({_queryProps: {radiusScale: 'COUNT(*)'}});
});

test('exported layer props restrict aggregate targets', () => {
  const valid: ArcLayerProps['_queryProps'] = {widthScale: 'MAX(weight)'};
  // @ts-expect-error Unknown targets are invalid even alongside a valid key.
  const unknown: ArcLayerProps['_queryProps'] = {opacity: 'MAX(weight)', bogus: 'COUNT(*)'};
  // @ts-expect-error Boolean targets are invalid.
  const boolean: ArcLayerProps['_queryProps'] = {pickable: 'COUNT(*)'};
  void [valid, unknown, boolean];
});
