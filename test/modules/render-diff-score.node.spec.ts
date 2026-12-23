// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {scoreRenderDiff} from '../setup/render-diff-score';

/** Width of the test images in pixels. */
const WIDTH = 100;
/** Height of the test images in pixels. */
const HEIGHT = 100;

/**
 * Returns a transparent RGBA image with a red square at the given rows and columns, opaque
 * unless `alpha` is given, clipped at the left edge.
 */
function makeImage(square?: {
  /** Left column of the square; negative values are clipped. */
  x: number;
  /** Top row of the square. */
  y: number;
  /** Width and height of the square in pixels. */
  size: number;
  /** Pixel alpha, from 0 to 255. Defaults to 255. */
  alpha?: number;
}): Uint8Array {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  if (square) {
    for (let y = square.y; y < square.y + square.size; y++) {
      for (let x = Math.max(0, square.x); x < square.x + square.size; x++) {
        data.set([255, 0, 0, square.alpha ?? 255], (y * WIDTH + x) * 4);
      }
    }
  }
  return data;
}

/** A 5x5 square, which covers 0.25% of the frame. */
const SMALL_SQUARE = {x: 10, y: 10, size: 5};

test('scoreRenderDiff fails a missing small feature when includeEmpty is false', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage(SMALL_SQUARE),
    actualData: makeImage(),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('0.00');
});

test('scoreRenderDiff fails a missing translucent feature when includeEmpty is false', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage({...SMALL_SQUARE, alpha: 20}),
    actualData: makeImage(),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('0.00');
});

test('scoreRenderDiff scores the whole frame when includeEmpty is not false', () => {
  for (const includeEmpty of [undefined, true]) {
    const {matchPercentage} = scoreRenderDiff({
      goldenData: makeImage(SMALL_SQUARE),
      actualData: makeImage(),
      width: WIDTH,
      height: HEIGHT,
      includeEmpty
    });
    expect(matchPercentage, `includeEmpty: ${includeEmpty}`).toBe('99.75');
  }
});

test('scoreRenderDiff matches two transparent images', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage(),
    actualData: makeImage(),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('100.00');
});

test('scoreRenderDiff scores a moved feature over the pixels drawn in either image', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage(SMALL_SQUARE),
    actualData: makeImage({x: 12, y: 10, size: 5}),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false,
    maxShift: 0
  });
  // 35 pixels drawn in either image, 15 of them in both
  expect(matchPercentage).toBe('42.86');
});

test('scoreRenderDiff matches a feature drawn one pixel apart', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage(SMALL_SQUARE),
    actualData: makeImage({x: 11, y: 9, size: 5}),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('100.00');
});

test('scoreRenderDiff fails a missing one-pixel feature despite the shift tolerance', () => {
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage({x: 20, y: 20, size: 1}),
    actualData: makeImage(),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('0.00');
});

test('scoreRenderDiff fails a missing pixel beside a matching one', () => {
  // Golden: red pixels at (20, 20) and (21, 21). Actual: only (20, 20).
  const goldenData = makeImage({x: 20, y: 20, size: 1});
  goldenData.set([255, 0, 0, 255], (21 * WIDTH + 21) * 4);
  const {matchPercentage} = scoreRenderDiff({
    goldenData,
    actualData: makeImage({x: 20, y: 20, size: 1}),
    width: WIDTH,
    height: HEIGHT,
    includeAA: true,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('50.00');
});

test('scoreRenderDiff counts pixels clipped at the frame edge', () => {
  // Golden: a 5x5 square at the left edge. Actual: the same square one pixel left, clipped to 4x5.
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage({x: 0, y: 10, size: 5}),
    actualData: makeImage({x: -1, y: 10, size: 5}),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('80.00');
});

test('scoreRenderDiff skips the shift search when the score already reaches the threshold', () => {
  const input = {
    goldenData: makeImage(SMALL_SQUARE),
    actualData: makeImage({x: 11, y: 9, size: 5}),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  };
  const withoutShift = scoreRenderDiff({...input, maxShift: 0}).matchPercentage;
  expect(scoreRenderDiff({...input, threshold: 0}).matchPercentage).toBe(withoutShift);
  expect(scoreRenderDiff({...input, threshold: 0.99}).matchPercentage).toBe('100.00');
});
