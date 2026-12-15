import {useRef} from 'react';
import DeckGL from '@deck.gl/react';

export function App({layers}) {
  const deckRef = useRef<any>(null);
  const redraw = () => deckRef.current!.deck!.redraw();
  const pick = (x: number, y: number) => (deckRef.current as any).deck.pickObject({x, y});
  const canvas = () => {
    const {deck} = deckRef.current;
    return deck.getCanvas();
  };
  const size = () => {
    const current = deckRef.current;
    return current?.deck?.width;
  };
  const both = () => {
    const {deck, props} = deckRef.current;
    return [deck, props];
  };
  return <DeckGL ref={deckRef} layers={layers} onClick={() => [redraw, pick, canvas, size, both]} />;
}

export function Other() {
  // Not the ref of a DeckGL, so its `deck` stays
  const current = useRef<any>(null).current;
  return current.deck;
}
