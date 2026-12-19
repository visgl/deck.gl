// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Every public layer class that @deck.gl/mesh-layers exports, as a component that takes the
// layer's props and type parameters.
import type {ReactElement} from 'react';
import {
  ScenegraphLayer as DeckScenegraphLayer,
  SimpleMeshLayer as DeckSimpleMeshLayer
} from '@deck.gl/mesh-layers';
import type {ScenegraphLayerProps, SimpleMeshLayerProps} from '@deck.gl/mesh-layers';

import {type MapLayerProps, type NoInferProps, renderLayer} from './factories';

/** Renders `ScenegraphLayer` from `@deck.gl/mesh-layers`; takes the layer's props. */
export function ScenegraphLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<ScenegraphLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckScenegraphLayer, props);
}

/** Renders `SimpleMeshLayer` from `@deck.gl/mesh-layers`; takes the layer's props. */
export function SimpleMeshLayer<DataT = any, ExtraPropsT extends {} = {}>(
  props: Partial<SimpleMeshLayerProps<DataT>> & MapLayerProps & NoInferProps<Partial<ExtraPropsT>>
): ReactElement {
  return renderLayer(DeckSimpleMeshLayer, props);
}
