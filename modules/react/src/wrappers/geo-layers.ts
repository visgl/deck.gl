// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Every public layer class that @deck.gl/geo-layers exports, as a component that takes the
// layer's props and type parameters.
import type {ReactElement} from 'react';
import {
  A5Layer as DeckA5Layer,
  GeohashLayer as DeckGeohashLayer,
  H3ClusterLayer as DeckH3ClusterLayer,
  H3HexagonLayer as DeckH3HexagonLayer,
  MVTLayer as DeckMVTLayer,
  QuadkeyLayer as DeckQuadkeyLayer,
  S2Layer as DeckS2Layer,
  TerrainLayer as DeckTerrainLayer,
  Tile3DLayer as DeckTile3DLayer,
  TileLayer as DeckTileLayer,
  TripsLayer as DeckTripsLayer,
  _WMSLayer as DeckWMSLayer
} from '@deck.gl/geo-layers';
import type {
  A5LayerProps,
  GeohashLayerProps,
  H3ClusterLayerProps,
  H3HexagonLayerProps,
  MVTLayerProps,
  QuadkeyLayerProps,
  S2LayerProps,
  TerrainLayerProps,
  Tile3DLayerProps,
  TileLayerProps,
  TripsLayerProps,
  WMSLayerProps
} from '@deck.gl/geo-layers';

import {type MapLayerProps, type NoInferProps, renderLayer} from './factories';

/** Renders `A5Layer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function A5Layer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<A5LayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckA5Layer, props);
}

/** Renders `GeohashLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function GeohashLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<GeohashLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckGeohashLayer, props);
}

/** Renders `H3ClusterLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function H3ClusterLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<H3ClusterLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckH3ClusterLayer, props);
}

/** Renders `H3HexagonLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function H3HexagonLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<H3HexagonLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckH3HexagonLayer, props);
}

/** Renders `MVTLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function MVTLayer<FeaturePropertiesT = any, ExtraPropsT extends {} = {}>(
  props: Partial<MVTLayerProps<FeaturePropertiesT>> &
    MapLayerProps &
    NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckMVTLayer, props);
}

/** Renders `QuadkeyLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function QuadkeyLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<QuadkeyLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckQuadkeyLayer, props);
}

/** Renders `S2Layer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function S2Layer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<S2LayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckS2Layer, props);
}

/** Renders `TerrainLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function TerrainLayer<ExtraPropsT extends {} = {}>(
  props: Partial<TerrainLayerProps> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckTerrainLayer, props);
}

/** Renders `Tile3DLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function Tile3DLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<Tile3DLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckTile3DLayer, props);
}

/** Renders `TileLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function TileLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<TileLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckTileLayer, props);
}

/** Renders `TripsLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function TripsLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<TripsLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckTripsLayer, props);
}

/** Renders `_WMSLayer` from `@deck.gl/geo-layers`; takes the layer's props. */
export function _WMSLayer<ExtraPropsT extends {} = {}>(
  props: Partial<WMSLayerProps> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckWMSLayer, props);
}
