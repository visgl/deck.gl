// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import createDeckRenderer from '@deck.gl/arcgis/deck-renderer';

/** Stands in for the ArcGIS `RenderNode`, whose constructor resets `consumes` before it applies its props. */
class RenderNodeStub {
  /** Returns a subclass with `members` on its prototype, like `Accessor.createSubclass`. */
  static createSubclass(members: object) {
    class Subclass extends RenderNodeStub {}
    Object.assign(Subclass.prototype, members);
    return Subclass;
  }

  /** The inputs ArcGIS gives the node. */
  consumes: {required: string[]};

  constructor(props: object) {
    this.consumes = {required: []};
    Object.assign(this, props);
  }
}

/** Stands in for the `DeckProps` accessor. */
class DeckPropsStub {}

test('DeckRenderer gives its render node the composite color input and output', () => {
  const DeckRenderer = createDeckRenderer(DeckPropsStub, RenderNodeStub);
  const renderer = new DeckRenderer({} as any, {});

  expect(renderer.renderNode.consumes).toEqual({required: ['composite-color']});
  expect(renderer.renderNode.produces).toBe('composite-color');
});
