import React, {useRef} from 'react';
import {Deck} from '@deck.gl/core';
import DeckGL, {DeckGLRef} from '@deck.gl/react';

export function App({layers, deckRef}: {layers: unknown[]; deckRef?: React.Ref<DeckGLRef>}) {
  const ownRef = useRef<DeckGLRef>(null);
  const pick = (x: number, y: number) => ownRef.current?.deck?.pickObject({x, y});
  console.log(Deck.VERSION, pick);
  return <DeckGL ref={deckRef ?? ownRef} layers={layers} />;
}
