import React from 'react';
import {DeckGL} from 'deck.gl';
import {Legend} from './legend';

export function App({layers, title}) {
  return (
    <DeckGL layers={layers}>
      <div className="title">{title}</div>
      <Legend />
    </DeckGL>
  );
}
