import React, {useCallback, useRef, useState} from 'react';
import DeckGL from '@deck.gl/react';

export function Hook({layers}) {
  const deckRef = useRef<any>(null);
  const setRef = useCallback(instance => {
    deckRef.current = instance;
  }, []);
  const redraw = () => deckRef.current?.deck?.redraw();
  return <DeckGL ref={setRef} layers={layers} onClick={redraw} />;
}

export function Declared({layers}) {
  const deckRef = useRef<any>(null);
  function setRef(instance) {
    deckRef.current = instance;
  }
  return <DeckGL ref={setRef} layers={layers} onClick={() => deckRef.current.deck.redraw()} />;
}

export function InState({layers}) {
  const [wrapper, setWrapper] = useState<any>(null);
  return (
    <DeckGL ref={instance => setWrapper(instance)} layers={layers} onClick={() => wrapper.deck.redraw()} />
  );
}
