// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {MapboxLayerProps} from '@deck.gl/mapbox';
import type {MapLibreLayerProps} from '@deck.gl/maplibre';
import {PathLayer} from '@deck.gl/react/wrappers/layers';
import {describe, it} from 'vitest';

type Trail = {path: [number, number][]};

describe('map layer placement props', () => {
  it('accepts beforeId on a MapLibre layer', () => {
    <PathLayer<Trail, MapLibreLayerProps> beforeId="labels" />;
    // @ts-expect-error MapLibre layer placement has no slot.
    <PathLayer<Trail, MapLibreLayerProps> slot="middle" />;
  });

  it('accepts beforeId and slot on a Mapbox layer', () => {
    <PathLayer<Trail, MapboxLayerProps> beforeId="labels" />;
    <PathLayer<Trail, MapboxLayerProps> slot="middle" />;
    // @ts-expect-error Mapbox Standard slots are bottom, middle, or top.
    <PathLayer<Trail, MapboxLayerProps> slot="front" />;
  });
});
