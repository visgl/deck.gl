// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import createDeckRenderer from '@deck.gl/arcgis/deck-renderer';

/** Stands in for the ArcGIS `RenderNode`, whose constructor resets its fields before it applies its props. */
class RenderNodeStub {
  /** Returns a subclass with `members` on its prototype, like `Accessor.createSubclass`. */
  static createSubclass(members: object) {
    /** The render node class that `createSubclass` returns. */
    class Subclass extends RenderNodeStub {}
    Object.assign(Subclass.prototype, members);
    return Subclass;
  }

  /** The inputs ArcGIS gives the node. */
  consumes: {required: string[]};

  /** The output the node writes. */
  produces: string;

  /** How many times `destroy` ran. ArcGIS removes the node from the view there. */
  destroyCount = 0;

  /** Sets the defaults that ArcGIS 4.29 to 5.2 set, then applies `props`. */
  constructor(props: object) {
    this.consumes = {required: []};
    this.produces = 'composite-color';
    Object.assign(this, props);
  }

  /** Counts the call, where ArcGIS would remove the node from its view. */
  destroy() {
    this.destroyCount++;
  }
}

/** Stands in for the `DeckProps` accessor. */
class DeckPropsStub {}

test('DeckRenderer gives its render node the composite color input', () => {
  const DeckRenderer = createDeckRenderer(DeckPropsStub, RenderNodeStub);
  const renderer = new DeckRenderer({} as any, {});

  expect(renderer.renderNode.consumes).toEqual({required: ['composite-color']});
});

test('DeckRenderer.dispose removes its render node from the view', () => {
  const DeckRenderer = createDeckRenderer(DeckPropsStub, RenderNodeStub);
  const renderer = new DeckRenderer({} as any, {});
  const renderNode = renderer.renderNode;

  renderer.dispose();

  expect(renderNode.destroyCount).toBe(1);
  expect(renderer.renderNode).toBeNull();
});
