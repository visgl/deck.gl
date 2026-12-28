// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import type {
  Color,
  OrbitView as DeckOrbitView,
  OrbitViewState,
  OrthographicView as DeckOrthographicView,
  OrthographicViewState,
  Position
} from '@deck.gl/core';
import {DeckGL} from '@deck.gl/react';
import {OrbitView, OrthographicView} from '@deck.gl/react/core';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {
  FullscreenWidget,
  GimbalWidget,
  ResetViewWidget,
  ScrollbarWidget,
  InfoWidget,
  ThemeWidget,
  ZoomWidget
} from '@deck.gl/react/widgets';
import {DarkTheme, LightTheme} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';

/** A point with a position and a color. */
type Point = {position: Position; color: Color};

/**
 * Creates random points in a 100-unit cube around the origin.
 * @param count The number of points.
 */
function generateData(count: number): Point[] {
  const result: Point[] = [];
  for (let i = 0; i < count; i++) {
    result.push({
      position: [Math.random() * 100 - 50, Math.random() * 100 - 50, Math.random() * 100 - 50],
      color: [Math.random() * 255, Math.random() * 255, Math.random() * 255]
    });
  }
  return result;
}

/** The orbit view's starting camera. */
const INITIAL_ORBIT_VIEW_STATE = {
  target: [0, 0, 0],
  rotationX: 45,
  rotationOrbit: 0,
  zoom: 0
} as const satisfies OrbitViewState;

/** The orthographic view's starting camera. */
const INITIAL_ORTHO_VIEW_STATE = {
  target: [0, 0, 0],
  zoom: 0
} as const satisfies OrthographicViewState;

/** The orthographic view's controller: panning stops at the edges of the data. */
const ORTHO_CONTROLLER = {
  maxBounds: [
    [-50, -50, -50],
    [50, 50, 50]
  ] as [[number, number, number], [number, number, number]]
};

/** 500 random points, created once. */
const DATA = generateData(500);

/** The same points in an orbit view and an orthographic view, with widgets for both. */
function App() {
  /** The camera of each view, by view id. */
  const [viewState, setViewState] = useState({
    'orbit-view': INITIAL_ORBIT_VIEW_STATE,
    'ortho-view': INITIAL_ORTHO_VIEW_STATE
  });
  /** Keeps the camera of the view that moved. */
  const onViewStateChange = useCallback(
    ({viewId, viewState}: {viewId: string; viewState: OrthographicViewState}) => {
      setViewState(curr => ({...curr, [viewId]: viewState}));
    },
    []
  );

  return (
    <DeckGL<[DeckOrbitView, DeckOrthographicView]>
      viewState={viewState}
      onViewStateChange={onViewStateChange}
    >
      <OrbitView id="orbit-view" x={0} width="50%" controller />
      <OrthographicView id="ortho-view" x="50%" width="50%" controller={ORTHO_CONTROLLER} />
      <ScatterplotLayer
        id="scatter"
        data={DATA}
        getPosition={d => d.position}
        getFillColor={d => d.color}
        getRadius={3}
        pickable
        autoHighlight
        billboard
      />
      <ZoomWidget />
      <GimbalWidget />
      <FullscreenWidget />
      <ResetViewWidget />
      <ThemeWidget darkModeTheme={DarkTheme} lightModeTheme={LightTheme} />
      <InfoWidget
        viewId="ortho-view"
        mode="hover"
        getTooltip={({object}) => (object ? 'point' : null)}
      />
      <ScrollbarWidget
        id="scrollbar-v"
        viewId="ortho-view"
        placement="bottom-right"
        orientation="vertical"
      />
      <ScrollbarWidget
        id="scrollbar-h"
        viewId="ortho-view"
        placement="bottom-right"
        orientation="horizontal"
      />
    </DeckGL>
  );
}

createRoot(document.body.appendChild(document.createElement('div'))).render(<App />);
