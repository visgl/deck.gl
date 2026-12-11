import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';
import {Map} from 'react-map-gl/maplibre';

export function App({layers, viewState, mapProps}) {
  return (
    <>
      <DeckGL viewState={viewState} layers={layers}>
<Html behind>
          {viewState => <Map
            {...viewState}
            maxZoom={12}
            mapStyle="https://example.com/style.json"
            interactive={false} />}
        </Html>
</DeckGL>
      <DeckGL initialViewState={{longitude: 0, latitude: 0, zoom: 2}} layers={layers}>
<Html behind>
          {viewState => <Map {...viewState} {...mapProps} interactive={false} />}
        </Html>
</DeckGL>
    </>
  );
}
