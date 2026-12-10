import React from 'react';
import DeckGL from '@deck.gl/react';
import {Map} from 'react-map-gl/maplibre';

export function App({layers, viewState}) {
  return (
    <DeckGL layers={layers} viewState={viewState}>
      <Map mapStyle={viewState.mapStyle} />
    </DeckGL>
  );
}
