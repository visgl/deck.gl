import React from 'react';
import DeckGL from '@deck.gl/react';
import {mergeRefs} from './refs';

export function App({layers, outerRef}) {
  const first = React.useRef<any>(null);
  const second = React.useRef<any>(null);
  const third = React.useRef<any>(null);
  const setThird = React.useCallback(instance => {
    third.current = instance;
  }, []);
  const redraw = () => {
    first.current.deck.redraw();
    second.current?.deck.redraw();
    third.current.deck.redraw();
  };
  return (
    <>
      <DeckGL ref={first!} layers={layers} onClick={redraw} />
      <DeckGL ref={second as any} layers={layers} />
      <DeckGL
        ref={React.useCallback(instance => {
          third.current = instance;
        }, [])}
        layers={layers}
      />
      <DeckGL ref={mergeRefs(outerRef, setThird)} layers={layers} />
    </>
  );
}
