// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect} from 'react';
import {createRoot} from 'react-dom/client';

import {createLayerComponent, DeckGL, Html, useViewState} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {Tile2DLayer as DeckTile2DLayer} from '@deck.gl/proposals/layers';
import {BitmapLayer, PathLayer} from '@deck.gl/layers';
import {ZoomRange} from './zoom-range';

import type {Position, MapViewState} from '@deck.gl/core';
import type {Tile2DLayerPickingInfo} from '@deck.gl/proposals/layers';
import type {Device} from '@luma.gl/core';

/** Renders the OpenStreetMap tile layer as a React component. */
const Tile2DLayer = createLayerComponent(DeckTile2DLayer);

const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 47.65,
  longitude: 7,
  zoom: 4.5,
  maxZoom: 20,
  maxPitch: 89,
  bearing: 0
};

// Approximate bounding box of France [west, south, east, north]
const FRANCE_EXTENT = [-5.14, 41.33, 9.56, 51.09];

const COPYRIGHT_LICENSE_STYLE: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  bottom: 0,
  backgroundColor: 'hsla(0,0%,100%,.5)',
  padding: '0 5px',
  font: '12px/20px Helvetica Neue,Arial,Helvetica,sans-serif',
  // <Html> lets input through to the canvas; the link takes clicks
  pointerEvents: 'auto'
};

const LINK_STYLE: React.CSSProperties = {
  textDecoration: 'none',
  color: 'rgba(0,0,0,.75)',
  cursor: 'grab'
};

/** Reports the camera's zoom to the website's controls when it changes. */
function ZoomReporter({onZoomChange}: {onZoomChange?: (zoom: number) => void}) {
  const zoom = useViewState()?.zoom;
  useEffect(() => {
    if (zoom !== undefined) {
      onZoomChange?.(zoom);
    }
  }, [zoom, onZoomChange]);
  return null;
}

function getTooltip({tile}: Tile2DLayerPickingInfo) {
  if (tile) {
    const {x, y, z} = tile.index;
    return `tile: x: ${x}, y: ${y}, z: ${z}`;
  }
  return null;
}

export default function App({
  showBorder = false,
  onTilesLoad,
  onZoomChange,
  minZoom = 4,
  maxZoom = 7,
  visibleMinZoom,
  visibleMaxZoom = 7,
  zoomOffset = 0,
  useExtent = false,
  device
}: {
  showBorder?: boolean;
  onTilesLoad?: () => void;
  onZoomChange?: (zoom: number) => void;
  minZoom?: number;
  maxZoom?: number;
  visibleMinZoom?: number;
  visibleMaxZoom?: number;
  zoomOffset?: number;
  useExtent?: boolean;
  device?: Device;
}) {
  return (
    <DeckGL
      device={device}
      initialViewState={INITIAL_VIEW_STATE}
      controller={true}
      getTooltip={getTooltip}
    >
      <MapView repeat />
      <Tile2DLayer<ImageBitmap>
        id="tiles"
        // https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Tile_servers
        data={['https://tile.openstreetmap.org/{z}/{x}/{y}.png']}
        // Since these OSM tiles support HTTP/2, we can make many concurrent requests
        // and we aren't limited by the browser to a certain number per domain.
        maxRequests={20}
        pickable={true}
        onViewportLoad={onTilesLoad}
        autoHighlight={showBorder}
        highlightColor={[60, 60, 60, 40]}
        // https://wiki.openstreetmap.org/wiki/Zoom_levels
        minZoom={minZoom}
        maxZoom={maxZoom}
        tileSize={512}
        visibleMinZoom={visibleMinZoom}
        visibleMaxZoom={visibleMaxZoom}
        zoomOffset={zoomOffset}
        extent={useExtent ? FRANCE_EXTENT : undefined}
        renderSubLayers={props => {
          const [[west, south], [east, north]] = props.tile.boundingBox;
          const {data, ...otherProps} = props;

          return [
            new BitmapLayer(otherProps, {
              image: data,
              bounds: [west, south, east, north]
            }),
            showBorder &&
              new PathLayer<Position[]>({
                id: `${props.id}-border`,
                data: [
                  [
                    [west, north],
                    [west, south],
                    [east, south],
                    [east, north],
                    [west, north]
                  ]
                ],
                getPath: d => d,
                getColor: [255, 0, 0],
                widthMinPixels: 4
              })
          ];
        }}
      />
      <ZoomReporter onZoomChange={onZoomChange} />
      <Html>
        <ZoomRange
          minZoom={minZoom}
          maxZoom={maxZoom}
          visibleMinZoom={visibleMinZoom}
          visibleMaxZoom={visibleMaxZoom}
        />
      </Html>
      <Html>
        <div style={COPYRIGHT_LICENSE_STYLE}>
          {'© '}
          <a style={LINK_STYLE} href="http://www.openstreetmap.org/copyright" target="blank">
            OpenStreetMap contributors
          </a>
        </div>
      </Html>
    </DeckGL>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
