// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Color, DefaultProps} from '@deck.gl/core';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import type {TerrainSourceTile} from '@loaders.gl/tiles/terrain';
import {Tile2DLayer, type Tile2DLayerProps} from '../tile-2d-layer/tile-2d-layer';
import type {Tileset2D} from '../tileset-2d/index';

/** Source and mesh styling props specific to the Cartesian terrain layer. */
type Terrain2DLayerExtraProps = {
  /** Shared tileset backed by a loaders.gl TerrainSource. */
  data: Tileset2D<TerrainSourceTile>;
  /** Mesh color. */
  color?: Color;
};

/** Props for the experimental shared terrain layer. */
export type Terrain2DLayerProps = Omit<Tile2DLayerProps<TerrainSourceTile>, 'data'> &
  Terrain2DLayerExtraProps;

/**
 * Draws shared terrain height fields in an orthographic Cartesian view.
 *
 * @experimental Exported as `_Terrain2DLayer`; this API may change.
 */
export class Terrain2DLayer extends Tile2DLayer<TerrainSourceTile, Terrain2DLayerExtraProps> {
  /** Layer name used by deck.gl. */
  static layerName = 'Terrain2DLayer';

  /** Default mesh color. */
  static defaultProps: DefaultProps<Terrain2DLayerExtraProps> = {
    color: {type: 'array', value: [255, 255, 255, 255], compare: true}
  };

  /** Converts a loaded height field into a tile-local mesh for this consumer. */
  renderSubLayers(props: Parameters<Tile2DLayer<TerrainSourceTile>['renderSubLayers']>[0]) {
    if (!props.data) {
      return null;
    }
    const geometry = props.data.createGeometry();
    if (geometry.vertexCount === 0) {
      return null;
    }
    const MeshLayer = this.getSubLayerClass('mesh', SimpleMeshLayer);
    const [x, y, z] = geometry.origin;
    return new MeshLayer(props, {
      data: [{position: [x, y, z]}],
      mesh: geometry,
      coordinateSystem: 'cartesian',
      getColor: this.props.color,
      _instanced: false
    });
  }
}
