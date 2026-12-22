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

/** Returns one flag per pixel, set where the pixel is drawn (alpha above zero). */
function getDrawnMask(data: Uint8Array): Uint8Array {
  const drawn = new Uint8Array(data.length / 4);
  for (let i = 0; i < drawn.length; i++) {
    drawn[i] = Number(data[i * 4 + 3] > 0);
  }
  return drawn;
}

/** Number of frame edges: left, right, top and bottom. */
const EDGE_COUNT = 4;

/**
 * Returns the difference between the numbers of drawn pixels in the golden and actual images.
 * Only presence counts, so a font that antialiases lighter does not change it. Moving features by
 * up to `maxShift` pixels can push pixels out of the frame and pull others in, so for each pair of
 * frame edges, left and right or top and bottom, this tries every such shift and returns the
 * smallest difference left. A pixel at the edge counts as moved only if the actual image agrees
 * with the shift around that pixel.
 */
function getCoverageDifference(
  goldenData: Uint8Array,
  actualData: Uint8Array,
  width: number,
  height: number,
  maxShift: number
): number {
  const golden = getDrawnMask(goldenData);
  const actual = getDrawnMask(actualData);
  /** Returns whether the pixel is drawn, treating positions outside the image as empty. */
  const isDrawn = (mask: Uint8Array, x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height ? mask[y * width + x] : 0;
  /**
   * Returns whether `to` matches `from` moved by (`dx`, `dy`) at the pixel and its neighbors within
   * `maxShift`, so a stroke ending at the edge does not look like a feature clipped there.
   */
  const agreesWithShift = (
    from: Uint8Array,
    to: Uint8Array,
    x: number,
    y: number,
    dx: number,
    dy: number
  ) => {
    for (let ny = Math.max(0, y - maxShift); ny <= Math.min(height - 1, y + maxShift); ny++) {
      for (let nx = Math.max(0, x - maxShift); nx <= Math.min(width - 1, x + maxShift); nx++) {
        if (to[ny * width + nx] !== isDrawn(from, nx - dx, ny - dy)) {
          return false;
        }
      }
    }
    return true;
  };
  /** Returns the edge whose band of `maxShift` pixels holds the pixel, or -1 for the interior. */
  const getEdge = (x: number, y: number) => {
    if (x < maxShift) return 0;
    if (x >= width - maxShift) return 1;
    if (y < maxShift) return 2;
    if (y >= height - maxShift) return 3;
    return -1;
  };

  let difference = 0;
  for (let i = 0; i < golden.length; i++) {
    difference += golden[i] - actual[i];
  }

  // Net pixels each shift moves out of the frame through each edge, starting with no shift
  const clippedByEdge: number[][] = Array.from({length: EDGE_COUNT}, () => [0]);
  for (let dy = -maxShift; dy <= maxShift; dy++) {
    for (let dx = -maxShift; dx <= maxShift; dx++) {
      if (dx === 0 && dy === 0) {
        continue;
      }
      // With the shift, the actual pixel at (x, y) shows the golden pixel at (x - dx, y - dy)
      const clipped = new Array<number>(EDGE_COUNT).fill(0);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const edge = getEdge(x, y);
          if (edge < 0) {
            continue;
          }
          const i = y * width + x;
          const targetOutside = x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height;
          const sourceOutside = x - dx < 0 || y - dy < 0 || x - dx >= width || y - dy >= height;
          if (golden[i] && targetOutside && agreesWithShift(golden, actual, x, y, dx, dy)) {
            clipped[edge]++;
          }
          if (actual[i] && sourceOutside && agreesWithShift(actual, golden, x, y, -dx, -dy)) {
            clipped[edge]--;
          }
        }
      }
      for (let edge = 0; edge < EDGE_COUNT; edge++) {
        clippedByEdge[edge].push(clipped[edge]);
      }
    }
  }

  // Every total the edges can reach together. Opposite edges use the same shift, as one feature
  // can span the frame and leave through one edge while entering through the other.
  let totals = new Set([0]);
  for (const [first, second] of [
    [0, 1],
    [2, 3]
  ]) {
    const nextTotals = new Set<number>();
    for (const total of totals) {
      for (let shift = 0; shift < clippedByEdge[first].length; shift++) {
        nextTotals.add(total + clippedByEdge[first][shift] + clippedByEdge[second][shift]);
      }
    }
    totals = nextTotals;
  }
  let smallestDifference = Math.abs(difference);
  for (const total of totals) {
    smallestDifference = Math.min(smallestDifference, Math.abs(difference - total));
  }
  return smallestDifference;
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
