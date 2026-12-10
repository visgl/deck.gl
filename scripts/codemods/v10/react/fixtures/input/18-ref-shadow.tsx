import React from 'react';
import DeckGL from '@deck.gl/react';
import type {DeckGLRef} from '@deck.gl/react';

export function App() {
  const ref = React.useRef<DeckGLRef>(null);
  return <DeckGL ref={ref} layers={[]} />;
}

export function describe() {
  // A local with the same name as the imported type
  const DeckGLRef = 'a label';
  return DeckGLRef.length;
}

export function Card() {
  type DeckGLRef = {title: string};
  const card: DeckGLRef = {title: 'card'};
  return card.title;
}
