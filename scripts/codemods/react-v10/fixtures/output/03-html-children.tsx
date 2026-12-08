import React from 'react';
import {DeckGL} from 'deck.gl';
import {Legend} from './legend';

import {Html} from '@deck.gl/react';

export function App({layers, title}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <div className="title">{title}</div>
        <Legend />
      </Html>
    </DeckGL>
  );
}
