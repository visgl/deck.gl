import React from 'react';
import DeckGL from '@deck.gl/react';

export function App({layers, onReset}) {
  return (
    <DeckGL layers={layers}>
      <button onClick={onReset}>Reset</button>
    </DeckGL>
  );
}
