// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {createRoot} from 'react-dom/client';
import {createLayerComponent, DeckGL} from '@deck.gl/react';
import {OrthographicView} from '@deck.gl/react/core';
import DeckBezierGraphLayer from './bezier-graph-layer';

import SAMPLE_GRAPH from './sample-graph.json';

/** JSX component for the example's custom layer. */
const BezierGraphLayer = createLayerComponent(DeckBezierGraphLayer);

const INITIAL_VIEW_STATE = {
  target: [0, 0, 0] as [number, number, number],
  zoom: 1
};

export default function App({data = SAMPLE_GRAPH}) {
  return (
    <DeckGL width="100%" height="100%" initialViewState={INITIAL_VIEW_STATE} controller={true}>
      <OrthographicView />
      <BezierGraphLayer data={data} />
    </DeckGL>
  );
}

/* global document */
const container = document.getElementById('app')!;
createRoot(container).render(<App />);
