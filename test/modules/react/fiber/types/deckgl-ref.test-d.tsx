// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// DeckGL's ref and onDeckChange receive the Deck typed with the views DeckGL draws.
import {Deck, MapView, OrbitView} from '@deck.gl/core';
import {DeckGL} from '@deck.gl/react';
import {createRef} from 'react';
import {describe, expect, it} from 'vitest';

const VIEWS = [new OrbitView({id: 'orbit'})];

describe('DeckGL ref types', () => {
  it('types the ref and onDeckChange with the views', () => {
    const deckRef = createRef<Deck<typeof VIEWS>>();
    const onDeckChange = (deck: Deck<typeof VIEWS> | null): void => {
      deck?.getViewports();
    };

    const withRef = <DeckGL<typeof VIEWS> ref={deckRef} views={VIEWS} />;
    const withCallbackRef = <DeckGL<typeof VIEWS> ref={onDeckChange} views={VIEWS} />;
    const withOnDeckChange = <DeckGL<typeof VIEWS> views={VIEWS} onDeckChange={onDeckChange} />;
    // Without a type argument, DeckGL draws one map view, and its ref is a Deck with no views.
    const plain = <DeckGL ref={createRef<Deck>()} />;

    expect([withRef, withCallbackRef, withOnDeckChange, plain]).toHaveLength(4);
  });

  it('rejects a ref typed for other views', () => {
    const mapRef = createRef<Deck<MapView[]>>();
    // @ts-expect-error A ref for map views does not take a Deck that draws orbit views.
    const _wrongViews = <DeckGL<typeof VIEWS> ref={mapRef} views={VIEWS} />;
  });
});
