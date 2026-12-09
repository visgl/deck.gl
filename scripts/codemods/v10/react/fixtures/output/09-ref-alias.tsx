import React, {useRef} from 'react';
import {DeckGL} from '@deck.gl/react';

import type {Deck as R} from '@deck.gl/core';

export function App({layers}) {
  const deckRef = useRef<R>(null);
  return <DeckGL ref={deckRef} layers={layers} onClick={() => deckRef.current.redraw()} />;
}
