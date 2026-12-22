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
  /**
   * Distance in pixels a feature may move and still match. A mismatched pixel is forgiven when
   * each image has a matching pixel within this distance in the other. Default 1; 0 disables it.
   */
  maxShift?: number;
  /**
   * Match ratio the caller requires, 0 to 1. The shift search only raises the score, so it is
   * skipped when the score without it already reaches this ratio.
   */
  threshold?: number;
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
 * Returns the difference between the numbers of drawn pixels in two images. Only presence counts,
 * so a font that antialiases lighter does not change it. A shift can move part of a feature out of
 * the frame, so each row or column drawn within `border` pixels of the frame edge may lose up to
 * `border` pixels.
 */
function getCoverageDifference(
  data1: Uint8Array,
  data2: Uint8Array,
  width: number,
  height: number,
  border: number
): number {
  const rowDifferences = new Int32Array(height);
  const columnDifferences = new Int32Array(width);
  const rowsAtEdge = new Uint8Array(height);
  const columnsAtEdge = new Uint8Array(width);
  let difference = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alphaOffset = (y * width + x) * 4 + 3;
      const drawn1 = data1[alphaOffset] > 0;
      const drawn2 = data2[alphaOffset] > 0;
      const pixelDifference = Number(drawn1) - Number(drawn2);
      difference += pixelDifference;
      rowDifferences[y] += pixelDifference;
      columnDifferences[x] += pixelDifference;
      if (drawn1 || drawn2) {
        rowsAtEdge[y] |= Number(x < border || x >= width - border);
        columnsAtEdge[x] |= Number(y < border || y >= height - border);
      }
    }
  }
  // Only the pixel loss in rows and columns that touch the edge can come from clipping
  let clipped = 0;
  for (let y = 0; y < height; y++) {
    clipped += rowsAtEdge[y] ? Math.min(border, Math.abs(rowDifferences[y])) : 0;
  }
  for (let x = 0; x < width; x++) {
    clipped += columnsAtEdge[x] ? Math.min(border, Math.abs(columnDifferences[x])) : 0;
  }
  return Math.max(0, Math.abs(difference) - clipped);
}

/** Color of mismatched pixels in pixelmatch's diff image */
const DIFF_COLOR = [255, 0, 0];

/** Returns one flag per pixel, set where pixelmatch drew a mismatch into `diffData`. */
function getMismatchMask(diffData: Uint8Array, pixelCount: number): Uint8Array {
  const mask = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    // Unchanged pixels are drawn in gray and antialiased ones in yellow
    mask[i] = Number(
      diffData[offset] === DIFF_COLOR[0] &&
        diffData[offset + 1] === DIFF_COLOR[1] &&
        diffData[offset + 2] === DIFF_COLOR[2]
    );
  }
  return mask;
}

/** Returns a copy of an RGBA image moved by `dx`, `dy`, padded with transparent pixels. */
function shiftImage(
  data: Uint8Array,
  width: number,
  height: number,
  dx: number,
  dy: number
): Uint8Array {
  const shifted = new Uint8Array(data.length);
  for (let y = 0; y < height; y++) {
    const sourceY = y + dy;
    if (sourceY < 0 || sourceY >= height) {
      continue;
    }
    const startX = Math.max(0, -dx);
    const endX = Math.min(width, width - dx);
    shifted.set(
      data.subarray((sourceY * width + startX + dx) * 4, (sourceY * width + endX + dx) * 4),
      (y * width + startX) * 4
    );
  }
  return shifted;
}

/**
 * Clears the flags in `mask` for pixels of `reference` that match a pixel of `other` within
 * `maxShift` pixels.
 */
function clearShiftedMatches(
  mask: Uint8Array,
  reference: Uint8Array,
  other: Uint8Array,
  width: number,
  height: number,
  maxShift: number,
  options: {threshold: number; includeAA: boolean}
): Uint8Array {
  const unmatched = mask.slice();
  const shiftedDiff = new Uint8Array(reference.length);
  for (let dy = -maxShift; dy <= maxShift; dy++) {
    for (let dx = -maxShift; dx <= maxShift; dx++) {
      if (dx === 0 && dy === 0) {
        continue;
      }
      const shifted = shiftImage(other, width, height, dx, dy);
      // Count a pixel as matched only when its color matches, never as antialiasing
      pixelmatch(reference, shifted, shiftedDiff, width, height, {...options, includeAA: true});
      const shiftedMask = getMismatchMask(shiftedDiff, unmatched.length);
      for (let i = 0; i < unmatched.length; i++) {
        unmatched[i] &= shiftedMask[i];
      }
    }
  }
  return unmatched;
}

/**
 * Scores how well a rendered image matches its golden image.
 */
export function scoreRenderDiff(input: RenderDiffInput): RenderDiffScore {
  const {goldenData, actualData, width, height} = input;
  const diffData = Buffer.alloc(width * height * 4);

  // threshold: Matching threshold, ranges from 0 to 1. Smaller = more sensitive
  // Default probe.gl uses tolerance: 0.1 for the color difference threshold
  const options = {threshold: input.tolerance ?? 0.1, includeAA: input.includeAA ?? false};
  let mismatchedPixels = pixelmatch(goldenData, actualData, diffData, width, height, options);

  // With includeEmpty: false, score only pixels drawn in either image, as probe.gl's diffImages
  // did. Otherwise a small feature that is missing entirely is outweighed by the empty background.
  const totalPixels =
    input.includeEmpty === false ? countNonEmptyPixels(goldenData, actualData) : width * height;
  // Rasterizers can place an edge one pixel apart, e.g. WebGL and WebGPU break ties on pixel
  // boundaries differently. Forgive a mismatch only when both images have a match nearby, so a
  // missing or extra feature still counts.
  const maxShift = input.maxShift ?? 1;
  const passesWithoutShift =
    input.threshold !== undefined &&
    totalPixels - mismatchedPixels >= input.threshold * totalPixels;
  if (mismatchedPixels > 0 && maxShift > 0 && !passesWithoutShift) {
    const unshiftedMismatches = mismatchedPixels;
    const mask = getMismatchMask(diffData, width * height);
    const goldenUnmatched = clearShiftedMatches(
      mask,
      goldenData,
      actualData,
      width,
      height,
      maxShift,
      options
    );
    const actualUnmatched = clearShiftedMatches(
      mask,
      actualData,
      goldenData,
      width,
      height,
      maxShift,
      options
    );
    mismatchedPixels = 0;
    for (let i = 0; i < mask.length; i++) {
      mismatchedPixels += goldenUnmatched[i] | actualUnmatched[i];
    }
    // Each pixel may pick its own neighbor, so a missing feature beside a matching one would be
    // forgiven. A shift keeps the drawn area, so count at least the area that was lost or gained,
    // but never more than without the shift search.
    const coverageDifference = getCoverageDifference(
      goldenData,
      actualData,
      width,
      height,
      maxShift
    );
    mismatchedPixels = Math.min(
      unshiftedMismatches,
      Math.max(mismatchedPixels, coverageDifference)
    );
  }

  const matchedPixels = totalPixels - mismatchedPixels;
  // Two fully transparent images match.
  const matchPercentage =
    totalPixels > 0 ? ((matchedPixels / totalPixels) * 100).toFixed(2) : '100.00';

  return {matchedPixels, matchPercentage, diffData};
}
