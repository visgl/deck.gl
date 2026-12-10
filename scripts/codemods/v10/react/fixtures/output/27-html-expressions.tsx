import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';

export function Controls({layers, children, renderControls}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <div className="panel">{children}</div>
        <div className="tools">{renderControls()}</div>
      </Html>
    </DeckGL>
  );
}

export function Label({layers}) {
  return (
    <DeckGL layers={layers}>
      <Html pointerEvents="none">
        <div className="label">{'Population'} {`2020`}</div>
      </Html>
    </DeckGL>
  );
}
