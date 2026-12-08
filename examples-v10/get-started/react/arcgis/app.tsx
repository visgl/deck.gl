// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';

import {Map} from '@esri/react-arcgis';
import {loadArcGISModules} from '@deck.gl/arcgis';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/layers';

import type {Feature, FeatureCollection, Point} from 'geojson';

/** Airport labels and the scale rank used to size points and select routes. */
type AirportProperties = {name: string; abbrev: string; scalerank: number};
/** A point feature from the Natural Earth airport dataset. */
type Airport = Feature<Point, AirportProperties>;

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';
/** Loads the airport features shared by the point and route layers. */
const airports = fetch(AIR_PORTS).then(
  (response): Promise<FeatureCollection<Point, AirportProperties>> => response.json()
);
/** Selects airports with a scale rank below four for the route layer. */
const majorAirports = airports.then(({features}) =>
  features.filter(f => f.properties.scalerank < 4)
);

// A React wrapper around https://deck.gl/docs/api-reference/arcgis/deck-layer
/** Deck layer instance created by the asynchronously loaded ArcGIS integration. */
type ArcGISDeckLayer = InstanceType<Awaited<ReturnType<typeof loadArcGISModules>>['DeckLayer']>;
/** Deck properties and the host map supplied by the ArcGIS React wrapper. */
type OverlayProps = Pick<import('@deck.gl/core').DeckProps, 'layers' | 'getTooltip'> & {
  map?: {add(layer: ArcGISDeckLayer): void; remove(layer: ArcGISDeckLayer): void};
};

function DeckGLLayer(props: OverlayProps) {
  const [layer, setLayer] = useState<ArcGISDeckLayer | null>(null);

  useEffect(() => {
    let deckLayer: ArcGISDeckLayer;
    let active = true;
    loadArcGISModules([], {}).then(({DeckLayer}) => {
      if (!active) return;
      deckLayer = new DeckLayer({});
      setLayer(deckLayer);
      props.map?.add(deckLayer);
    });

    // clean up
    return () => {
      active = false;
      if (deckLayer) props.map?.remove(deckLayer);
    };
  }, [props.map]);

  if (layer) {
    layer.deck.set(props);
  }

  return null;
}

function App() {
  const layers = [
    new GeoJsonLayer<AirportProperties>({
      id: 'airports',
      data: airports,
      // Styles
      filled: true,
      pointRadiusMinPixels: 2,
      pointRadiusScale: 2000,
      getPointRadius: f => 11 - f.properties.scalerank,
      getFillColor: [200, 0, 80, 180],
      // Interactive props
      pickable: true,
      autoHighlight: true,
      onClick: info =>
        info.object &&
        // eslint-disable-next-line
        alert(`${info.object.properties.name} (${info.object.properties.abbrev})`)
    }),
    new ArcLayer<Airport>({
      id: 'arcs',
      data: majorAirports,
      // Styles
      getSourcePosition: f => [-0.4531566, 51.4709959], // London
      getTargetPosition: f => [f.geometry.coordinates[0], f.geometry.coordinates[1]],
      getSourceColor: [0, 128, 200],
      getTargetColor: [200, 0, 80],
      getWidth: 1
    })
  ];

  return (
    <Map
      mapProperties={{basemap: 'dark-gray-vector'}}
      viewProperties={{
        center: [0.119167, 52.205276],
        zoom: 5
      }}
    >
      <DeckGLLayer
        getTooltip={info => info.object && info.object.properties.name}
        layers={layers}
      />
    </Map>
  );
}

/* global document */
createRoot(document.getElementById('root')!).render(<App />);
