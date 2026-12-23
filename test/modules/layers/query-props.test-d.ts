// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ScenegraphLayerProps, SimpleMeshLayerProps} from '@deck.gl/mesh-layers';
import type {HexagonLayerProps} from '@deck.gl/aggregation-layers';
import type {TripsLayerProps} from '@deck.gl/geo-layers';
import type {PointLabelLayerProps} from '@deck.gl/carto';
import {test} from 'vitest';
import {
  type ArcLayerProps,
  type GeoJsonLayerProps,
  type PolygonLayerProps,
  GeoJsonLayer,
  ColumnLayer,
  ScatterplotLayer
} from '@deck.gl/layers';

test('aggregate queries target numeric props of the concrete layer', () => {
  new ScatterplotLayer({_queryProps: {radiusScale: '100 / COUNT(*)', opacity: 'AVG(weight)'}});
  new ColumnLayer({_queryProps: {elevationScale: 'MAX(height)'}});
  // @ts-expect-error numInstances has no numeric prop definition.
  new ScatterplotLayer({_queryProps: {radiusScale: 'MAX(v)', numInstances: 'COUNT(*)'}});
  // @ts-expect-error The nullable highlight index has no numeric prop definition.
  new ScatterplotLayer({_queryProps: {highlightedObjectIndex: 'MAX(v)'}});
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

test('composite query targets include numeric layer props', () => {
  const points: GeoJsonLayerProps['_queryProps'] = {pointRadiusScale: '100 / MAX(population)'};
  const polygons: PolygonLayerProps['_queryProps'] = {elevationScale: 'MAX(height)'};
  new GeoJsonLayer({_queryProps: points});
  // @ts-expect-error Composite query targets must also be numeric.
  const invalid: GeoJsonLayerProps['_queryProps'] = {filled: 'COUNT(*)'};
  void [polygons, invalid];
});

test('query targets follow layer props across packages', () => {
  const scene: ScenegraphLayerProps['_queryProps'] = {sizeScale: 'MAX(size)'};
  const mesh: SimpleMeshLayerProps['_queryProps'] = {sizeScale: 'MAX(size)'};
  const hex: HexagonLayerProps['_queryProps'] = {radius: 'MAX(size)'};
  const trips: TripsLayerProps['_queryProps'] = {currentTime: 'MAX(time)'};
  const labels: PointLabelLayerProps['_queryProps'] = {radiusScale: 'MAX(size)'};
  void [scene, mesh, hex, trips, labels];
});
