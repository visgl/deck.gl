// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Layer} from '@deck.gl/core';

/** Layer placement options for an interleaved MapLibre overlay. */
export type MapLibreLayerProps = {
  /** ID of the MapLibre style layer before which this layer is rendered. */
  beforeId?: string;
};

export const MAPLIBRE_LAST_LAYER_GROUP_ID = 'deck-maplibre-layer-group-last';

export function getMapLibreLayerGroupId(layer: Layer<MapLibreLayerProps>): string {
  return layer.props.beforeId
    ? `deck-maplibre-layer-group-before:${layer.props.beforeId}`
    : MAPLIBRE_LAST_LAYER_GROUP_ID;
}
