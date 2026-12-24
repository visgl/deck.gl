// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Color, DefaultProps} from '@deck.gl/core';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import type {TerrainSourceTile} from '@loaders.gl/tiles/terrain';
import {Tile2DLayer, type Tile2DLayerProps} from '../tile-2d-layer/tile-2d-layer';
import type {Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {toByteColor} from '../utils/normalized-color';

/** Built-in white is byte encoded regardless of the application's color convention. */
const DEFAULT_TERRAIN_COLOR: Color = [255, 255, 255, 255];

/** Source and mesh styling props specific to the Cartesian terrain layer. */
type Terrain2DLayerExtraProps = {
  /** Shared tileset backed by a loaders.gl TerrainSource. */
  data: Tileset2D<TerrainSourceTile>;
  /** Mesh color. Plain arrays use 0–1 when Deck enables normalizedColors. */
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

  /** Default to the built-in terrain renderer instead of Tile2DLayer's GeoJSON renderer. */
  static defaultProps: DefaultProps = {
    renderSubLayers: {type: 'function', optional: true, value: null},
    color: {type: 'color', value: DEFAULT_TERRAIN_COLOR}
  };

  /** Converts a loaded height field into a tile-local mesh for this consumer. */
  renderSubLayers(props: Parameters<Tile2DLayer<TerrainSourceTile>['renderSubLayers']>[0]) {
    if (!props.data) {
      return null;
    }
    if (typeof this.props.renderSubLayers === 'function') {
      return super.renderSubLayers(props);
    }
    let geometry;
    try {
      geometry = props.data.createGeometry();
    } catch (error) {
      this.raiseError(error as Error, `creating terrain geometry for tile ${props.tile.id}`);
      return null;
    }
    if (geometry.vertexCount === 0) {
      return null;
    }
    const MeshLayer = this.getSubLayerClass('mesh', SimpleMeshLayer);
    const [x, y, z] = geometry.origin;
    const {color = DEFAULT_TERRAIN_COLOR} = this.props;
    return new MeshLayer(props, {
      data: [{position: [x, y, z]}],
      mesh: geometry,
      coordinateSystem: 'cartesian',
      getColor:
        this.usesNormalizedColors() && color !== DEFAULT_TERRAIN_COLOR ? toByteColor(color) : color,
      _instanced: false
    });
  }
}
