import React from 'react';
import {DeckGL, useWidget} from '@deck.gl/react';
import type {DeckGLContextValue} from '@deck.gl/react';

import {ZoomWidget, CompassWidget as Compass} from '@deck.gl/react/widgets';

export function App({layers}) {
  return (
    <DeckGL layers={layers}>
      <ZoomWidget />
      <Compass />
    </DeckGL>
  );
}
