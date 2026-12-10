import React from 'react';
import {DeckGL} from '@deck.gl/react';

export function App({layers}) {
  const wrapperRef = React.useRef<any>(null);
  const pick = (x: number, y: number) => wrapperRef.current.deck.pickObject({x, y});
  return (
    <DeckGL
      ref={instance => {
        wrapperRef.current = {deck: instance};
      }}
      layers={layers}
      onClick={({x, y}) => pick(x, y)}
    />
  );
}
