import React from 'react';
import DeckGL from '@deck.gl/react';
import {Map} from 'react-map-gl/maplibre';

export function App({layers, viewState, mapProps}) {
  return (
    <>
      <DeckGL viewState={viewState} layers={layers}>
        <Map viewState={viewState} zoom={3} maxZoom={12} mapStyle="https://example.com/style.json" />
      </DeckGL>
      <DeckGL initialViewState={{longitude: 0, latitude: 0, zoom: 2}} layers={layers}>
        <Map {...mapProps} />
      </DeckGL>
    </>
  );
}
