import React from 'react';
import {DeckGL} from '@deck.gl/react';
import type {Deck} from '@deck.gl/core';

export function App() {
  const ref = React.useRef<Deck>(null);
  return <DeckGL ref={ref} layers={[]} />;
}
