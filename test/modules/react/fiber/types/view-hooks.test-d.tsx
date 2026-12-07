// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The view state the view hooks and the `<Html>` function child return carries the view's size.
import type {MapViewState, OrbitViewState} from '@deck.gl/core';
import {Html, useViewState} from '@deck.gl/react';
import {describe, expectTypeOf, it} from 'vitest';

describe('view hook types', () => {
  it("types useViewState with the view's size", () => {
    /** Reads the hook's return type without rendering. */
    const read = () => useViewState();
    expectTypeOf<ReturnType<typeof read>>().toEqualTypeOf<
      (MapViewState & {width: number; height: number}) | null
    >();
    /** Reads the hook's return type for another view type. */
    const readOrbit = () => useViewState<OrbitViewState>('orbit');
    expectTypeOf<NonNullable<ReturnType<typeof readOrbit>>>().toHaveProperty('target');
    expectTypeOf<NonNullable<ReturnType<typeof readOrbit>>['width']>().toEqualTypeOf<number>();
  });

  it("passes the view's size to an <Html> function child", () => {
    <Html behind>
      {viewState => {
        expectTypeOf(viewState.width).toEqualTypeOf<number>();
        expectTypeOf(viewState.height).toEqualTypeOf<number>();
        expectTypeOf(viewState.zoom).toEqualTypeOf<number>();
        return null;
      }}
    </Html>;
  });
});
