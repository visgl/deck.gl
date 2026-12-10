import React from 'react';
import {DeckGL, ScatterplotLayer, MapView, Html} from 'deck.gl';

export function App({data}) {
  return (
    <DeckGL>
      <MapView id="minimap">
        {({viewState}) => <span>{viewState.zoom}</span>}
      </MapView>
      <ScatterplotLayer id="points" data={data} />
      <Html pointerEvents="none">
        <div className="title">Title</div>
      </Html>
    </DeckGL>
  );
}
