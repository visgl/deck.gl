import type {DeckGLRef} from '@deck.gl/react';

export function describe(DeckGLRef: {label: string}) {
  // `typeof` names the parameter, not the imported type
  const copy: typeof DeckGLRef = {label: DeckGLRef.label};
  return copy.label;
}

export type Handle = DeckGLRef;
export {type DeckGLRef};
