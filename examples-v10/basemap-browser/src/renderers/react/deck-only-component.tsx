// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback} from 'react';
import {DeckGL} from '@deck.gl/react';
import {GlobeView, MapView} from '@deck.gl/react/core';
import type {Config} from '../../types';
import {getBaseMapViewState} from '../../config';

type DeckOnlyComponentProps = {
  config: Config;
};

export default function DeckOnlyComponent({config}: DeckOnlyComponentProps) {
  const {
    initialViewState,
    layers,
    multiView,
    views,
    layerFilter,
    globe,
    useDevicePixels,
    onViewStateChange
  } = config;

  const handleViewStateChange = useCallback(
    ({viewState: vs}: {viewState: any}) => {
      // Only report view state if it has lat/lng (skip ortho view state changes)
      if (vs.latitude !== undefined && vs.longitude !== undefined) {
        onViewStateChange?.({
          latitude: vs.latitude,
          longitude: vs.longitude,
          zoom: vs.zoom,
          bearing: vs.bearing,
          pitch: vs.pitch
        });
      }
    },
    [onViewStateChange]
  );

  // For multi-view, use the mapbox view state as the main view
  const viewState = getBaseMapViewState(initialViewState);

  // The config's extra views follow the main view, which the JSX below adds.
  const extraViews = multiView && views ? views : undefined;

  return (
    <div style={{width: '100%', height: '100%', position: 'relative', background: '#1a1a2e'}}>
      <DeckGL
        width="100%"
        height="100%"
        initialViewState={multiView ? initialViewState : viewState}
        controller={true}
        // The renderers share one config, so its layers and views arrive as instances.
        layers={layers}
        views={extraViews}
        useDevicePixels={useDevicePixels}
        layerFilter={multiView ? layerFilter : undefined}
        onViewStateChange={handleViewStateChange}
      >
        {globe && <GlobeView id="globe" />}
        {/* For deck-only multi-view, add a main MapView since there's no basemap. Use 'mapbox'
            as ID to match the view state key in MultiViewState. */}
        {!globe && extraViews && <MapView id="mapbox" controller={true} />}
      </DeckGL>
    </div>
  );
}
