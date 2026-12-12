// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {_WMSLayer as WMSLayer} from '@deck.gl/react/geo-layers';
import type {_WMSLayer as DeckWMSLayer} from '@deck.gl/geo-layers';

import type {MapViewState} from '@deck.gl/core';
import type {BitmapLayerPickingInfo} from '@deck.gl/layers';
import type {ImageSourceMetadata} from '@loaders.gl/core/loader-utils';
import type {Device} from '@luma.gl/core';

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -122.4,
  latitude: 37.74,
  zoom: 9,
  pitch: 0,
  bearing: 0
};

const CONTROLLER = {
  dragRotate: false,
  touchRotate: false,
  maxPitch: 85,
  minZoom: 1,
  maxZoom: 20
};

const SAMPLE_SERVICE = {
  serviceUrl: 'https://ows.terrestris.de/osm/service',
  layers: ['OSM-WMS']
};

// const SAMPLE_SERVICE = {
//   serviceUrl: 'https://geo.weather.gc.ca/geomet',
//   layers: ['GDPS.ETA_TT'],
// };

export default function App({
  serviceUrl = SAMPLE_SERVICE.serviceUrl,
  layers = SAMPLE_SERVICE.layers,
  initialViewState = INITIAL_VIEW_STATE,
  onMetadataLoad = console.log, // eslint-disable-line
  onMetadataLoadError = console.error, // eslint-disable-line
  device
}: {
  serviceUrl?: string;
  layers?: string[];
  initialViewState?: MapViewState;
  onMetadataLoad?: (metadata: ImageSourceMetadata) => void;
  onMetadataLoadError?: (error: Error) => void;
  device?: Device;
}) {
  const [selection, setSelection] = useState<{
    x: number;
    y: number;
    featureInfo: string;
  } | null>(null);

  return (
    <>
      <DeckGL device={device} initialViewState={initialViewState} controller={CONTROLLER}>
        <WMSLayer
          data={serviceUrl}
          serviceType="wms"
          layers={layers}
          pickable={true}
          onMetadataLoad={onMetadataLoad}
          onMetadataLoadError={onMetadataLoadError}
          onClick={({bitmap, layer}: BitmapLayerPickingInfo) => {
            if (bitmap) {
              const x = bitmap.pixel[0];
              const y = bitmap.pixel[1];
              // The picked layer is this WMSLayer, which has no instance variable in JSX.
              // eslint-disable-next-line @typescript-eslint/no-floating-promises
              (layer as DeckWMSLayer).getFeatureInfoText(x, y).then(featureInfo => {
                setSelection({x, y, featureInfo});
              });
            }
          }}
        />
      </DeckGL>
      {selection && (
        <div
          className="selected-feature-info"
          style={{left: selection.x, top: selection.y}}
          onPointerLeave={() => setSelection(null)}
        >
          {selection.featureInfo}
        </div>
      )}
    </>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
