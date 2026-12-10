import React from 'react';
import {DeckGL, Html} from 'deck.gl';
import {Legend} from './legend';

export function App({layers, title}) {
  return (
    <DeckGL layers={layers}>
      <Legend />
      <Html pointerEvents="none">
        <div className="title">{title}</div>
      </Html>
    </DeckGL>
  );
}
