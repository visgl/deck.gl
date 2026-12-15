import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';

export function Legend({layers}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <div className="legend" style={{maxHeight: 200, overflow: 'auto'}}>
          <ul>
            <li>One</li>
          </ul>
        </div>
      </Html>
    </DeckGL>
  );
}

export function Tooltip({layers}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <span title="Population in 2020">Population</span>
      </Html>
    </DeckGL>
  );
}

export function Focusable({layers}) {
  return (
    <DeckGL layers={layers}>
      <Html>
        <div tabIndex={0}>Focus me</div>
      </Html>
    </DeckGL>
  );
}

export function Clipped({layers}) {
  return (
    <DeckGL layers={layers}>
      <Html pointerEvents="none">
        <div style={{overflow: 'hidden'}}>Title</div>
      </Html>
    </DeckGL>
  );
}
