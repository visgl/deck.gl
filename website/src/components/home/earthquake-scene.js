// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, _GlobeView as GlobeView} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {SphereGeometry} from '@luma.gl/engine';
import {tableFromIPC} from 'apache-arrow';

/** Width of the still picture in pixels. The camera and the circles are in proportion to it. */
const pictureWidth = 1200;

/** Colors for each theme. */
const themes = {
  light: {sea: [200, 212, 230], land: [243, 245, 250], opacity: 0.75, stroked: true},
  dark: {sea: [36, 44, 82], land: [66, 80, 134], opacity: 0.55, stroked: false}
};

/** Draws earthquakes on a globe. The query picks the earthquakes. */
export async function createEarthquakeScene({container, dataUrl, dark, query, onReady, onCount}) {
  const [earthquakes, land] = await Promise.all([
    fetch(`${dataUrl}/earthquakes.arrow`).then(tableFromIPC),
    fetch(`${dataUrl}/land.json`).then(response => response.json())
  ]);
  const colors = themes[dark ? 'dark' : 'light'];
  const sphere = new SphereGeometry({radius: 6.3e6, nlat: 90, nlong: 180});
  let deck = null;
  let isReady = false;
  let center = {longitude: 152, latitude: 2};

  function getScale() {
    return container.clientWidth / pictureWidth;
  }

  function getViewState() {
    return {...center, zoom: 2.95 + Math.log2(getScale())};
  }

  function createLayers() {
    return [
      new SimpleMeshLayer({
        id: 'sea',
        data: [0],
        mesh: sphere,
        coordinateSystem: 'cartesian',
        getPosition: [0, 0, 0],
        getColor: colors.sea,
        material: false
      }),
      new GeoJsonLayer({id: 'land', data: land, stroked: false, getFillColor: colors.land}),
      new ScatterplotLayer({
        id: 'earthquakes',
        data: earthquakes,
        query,
        getPosition: {sql: 'FLOAT64x2(longitude, latitude)'},
        radiusUnits: 'pixels',
        radiusScale: getScale(),
        getRadius: {sql: 'SCALE_LINEAR(magnitude, DOMAIN(5, 9), RANGE(1, 40))'},
        getFillColor: {sql: "SCALE_COLOR(depth, DOMAIN(0, 150), PALETTE('ylorrd'))"},
        opacity: colors.opacity,
        stroked: colors.stroked,
        lineWidthUnits: 'pixels',
        getLineWidth: 0.5,
        getLineColor: [150, 70, 0, 120],
        parameters: {depthWriteEnabled: false},
        onDataLoad: table => onCount(table.numRows)
      })
    ];
  }

  function update() {
    deck?.setProps({viewState: getViewState(), layers: createLayers()});
  }

  deck = new Deck({
    parent: container,
    // A WebGPU canvas is not multisampled, which would leave the edge of the globe jagged.
    deviceProps: {type: 'webgl'},
    views: new GlobeView({
      resolution: 90,
      // The page keeps the wheel, pinches and vertical swipes.
      controller: {scrollZoom: false, doubleClickZoom: false, touchZoom: false}
    }),
    touchAction: 'pan-y',
    viewState: getViewState(),
    onViewStateChange: ({viewState}) => {
      center = {longitude: viewState.longitude, latitude: viewState.latitude};
      deck.setProps({viewState: getViewState()});
    },
    onResize: update,
    layers: createLayers(),
    onAfterRender: () => {
      if (!isReady && deck.props.layers.every(layer => layer.isLoaded)) {
        isReady = true;
        onReady();
      }
    }
  });

  return {
    setQuery(value) {
      query = value;
      update();
    },
    finalize() {
      deck.finalize();
    }
  };
}
