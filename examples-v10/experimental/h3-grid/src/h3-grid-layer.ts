// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {H3HexagonLayerProps} from '@deck.gl/geo-layers';
import {CompositeLayer} from '@deck.gl/core';
import {H3HexagonLayer} from '@deck.gl/geo-layers';
import {Tile2DLayer} from '@deck.gl/proposals/layers';

import {getHexagonsInBoundingBox, getTileInfo, getMinZoom} from './h3-utils';

const defaultProps = {
  ...H3HexagonLayer.defaultProps,
  // H3 resolution
  resolution: {type: 'number', min: 0, max: 15, value: 5},
  // hexagon per tile at minZoom
  maxHexCount: {type: 'number', value: 1000}
};

export default class H3GridLayer extends CompositeLayer<
  Partial<H3HexagonLayerProps<string>> & {resolution: number; maxHexCount: number}
> {
  renderLayers() {
    const {resolution, maxHexCount} = this.props;
    const minZoom = getMinZoom(resolution, maxHexCount);

    return new Tile2DLayer(this.props, {
      minZoom,
      maxZoom: minZoom,
      getTileData: tile => getHexagonsInBoundingBox(tile.bbox, resolution),
      renderSubLayers: props => {
        const {tile} = props;
        const info = getTileInfo(tile, resolution);

        return new H3HexagonLayer(props, {
          getHexagon: d => d,
          highPrecision: info.hasMultipleFaces,
          centerHexagon: info.centerHexagon
          // uncomment to debug
          // getFillColor: getTileColor(tile)
        });
      },
      updateTriggers: {
        getTileData: resolution
      }
    });
  }
}

H3GridLayer.layerName = 'H3GridLayer';
H3GridLayer.defaultProps = defaultProps;

// For debug. Generate some arbitrary color that differentiates neighboring tiles
// function getTileColor({x, y, z}) {
//   const n = x + y;
//   const i = (n * (n - 1)) / 2 + (n % 2 ? y : x) + n + 1;
//   return [(x * 107) % 255, (y * 107) % 255, Math.sin(i) * 128 + 128, 80];
// }
