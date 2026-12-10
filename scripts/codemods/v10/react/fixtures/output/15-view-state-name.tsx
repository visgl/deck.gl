import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';
import {Map} from 'react-map-gl/maplibre';

export function App({layers, viewState}) {
  return (
    <DeckGL layers={layers} viewState={viewState}>
      <Html behind>
        {deckViewState => <Map {...deckViewState} mapStyle={viewState.mapStyle} interactive={false} />}
      </Html>
    </DeckGL>
  );
}
