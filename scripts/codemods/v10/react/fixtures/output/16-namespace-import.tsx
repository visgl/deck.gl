import React from 'react';
import {DeckGL} from '@deck.gl/react';
import * as components from '@deck.gl/react/layers';
import {ScatterplotLayer} from '@deck.gl/react/layers';

export function App({data}) {
  return (
    <DeckGL>
      <components.ArcLayer id="arcs" data={data} />
      <ScatterplotLayer id="points" data={data} />
    </DeckGL>
  );
}
