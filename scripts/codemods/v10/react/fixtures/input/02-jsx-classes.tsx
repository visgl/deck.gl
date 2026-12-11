import React, {useRef} from 'react';
import DeckGL, {DeckGLRef} from '@deck.gl/react';
import {MapView} from '@deck.gl/core';
import {ScatterplotLayer, PathLayer} from '@deck.gl/layers';
import {ZoomWidget} from '@deck.gl/widgets';

export function App({data, onPick}) {
  const deckRef = useRef<DeckGLRef>(null);
  const pick = (x: number, y: number) => onPick(deckRef.current?.deck.pickObject({x, y}));
  const extra = new PathLayer({id: 'paths', data});
  return (
    <DeckGL ref={deckRef} ContextProvider={React.Fragment} layers={[extra]} onClick={e => pick(e.x, e.y)}>
      <MapView id="map" controller />
      <ScatterplotLayer id="points" data={data} />
      <ZoomWidget />
    </DeckGL>
  );
}
