// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Loader} from '@loaders.gl/core/loader-utils';
import type {MLTLoaderOptions} from '@loaders.gl/tiles/mlt';
import type {MVTLoaderOptions} from '@loaders.gl/tiles/mvt';
import type {TileIndex} from '../tileset-2d/types';

/** Request tile-local geometry from the configured vector tile loader. */
export function getVectorTileLoadOptions(
  loaders: Loader[] | undefined,
  loadOptions: (MVTLoaderOptions & MLTLoaderOptions) | undefined,
  tileIndex: TileIndex,
  binary = false
) {
  const loader = loaders?.find(({id}) => id === 'mvt' || id === 'mlt');
  const isMLT = loader?.id === 'mlt';
  const key = isMLT ? 'mlt' : 'mvt';
  return {
    ...loadOptions,
    core: {
      ...loadOptions?.core,
      mimeType: isMLT ? loader.mimeTypes[0] : 'application/x-protobuf'
    },
    [key]: {
      ...loadOptions?.[key],
      shape: binary ? 'binary-geometry' : 'geojson-table',
      coordinates: 'local',
      tileIndex
    }
  };
}
