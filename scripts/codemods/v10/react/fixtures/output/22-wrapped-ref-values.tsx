import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {mergeRefs} from './refs';

export function App({layers, outerRef}) {
  const first = React.useRef<any>(null);
  const second = React.useRef<any>(null);
  const third = React.useRef<any>(null);
  const setThird = React.useCallback(instance => {
    third.current = instance;
  }, []);
  const redraw = () => {
    first.current.redraw();
    second.current?.redraw();
    third.current.redraw();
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
