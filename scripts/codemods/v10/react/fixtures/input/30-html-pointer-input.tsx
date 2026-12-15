import React from 'react';
import DeckGL from '@deck.gl/react';

export function Legend({layers}) {
  return (
    <DeckGL layers={layers}>
      <div className="legend" style={{maxHeight: 200, overflow: 'auto'}}>
        <ul>
          <li>One</li>
        </ul>
      </div>
    </DeckGL>
  );
}

export function Tooltip({layers}) {
  return (
    <DeckGL layers={layers}>
      <span title="Population in 2020">Population</span>
    </DeckGL>
  );
}

export function Focusable({layers}) {
  return (
    <DeckGL layers={layers}>
      <div tabIndex={0}>Focus me</div>
    </DeckGL>
  );
}

export function Clipped({layers}) {
  return (
    <DeckGL layers={layers}>
      <div style={{overflow: 'hidden'}}>Title</div>
    </DeckGL>
  );
}
