// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Every public layer class that @deck.gl/layers exports, as a component that takes the
// layer's props and type parameters.
import type {ReactElement} from 'react';
import {
  ArcLayer as DeckArcLayer,
  BitmapLayer as DeckBitmapLayer,
  ColumnLayer as DeckColumnLayer,
  GeoJsonLayer as DeckGeoJsonLayer,
  GridCellLayer as DeckGridCellLayer,
  IconLayer as DeckIconLayer,
  LineLayer as DeckLineLayer,
  PathLayer as DeckPathLayer,
  PointCloudLayer as DeckPointCloudLayer,
  PolygonLayer as DeckPolygonLayer,
  ScatterplotLayer as DeckScatterplotLayer,
  SolidPolygonLayer as DeckSolidPolygonLayer,
  TextLayer as DeckTextLayer
} from '@deck.gl/layers';
import type {
  ArcLayerProps,
  BitmapLayerProps,
  ColumnLayerProps,
  GeoJsonLayerProps,
  GridCellLayerProps,
  IconLayerProps,
  LineLayerProps,
  PathLayerProps,
  PointCloudLayerProps,
  PolygonLayerProps,
  ScatterplotLayerProps,
  SolidPolygonLayerProps,
  TextLayerProps
} from '@deck.gl/layers';

import {type MapLayerProps, type NoInferProps, renderLayer} from './factories';

/** Renders `ArcLayer` from `@deck.gl/layers`; takes the layer's props. */
export function ArcLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ArcLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckArcLayer, props);
}

/** Renders `BitmapLayer` from `@deck.gl/layers`; takes the layer's props. */
export function BitmapLayer<ExtraPropsT extends {} = {}>(
  props: Partial<BitmapLayerProps> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckBitmapLayer, props);
}

/** Renders `ColumnLayer` from `@deck.gl/layers`; takes the layer's props. */
export function ColumnLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ColumnLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckColumnLayer, props);
}

/** Renders `GeoJsonLayer` from `@deck.gl/layers`; takes the layer's props. */
export function GeoJsonLayer<FeaturePropertiesT = any, ExtraPropsT extends {} = {}>(
  props: Partial<GeoJsonLayerProps<FeaturePropertiesT>> &
    MapLayerProps &
    NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckGeoJsonLayer, props);
}

/** Renders `GridCellLayer` from `@deck.gl/layers`; takes the layer's props. */
export function GridCellLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<GridCellLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckGridCellLayer, props);
}

/** Renders `IconLayer` from `@deck.gl/layers`; takes the layer's props. */
export function IconLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<IconLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckIconLayer, props);
}

/** Renders `LineLayer` from `@deck.gl/layers`; takes the layer's props. */
export function LineLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<LineLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckLineLayer, props);
}

/** Renders `PathLayer` from `@deck.gl/layers`; takes the layer's props. */
export function PathLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<PathLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckPathLayer, props);
}

/** Renders `PointCloudLayer` from `@deck.gl/layers`; takes the layer's props. */
export function PointCloudLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<PointCloudLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckPointCloudLayer, props);
}

/** Renders `PolygonLayer` from `@deck.gl/layers`; takes the layer's props. */
export function PolygonLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<PolygonLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckPolygonLayer, props);
}

/** Renders `ScatterplotLayer` from `@deck.gl/layers`; takes the layer's props. */
export function ScatterplotLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ScatterplotLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckScatterplotLayer, props);
}

/** Renders `SolidPolygonLayer` from `@deck.gl/layers`; takes the layer's props. */
export function SolidPolygonLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<SolidPolygonLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckSolidPolygonLayer, props);
}

/** Renders `TextLayer` from `@deck.gl/layers`; takes the layer's props. */
export function TextLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<TextLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckTextLayer, props);
}
