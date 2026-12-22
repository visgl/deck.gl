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
 * Returns a transparent RGBA image with an opaque red square at the given rows and columns,
 * clipped at the left edge.
 */
function makeImage(square?: {x: number; y: number; size: number}): Uint8Array {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  if (square) {
    for (let y = square.y; y < square.y + square.size; y++) {
      for (let x = Math.max(0, square.x); x < square.x + square.size; x++) {
        data.set([255, 0, 0, 255], (y * WIDTH + x) * 4);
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

test('scoreRenderDiff matches a feature shifted partly out of the frame', () => {
  // Golden: a 5x5 square at the left edge. Actual: the same square one pixel left, clipped to 4x5.
  const {matchPercentage} = scoreRenderDiff({
    goldenData: makeImage({x: 0, y: 10, size: 5}),
    actualData: makeImage({x: -1, y: 10, size: 5}),
    width: WIDTH,
    height: HEIGHT,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('100.00');
});

test('scoreRenderDiff fails a missing pixel despite unchanged pixels at the frame edge', () => {
  // Both images: red pixels at (20, 20) and (0, 50). Golden only: (21, 21).
  const actualData = makeImage({x: 20, y: 20, size: 1});
  actualData.set([255, 0, 0, 255], 50 * WIDTH * 4);
  const goldenData = actualData.slice();
  goldenData.set([255, 0, 0, 255], (21 * WIDTH + 21) * 4);
  const {matchPercentage} = scoreRenderDiff({
    goldenData,
    actualData,
    width: WIDTH,
    height: HEIGHT,
    includeAA: true,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('66.67');
});

test('scoreRenderDiff matches a feature shifted diagonally partly out of the frame', () => {
  // Golden: a triangle at the left edge with rows 10 to 1 pixels wide, starting at row 10.
  // Actual: the same triangle one pixel left and one pixel down.
  const goldenData = makeImage();
  const actualData = makeImage();
  for (let row = 0; row < 10; row++) {
    for (let x = 0; x < 10 - row; x++) {
      goldenData.set([255, 0, 0, 255], ((10 + row) * WIDTH + x) * 4);
      if (x > 0) {
        actualData.set([255, 0, 0, 255], ((11 + row) * WIDTH + x - 1) * 4);
      }
    }
  }
  const {matchPercentage} = scoreRenderDiff({
    goldenData,
    actualData,
    width: WIDTH,
    height: HEIGHT,
    includeAA: true,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('100.00');
});

test('scoreRenderDiff matches features shifted out of the frame at opposite edges', () => {
  // Golden: 5x5 squares touching the left and right edges. Actual: the left square one pixel
  // left and the right square one pixel right, both clipped to 4x5.
  const goldenData = makeImage({x: 0, y: 10, size: 5});
  const actualData = makeImage({x: -1, y: 10, size: 5});
  for (let y = 30; y < 35; y++) {
    for (let x = 95; x < WIDTH; x++) {
      goldenData.set([255, 0, 0, 255], (y * WIDTH + x) * 4);
      if (x > 95) {
        actualData.set([255, 0, 0, 255], (y * WIDTH + x) * 4);
      }
    }
  }
  const {matchPercentage} = scoreRenderDiff({
    goldenData,
    actualData,
    width: WIDTH,
    height: HEIGHT,
    includeAA: true,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('100.00');
});

test('scoreRenderDiff fails a missing pixel at the end of a stroke along the frame edge', () => {
  // Golden: a stroke at the left edge, rows 10 to 20. Actual: the same stroke without row 20.
  const goldenData = makeImage();
  const actualData = makeImage();
  for (let y = 10; y <= 20; y++) {
    goldenData.set([255, 0, 0, 255], y * WIDTH * 4);
    if (y < 20) {
      actualData.set([255, 0, 0, 255], y * WIDTH * 4);
    }
  }
  const {matchPercentage} = scoreRenderDiff({
    goldenData,
    actualData,
    width: WIDTH,
    height: HEIGHT,
    includeAA: true,
    includeEmpty: false
  });
  expect(matchPercentage).toBe('90.91');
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
