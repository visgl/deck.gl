import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {ScatterplotLayer} from '@deck.gl/layers';
import Map from 'react-map-gl/maplibre';
import {MapView} from '@deck.gl/react/core';

export function App({data, showLegend}) {
  const layer = new ScatterplotLayer({id: 'points', data});
  return (
    <DeckGL layers={[layer]}>
      <MapView id="minimap">
        <Map mapStyle="https://example.com/style.json" />
      </MapView>
      <ScatterplotLayer id="more" data={data} />
      {showLegend && <div>Legend</div>}
      {({viewState}) => <span>{viewState.zoom}</span>}
    </DeckGL>
  );
}
