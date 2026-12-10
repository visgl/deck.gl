import type {Deck} from '@deck.gl/core';

export function describe(DeckGLRef: {label: string}) {
  // `typeof` names the parameter, not the imported type
  const copy: typeof DeckGLRef = {label: DeckGLRef.label};
  return copy.label;
}

export type Handle = Deck;
export {type Deck as DeckGLRef};
