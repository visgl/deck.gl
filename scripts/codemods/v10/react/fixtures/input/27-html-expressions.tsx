import React from 'react';
import DeckGL from '@deck.gl/react';

export function Controls({layers, children, renderControls}) {
  return (
    <DeckGL layers={layers}>
      <div className="panel">{children}</div>
      <div className="tools">{renderControls()}</div>
    </DeckGL>
  );
}

export function Label({layers}) {
  return (
    <DeckGL layers={layers}>
      <div className="label">{'Population'} {`2020`}</div>
    </DeckGL>
  );
}
