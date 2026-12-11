import React from 'react';
import DeckGL from '@deck.gl/react';
import type {DeckGLRef as Deck} from '@deck.gl/react';

export function App() {
  const ref = React.useRef<Deck>(null);
  return <DeckGL ref={ref} layers={[]} />;
}
