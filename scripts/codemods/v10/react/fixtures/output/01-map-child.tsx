import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';
import {ScatterplotLayer} from '@deck.gl/layers';
import {Map} from 'react-map-gl/maplibre';

export function App({data}) {
  const layers = [new ScatterplotLayer({id: 'points', data})];
  return (
    <DeckGL initialViewState={{longitude: 0, latitude: 0, zoom: 2}} controller layers={layers}>
      <Html behind>
        {viewState => <Map
          mapStyle="https://example.com/style.json"
          {...viewState}
          interactive={false} />}
      </Html>
    </DeckGL>
  );
}
