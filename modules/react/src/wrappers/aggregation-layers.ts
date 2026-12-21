// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Every public layer class that @deck.gl/aggregation-layers exports, as a component that takes the
// layer's props and type parameters.
import type {ReactElement} from 'react';
import {
  ContourLayer as DeckContourLayer,
  GridLayer as DeckGridLayer,
  HeatmapLayer as DeckHeatmapLayer,
  HexagonLayer as DeckHexagonLayer,
  ScreenGridLayer as DeckScreenGridLayer
} from '@deck.gl/aggregation-layers';
import type {
  ContourLayerProps,
  GridLayerProps,
  HeatmapLayerProps,
  HexagonLayerProps,
  ScreenGridLayerProps
} from '@deck.gl/aggregation-layers';

import {type LayerProps, type MapLayerProps, type NoInferProps, renderLayer} from './factories';

/** Renders `ContourLayer` from `@deck.gl/aggregation-layers`; takes the layer's props. */
export function ContourLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ContourLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(new DeckContourLayer(props as LayerProps<typeof DeckContourLayer>));
}

/** Renders `GridLayer` from `@deck.gl/aggregation-layers`; takes the layer's props. */
export function GridLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<GridLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(new DeckGridLayer(props as LayerProps<typeof DeckGridLayer>));
}

/** Renders `HeatmapLayer` from `@deck.gl/aggregation-layers`; takes the layer's props. */
export function HeatmapLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<HeatmapLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(new DeckHeatmapLayer(props as LayerProps<typeof DeckHeatmapLayer>));
}

/** Renders `HexagonLayer` from `@deck.gl/aggregation-layers`; takes the layer's props. */
export function HexagonLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<HexagonLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(new DeckHexagonLayer(props as LayerProps<typeof DeckHexagonLayer>));
}

/** Renders `ScreenGridLayer` from `@deck.gl/aggregation-layers`; takes the layer's props. */
export function ScreenGridLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ScreenGridLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(new DeckScreenGridLayer(props as LayerProps<typeof DeckScreenGridLayer>));
}
