import React from 'react';
import {DeckGL, Html as DeckHtml} from '@deck.gl/react';
import {Html} from './html';
import {Deck} from './cards';
import type {Deck as DeckInstance} from '@deck.gl/core';

export function App({layers}) {
  const ref = React.useRef<DeckInstance>(null);
  return (
    <DeckGL ref={ref} layers={layers}>
      <DeckHtml>
        <div className="title">
          <Html />
          <Deck />
        </div>
      </DeckHtml>
    </DeckGL>
  );
}
