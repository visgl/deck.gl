// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect} from 'react';
import {APIProvider, Map as GoogleMap, useMap} from '@vis.gl/react-google-maps';
import {DeckGL} from '@deck.gl/react/google-maps';
import type {Config, InitialViewState} from '../../types';
import {getBaseMapViewState} from '../../config';

/** Draws deck.gl on the enclosing Google map, which `DeckGL` takes through the `map` prop. */
function GoogleMapsDeckGL({
  layers,
  interleaved,
  useDevicePixels,
  onViewStateChange
}: {
  layers: any[];
  interleaved: boolean;
  useDevicePixels?: boolean | number;
  onViewStateChange?: (vs: InitialViewState) => void;
}) {
  const map = useMap();

  // Report camera changes
  useEffect(() => {
    if (!map || !onViewStateChange) {
      return undefined;
    }
    const listener = map.addListener('bounds_changed', () => {
      const center = map.getCenter();
      if (center) {
        onViewStateChange({
          latitude: center.lat(),
          longitude: center.lng(),
          zoom: map.getZoom() || 0,
          bearing: map.getHeading() || 0,
          pitch: map.getTilt() || 0
        });
      }
    });
    return () => google.maps.event.removeListener(listener);
  }, [map, onViewStateChange]);

  return (
    <DeckGL map={map} layers={layers} interleaved={interleaved} useDevicePixels={useDevicePixels} />
  );
}

type GoogleMapsComponentProps = {
  config: Config;
};

export default function GoogleMapsComponent({config}: GoogleMapsComponentProps) {
  // eslint-disable-next-line no-process-env
  const apiKey = process.env.GoogleMapsAPIKey!;
  // eslint-disable-next-line no-process-env
  const mapId = process.env.GoogleMapsMapId || 'DEMO_MAP_ID';

  const {initialViewState, layers, interleaved, useDevicePixels, onViewStateChange} = config;
  const viewState = getBaseMapViewState(initialViewState);

  return (
    <div style={{width: '100%', height: '100%'}}>
      <APIProvider apiKey={apiKey} version="weekly">
        <GoogleMap
          defaultCenter={{lat: viewState.latitude, lng: viewState.longitude}}
          defaultZoom={viewState.zoom}
          defaultHeading={viewState.bearing || 0}
          defaultTilt={viewState.pitch || 0}
          mapId={mapId}
          style={{width: '100%', height: '100%'}}
        >
          <GoogleMapsDeckGL
            layers={layers}
            interleaved={interleaved}
            useDevicePixels={useDevicePixels}
            onViewStateChange={onViewStateChange}
          />
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
