// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import * as arrow from 'apache-arrow';
import type {LayerData, LayerProps} from '../types/layer-props';
import {normalizeArrowBatch, normalizeArrowSchema} from './normalize-arrow-batch';

/** Processes one Arrow chunk and returns the value to publish. */
export type ArrowStreamProcessor = (
  chunk: arrow.Table | arrow.RecordBatch,
  snapshot: boolean,
  transform: LayerProps['dataTransform']
) => Promise<unknown>;

/** Keeps Arrow batches and transform results for one data stream. */
export function createArrowStreamProcessor(): ArrowStreamProcessor {
  let accumulated: arrow.RecordBatch[] = [];
  let previous: LayerData<unknown> | undefined;

  return async (chunk, snapshot, transform) => {
    const batches = ('batches' in chunk ? chunk.batches : [chunk]).map(batch =>
      // Arrow 21.2 recognizes batches from other runtimes through instanceof.
      Object.getPrototypeOf(batch) === arrow.RecordBatch.prototype
        ? batch
        : normalizeArrowBatch(batch, arrow)
    );
    const schema = batches[0]?.schema ?? normalizeArrowSchema(chunk.schema, arrow);
    if (transform) {
      previous = await transform(new arrow.Table(schema, batches), previous);
    } else {
      if (snapshot) {
        accumulated = batches;
      } else {
        accumulated.push(...batches);
      }
      previous = new arrow.Table(schema, accumulated);
    }
    return previous;
  };
}
