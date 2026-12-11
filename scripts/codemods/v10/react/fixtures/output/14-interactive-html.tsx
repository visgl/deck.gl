import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';

export function App({layers, onReset}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <button onClick={onReset}>Reset</button>
      </Html>
    </DeckGL>
  );
}
