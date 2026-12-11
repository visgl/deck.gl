import React, {useRef} from 'react';
import DeckGL, {DeckGLRef as R} from '@deck.gl/react';

export function App({layers}) {
  const deckRef = useRef<R>(null);
  return <DeckGL ref={deckRef} layers={layers} onClick={() => deckRef.current.deck.redraw()} />;
}
