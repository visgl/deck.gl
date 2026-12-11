import React from 'react';
import DeckGL, {ZoomWidget, CompassWidget as Compass, useWidget} from '@deck.gl/react';
import type {DeckGLContextValue} from '@deck.gl/react';

export function App({layers}) {
  return (
    <DeckGL layers={layers}>
      <ZoomWidget />
      <Compass />
    </DeckGL>
  );
}
