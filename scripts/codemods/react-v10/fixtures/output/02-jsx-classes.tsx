import React, {useRef} from 'react';
import {DeckGL} from '@deck.gl/react';
import {PathLayer} from '@deck.gl/layers';
import {MapView} from '@deck.gl/react/core';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {ZoomWidget} from '@deck.gl/react/widgets';
import type {Deck} from '@deck.gl/core';

export function App({data, onPick}) {
  const deckRef = useRef<Deck>(null);
  const pick = (x: number, y: number) => onPick(deckRef.current?.pickObject({x, y}));
  const extra = new PathLayer({id: 'paths', data});
  return (
    <DeckGL ref={deckRef} layers={[extra]} onClick={e => pick(e.x, e.y)}>
      <MapView id="map" controller />
      <ScatterplotLayer id="points" data={data} />
      <ZoomWidget />
    </DeckGL>
  );
}
