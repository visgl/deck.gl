import React from 'react';
import {DeckGL, ScatterplotLayer, MapView} from 'deck.gl';

export function App({data}) {
  return (
    <DeckGL>
      <MapView id="minimap">
        {({viewState}) => <span>{viewState.zoom}</span>}
      </MapView>
      <ScatterplotLayer id="points" data={data} />
      <div className="title">Title</div>
    </DeckGL>
  );
}
