import type {Deck} from '@deck.gl/core';

// Each function declares its own DeckGLRef in a way a syntax check misses
export function fromDestructuring({DeckGLRef}: {DeckGLRef: string}, ref: Deck) {
  return ref ? DeckGLRef.length : 0;
}

export function fromLoop(refs: Deck[]) {
  let count = 0;
  for (const DeckGLRef of refs) {
    count += DeckGLRef ? 1 : 0;
  }
  return count;
}

export function fromCatch(run: () => Deck) {
  try {
    return run();
  } catch (DeckGLRef) {
    return DeckGLRef;
  }
}

export function fromGeneric<DeckGLRef extends string>(value: DeckGLRef): DeckGLRef {
  return value;
}

// A property and a key with the name are not the type
export const labels = {DeckGLRef: 'ref'};
export const label = labels.DeckGLRef;
export type Refs = Record<string, Deck> & {DeckGLRef?: Deck};
