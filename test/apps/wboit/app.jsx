// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {DeckGL, createLayerComponent} from '@deck.gl/react';
import {LightingEffect} from '@deck.gl/react/core';
import {SolidPolygonLayer} from '@deck.gl/react/layers';
import {AmbientLight, DirectionalLight} from '@deck.gl/core';
import DeckWBOITLayer from './wboit-layer/wboit-layer';

/** JSX component for the app's `WBOITLayer`. */
const WBOITLayer = createLayerComponent(DeckWBOITLayer);

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  latitude: 37.78,
  longitude: -122.45,
  zoom: 12,
  bearing: 60,
  pitch: 60
};

/** Three extruded polygons that overlap on screen. */
const data = [
  {
    type: 'Feature',
    properties: {
      elevation: 1000,
      fillColor: [200, 0, 0]
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-122.48027965423081, 37.829867098561465, 2000],
          [-122.47809493799619, 37.81005779676214, 2000],
          [-122.47558250383605, 37.81012990109551, 2000],
          [-122.47793275748633, 37.83010787870729, 2000],
          [-122.48027965423081, 37.829867098561465, 2000]
        ]
      ]
    }
  },
  {
    type: 'Feature',
    properties: {
      elevation: 2500,
      fillColor: [200, 0, 0]
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-122.4807592721423, 37.83148659090809],
          [-122.48042337175899, 37.830085010427176],
          [-122.47769563278436, 37.83049279439961],
          [-122.47803148135057, 37.83189437487894],
          [-122.4807592721423, 37.83148659090809]
        ]
      ]
    }
  },
  {
    type: 'Feature',
    properties: {
      elevation: 2500,
      fillColor: [200, 0, 0]
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-122.47796926383656, 37.809650033000324],
          [-122.47796926383656, 37.80803536584605],
          [-122.47501561198487, 37.80803532897342],
          [-122.47501554739789, 37.80964999612554],
          [-122.47796926383656, 37.809650033000324]
        ]
      ]
    }
  }
];

/** White ambient light, for the flat and single-light modes. */
const AMBIENT_LIGHT = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1.0
});

/** The directional light of the single-light mode. */
const DIRECTIONAL_LIGHT = new DirectionalLight({
  color: [255, 255, 255],
  intensity: 1.0,
  direction: [1, 1, 0]
});

/** The lights of each light mode. With no lights, `LightingEffect` uses its defaults. */
const LIGHTS = {
  1: {},
  // Ambient Light only / Flat
  2: {light1: AMBIENT_LIGHT},
  // Single Directional
  3: {light1: AMBIENT_LIGHT, light2: DIRECTIONAL_LIGHT}
};

/** The material of each light mode. `true` is deck.gl's default material. */
const MATERIALS = {
  1: true,
  // Ambient Light only / Flat
  2: {
    ambient: 1.0,
    diffuse: 0.0,
    shininess: 32,
    specularColor: [255, 255, 255]
  },
  // Single Directional
  3: {
    ambient: 0.5,
    diffuse: 0.5,
    shininess: 32,
    specularColor: [255, 255, 255]
  }
};

/**
 * Translucent extruded polygons drawn with weighted, blended order-independent transparency, to
 * compare with `SolidPolygonLayer`. The buttons change the opacity, wireframe, lights and layer.
 */
export function App() {
  /** The current value of each setting the buttons change. */
  const [settings, setSettings] = useState({
    opacity: 0.5,
    wireframe: true,
    lightMode: 2,
    wboit: true
  });
  const {opacity, wireframe, lightMode, wboit} = settings;

  /** Props shared by both layers. */
  const options = {
    data,
    getPolygon: f => f.geometry.coordinates,
    getFillColor: f => f.properties.fillColor,
    getLineColor: () => [0, 0, 0, 255],
    getElevation: f => f.properties.elevation,
    pickable: false,
    extruded: true,
    opacity,
    wireframe,
    material: MATERIALS[lightMode]
  };

  /**
   * Renders a button that sets one setting, in bold while the setting has that value.
   * @param label The button's text.
   * @param name The setting to change.
   * @param value The value to set.
   */
  const mkButton = (label, name, value) => (
    <button
      style={{fontWeight: settings[name] === value ? 'bold' : 'normal'}}
      onClick={() => setSettings(current => ({...current, [name]: value}))}
    >
      {label}
    </button>
  );

  return (
    <>
      <DeckGL initialViewState={INITIAL_VIEW_STATE} controller={true}>
        <LightingEffect {...LIGHTS[lightMode]} />
        {wboit ? (
          <WBOITLayer id="WBOITLayer" {...options} />
        ) : (
          <SolidPolygonLayer id="SolidPolygonLayer" {...options} />
        )}
      </DeckGL>
      <div style={{position: 'fixed'}}>
        {mkButton('Opacity 25%', 'opacity', 0.25)}
        {mkButton('Opacity 50%', 'opacity', 0.5)}
        {mkButton('Opacity 75%', 'opacity', 0.75)}
        {mkButton('Opacity 100%', 'opacity', 1.0)}

        {mkButton('Wireframe ON', 'wireframe', true)}
        {mkButton('Wireframe OFF', 'wireframe', false)}

        {mkButton('Default Light', 'lightMode', 1)}
        {mkButton('Flat Light', 'lightMode', 2)}
        {mkButton('Single Light', 'lightMode', 3)}

        {mkButton('WBOITLayer', 'wboit', true)}
        {mkButton('SolidPolygonLayer', 'wboit', false)}
      </div>
    </>
  );
}
