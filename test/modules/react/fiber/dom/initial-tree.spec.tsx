// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// deck.gl must start with the root's first JSX tree. A view that arrives after creation lets a
// resize in between draw the default MapView with a view state that it can't use.

import type {Deck, Layer, View} from '@deck.gl/core';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, test} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/index';
import {OrbitView} from '@deck.gl/react/wrappers/core';
import {ScatterplotLayer} from '@deck.gl/react/wrappers/layers';

/** Ids of a views prop, which deck.gl takes as one view, an array or nothing. */
function getViewIds(views: View | View[] | null | undefined): string[] {
  if (!views) {
    return [];
  }
  return (Array.isArray(views) ? views : [views]).map(view => view.id);
}

test('DeckGL creates deck.gl with the JSX views and layers of its first render', async () => {
  const container = document.createElement('div');
  Object.assign(container.style, {height: '300px', position: 'relative', width: '400px'});
  document.body.append(container);
  const root = createRoot(container);
  let created: {views: string[]; layers: string[]} | null = null;

  /** Records the props deck.gl had when the root reported it. */
  function onDeckChange(deck: Deck | null) {
    if (deck && !created) {
      created = {
        views: getViewIds(deck.props.views as View | View[] | null),
        layers: ((deck.props.layers ?? []) as Layer[]).map(layer => layer.id)
      };
    }
  }

  try {
    await act(async () => {
      root.render(
        // An orbit view state has no longitude, which the default MapView needs.
        <DeckGL
          initialViewState={{target: [0, 0, 0], zoom: 0}}
          controller
          onDeckChange={onDeckChange}
        >
          <OrbitView id="orbit" />
          <ScatterplotLayer id="points" data={[[0, 0, 0]]} getPosition={d => d} />
        </DeckGL>
      );
    });

    expect(created).toEqual({views: ['orbit'], layers: ['points']});
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
