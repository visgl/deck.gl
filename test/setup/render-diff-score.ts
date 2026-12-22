// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import pixelmatch from 'pixelmatch';

/** Inputs for scoring a rendered image against its golden image. */
export type RenderDiffInput = {
  /** Golden image, raw RGBA */
  goldenData: Uint8Array;
  /** Rendered image, raw RGBA */
  actualData: Uint8Array;
  /** Image width in pixels */
  width: number;
  /** Image height in pixels */
  height: number;
  /** Pixelmatch color difference threshold, 0 to 1 */
  tolerance?: number;
  /** Count antialiased pixels as mismatches */
  includeAA?: boolean;
  /** Score the whole frame. When false, score only pixels drawn in either image. */
  includeEmpty?: boolean;
};

/** Result of scoring a rendered image against its golden image. */
export type RenderDiffScore = {
  /** Number of scored pixels that match */
  matchedPixels: number;
  /** Percentage of scored pixels that match, with two decimals */
  matchPercentage: string;
  /** Pixelmatch diff image, raw RGBA */
  diffData: Buffer;
};

/**
 * Counts the pixels that are not fully transparent in at least one of two RGBA buffers.
 */
function countNonEmptyPixels(data1: Uint8Array, data2: Uint8Array): number {
  let count = 0;
  for (let i = 3; i < data1.length; i += 4) {
    if (data1[i] > 0 || data2[i] > 0) {
      count++;
    }
  }
  return count;
}

/**
 * Scores how well a rendered image matches its golden image.
 */
export function scoreRenderDiff(input: RenderDiffInput): RenderDiffScore {
  const {goldenData, actualData, width, height} = input;
  const diffData = Buffer.alloc(width * height * 4);

  // threshold: Matching threshold, ranges from 0 to 1. Smaller = more sensitive
  // Default probe.gl uses tolerance: 0.1 for the color difference threshold
  const mismatchedPixels = pixelmatch(goldenData, actualData, diffData, width, height, {
    threshold: input.tolerance ?? 0.1,
    includeAA: input.includeAA ?? false
  });

  // With includeEmpty: false, score only pixels drawn in either image, as probe.gl's diffImages
  // did. Otherwise a small feature that is missing entirely is outweighed by the empty background.
  const totalPixels =
    input.includeEmpty === false ? countNonEmptyPixels(goldenData, actualData) : width * height;
  const matchedPixels = totalPixels - mismatchedPixels;
  // Two fully transparent images match.
  const matchPercentage =
    totalPixels > 0 ? ((matchedPixels / totalPixels) * 100).toFixed(2) : '100.00';

  return {matchedPixels, matchPercentage, diffData};
}
