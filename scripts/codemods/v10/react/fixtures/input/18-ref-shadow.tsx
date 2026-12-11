import React from 'react';
import DeckGL from '@deck.gl/react';
import type {DeckGLRef} from '@deck.gl/react';

export function App() {
  const ref = React.useRef<DeckGLRef>(null);
  return <DeckGL ref={ref} layers={[]} />;
}

export function describe(ref: DeckGLRef) {
  // A variable with the same name as the imported type, which does not hide the type
  const DeckGLRef = 'a label';
  const deck: DeckGLRef = ref;
  return deck ? DeckGLRef.length : 0;
}

export function Card() {
  type DeckGLRef = {title: string};
  const card: DeckGLRef = {title: 'card'};
  return card.title;
}

export type {DeckGLRef};
