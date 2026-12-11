import React from 'react';
import DeckGL from '@deck.gl/react';
import type {DeckGLRef} from '@deck.gl/react';
import {Html} from './html';
import {Deck} from './cards';

export function App({layers}) {
  const ref = React.useRef<DeckGLRef>(null);
  return (
    <DeckGL ref={ref} layers={layers}>
      <div className="title">
        <Html />
        <Deck />
      </div>
    </DeckGL>
  );
}
