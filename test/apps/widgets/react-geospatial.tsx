// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {PickingInfo} from '@deck.gl/core';
import {DataFilterExtension} from '@deck.gl/extensions';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/layers';
import {_WMSLayer as WMSLayer} from '@deck.gl/geo-layers';
import {DeckGL} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {
  CompassWidget,
  ZoomWidget,
  FullscreenWidget,
  ScreenshotWidget,
  ResetViewWidget,
  PopupWidget,
  IconWidget,
  ToggleWidget,
  SelectorWidget,
  _GeocoderWidget,
  _ScaleWidget,
  LoadingWidget,
  ThemeWidget,
  InfoWidget,
  ContextMenuWidget,
  _TimelineWidget,
  _StatsWidget,
  type InfoWidgetComponentProps
} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
const COUNTRIES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_admin_0_scale_rank.geojson'; //eslint-disable-line
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  latitude: 51.47,
  longitude: 0.45,
  zoom: 4,
  bearing: 0,
  pitch: 30
};

/**
 * Creates the app's layers.
 * @param filterRange The range of airport ranks to show.
 */
function getLayers(filterRange = [2, 9]) {
  return [
    new WMSLayer({
      data: 'https://ows.terrestris.de/osm/service',
      serviceType: 'wms',
      layers: ['OSM-WMS']
    }),
    new GeoJsonLayer({
      id: 'base-map',
      data: COUNTRIES,
      stroked: true,
      filled: true,
      lineWidthMinPixels: 2,
      opacity: 0.4,
      getLineColor: [60, 60, 60],
      getFillColor: [200, 200, 200]
    }),
    new GeoJsonLayer({
      id: 'airports',
      data: AIR_PORTS,
      filled: true,
      pointRadiusMinPixels: 2,
      pointRadiusScale: 2000,
      getPointRadius: f => 11 - f.properties.scalerank,
      getFillColor: [200, 0, 80, 180],
      pickable: true,
      autoHighlight: true,
      getFilterValue: f => f.properties.scalerank,
      filterRange,
      extensions: [new DataFilterExtension({filterSize: 1})]
    }),
    new ArcLayer({
      id: 'arcs',
      data: AIR_PORTS,
      dataTransform: (d: any) => d.features.filter(f => f.properties.scalerank < 4),
      getSourcePosition: f => [-0.4531566, 51.4709959],
      getTargetPosition: f => f.geometry.coordinates,
      getSourceColor: [0, 128, 200],
      getTargetColor: [200, 0, 80],
      getWidth: 1
    })
  ];
}

/** Shows an airport's name on hover, and its details on click. */
const getTooltip: InfoWidgetComponentProps['getTooltip'] = (info, widget) => {
  if (!info.object || info.layer?.id !== 'airports') {
    return null;
  }

  let text: string;
  switch (widget.props.mode) {
    case 'hover':
      text = `${info.object.properties.name} (${info.object.properties.abbrev})`;
      break;
    case 'click':
      text = `\
${info.object.properties.name} (${info.object.properties.abbrev})
${info.object.properties.type}
${info.object.properties.featureclass} (${info.object.properties.location})
`;
      break;
  }

  return {
    position: info.object.geometry.coordinates,
    text,
    style: {minWidth: '200px'}
  };
};

/** Creates the pin element that marks the popup's position. */
function createPin() {
  const div = document.createElement('div');
  Object.assign(div.style, {
    width: '32px',
    height: '32px',
    transform: 'translate(-50%,-24px)'
  });
  div.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 -960 960 960" fill="black"><path d="M360-440h80v-110h80v110h80v-190l-120-80-120 80v190Zm120 254q122-112 181-203.5T720-552q0-109-69.5-178.5T480-800q-101 0-170.5 69.5T240-552q0 71 59 162.5T480-186Zm0 106Q319-217 239.5-334.5T160-552q0-150 96.5-239T480-880q127 0 223.5 89T800-552q0 100-79.5 217.5T480-80Zm0-480Z"/></svg>';
  return div;
}

/** Every widget on a map, as components from `@deck.gl/react/widgets`. */
function App() {
  /** The layers, rebuilt when the timeline changes the filter range. */
  const [layers, setLayers] = useState(() => getLayers());
  /** The popup's marker element, created once. */
  const pinRef = useRef<HTMLElement | null>(null);

  if (!pinRef.current) {
    pinRef.current = createPin();
  }

  return (
    <DeckGL initialViewState={INITIAL_VIEW_STATE} controller>
      <MapView repeat />
      {layers.map(layer => (
        <deckLayer key={layer.id} layer={layer} />
      ))}
      <_GeocoderWidget geocoder="coordinates" _geolocation />
      <ZoomWidget />
      <CompassWidget />
      <FullscreenWidget />
      <ScreenshotWidget />
      <ResetViewWidget />
      <LoadingWidget />
      <_ScaleWidget placement="bottom-right" />
      <ThemeWidget />
      <ContextMenuWidget
        getMenuItems={(info: PickingInfo) => {
          const name = info.layer?.id === 'airports' && info.object?.properties.name;
          return (
            name && [
              {label: `Airport: ${name}`},
              {value: 'open', label: 'Open in new tab'},
              {value: 'favorite', label: 'Set as favorite'},
              {value: 'filter', label: 'Exclude from filter'}
            ]
          );
        }}
        onMenuItemSelected={console.log}
      />
      <InfoWidget mode="hover" getTooltip={getTooltip} arrow={10} offset={10} />
      <PopupWidget
        position={[-5, 52]}
        marker={{element: pinRef.current}}
        placement="top"
        offset={20}
        content="I'm here!"
        closeOnClickOutside
      />
      <_TimelineWidget
        timeRange={[2, 9]}
        step={1}
        playInterval={500}
        onTimeChange={time => setLayers(getLayers([2, time]))}
      />
      <_StatsWidget type="deck" />
      <IconWidget
        placement="top-right"
        label="Run!"
        icon='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" height="100%" viewBox="0 -960 960 960" width="100%" fill="currentColor"><path d="M520-40v-240l-84-80-40 176-276-56 16-80 192 40 64-324-72 28v136h-80v-188l158-68q35-15 51.5-19.5T480-720q21 0 39 11t29 29l40 64q26 42 70.5 69T760-520v80q-66 0-123.5-27.5T540-540l-24 120 84 80v300h-80Zm-36.5-723.5Q460-787 460-820t23.5-56.5Q507-900 540-900t56.5 23.5Q620-853 620-820t-23.5 56.5Q573-740 540-740t-56.5-23.5Z"/></svg>'
        onClick={() => console.log('Running...')}
      />
      <ToggleWidget
        placement="top-right"
        icon='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" height="100%" viewBox="0 -960 960 960" width="100%" fill="currentColor"><path d="m354-287 126-76 126 77-33-144 111-96-146-13-58-136-58 135-146 13 111 97-33 143ZM233-120l65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Zm247-350Z"/></svg>'
        onIcon='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" height="100%" viewBox="0 -960 960 960" width="100%" fill="currentColor"><path d="m233-120 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z"/></svg>'
        label="Favorite"
        onLabel="Cancel"
        onColor="skyblue"
        onChange={checked => console.log(checked ? 'faved' : 'unfaved')}
      />
      <SelectorWidget
        placement="top-right"
        initialValue="single"
        options={[
          {
            value: 'single',
            label: 'Single view',
            icon: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" /></svg>`
          },
          {
            value: 'split-horizontal',
            label: 'Split views horizontal',
            icon: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="7" stroke="currentColor" fill="none" stroke-width="2" /><rect x="4" y="13" width="16" height="7" stroke="currentColor" fill="none" stroke-width="2" /></svg>`
          },
          {
            value: 'split-vertical',
            label: 'Split views vertical',
            icon: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="16" stroke="currentColor" fill="none" stroke-width="2" /><rect x="13" y="4" width="7" height="16" stroke="currentColor" fill="none" stroke-width="2" /></svg>`
          }
        ]}
        onChange={console.log}
      />
    </DeckGL>
  );
}

createRoot(document.body.appendChild(document.createElement('div'))).render(<App />);
