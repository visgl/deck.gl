// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {GPUVectorModel, ModelDrawOptions} from '@luma.gl/engine/api';

/** Applies pipeline overrides around explicit batches until luma.gl exposes draw options there. */
export function withBatchPipelineParameters<T>(
  model: GPUVectorModel,
  pipelineParameters: ModelDrawOptions['pipelineParameters'],
  draw: () => T
): T {
  if (!pipelineParameters) return draw();
  const previousParameters = model.parameters;
  model.setParameters({...previousParameters, ...pipelineParameters});
  try {
    return draw();
  } finally {
    model.setParameters(previousParameters);
  }
}
