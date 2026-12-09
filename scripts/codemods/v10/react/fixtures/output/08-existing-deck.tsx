import React, {useRef} from 'react';
import {Deck} from '@deck.gl/core';
import {DeckGL} from '@deck.gl/react';

export function App({layers, deckRef}: {layers: unknown[]; deckRef?: React.Ref<Deck>}) {
  const ownRef = useRef<Deck>(null);
  const pick = (x: number, y: number) => ownRef.current?.pickObject({x, y});
  console.log(Deck.VERSION, pick);
  return <DeckGL ref={deckRef ?? ownRef} layers={layers} />;
}
