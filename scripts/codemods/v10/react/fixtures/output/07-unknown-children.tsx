import React from 'react';
import {DeckGL, Html} from '@deck.gl/react';
import * as layers from '@deck.gl/layers';
import {CompositeLayer} from '@deck.gl/core';
import {EditableGeoJsonLayer} from '@deck.gl-community/editable-layers';
import {Legend} from './legend';

class MyLayer extends CompositeLayer {}

export function App({data}) {
  return (
    <DeckGL>
      <MyLayer id="mine" data={data} />
      <EditableGeoJsonLayer id="edit" data={data} />
      <layers.ScatterplotLayer id="points" data={data} />
      <Legend />
      <>
        <span>fragment</span>
      </>
      <Html pointerEvents="none">
        <div className="title">Title</div>
        text
      </Html>
    </DeckGL>
  );
}
