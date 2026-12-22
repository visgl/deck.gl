// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {LightingEffect, OrbitView} from '@deck.gl/react/core';
import {SolidPolygonLayer} from '@deck.gl/react/layers';
import {SimpleMeshLayer} from '@deck.gl/react/mesh-layers';
import {tableFromArrays} from 'apache-arrow';
import {DirectionalLight, AmbientLight} from '@deck.gl/core';

import {OBJLoader} from '@loaders.gl/scene/obj';

const MESH_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/mesh/minicooper.obj';

const INITIAL_VIEW_STATE = {
  target: [0, 0, 0] as [number, number, number],
  rotationX: 0,
  rotationOrbit: 0,
  orbitAxis: 'Y',
  fov: 30,
  zoom: 0
};

/** Builds one Arrow row per car in the sample grid. */
const SAMPLE_DATA = (([xCount, yCount]: [number, number], spacing: number) => {
  const columns: Record<'x' | 'y' | 'red' | 'blue' | 'yaw', number[]> = {
    x: [],
    y: [],
    red: [],
    blue: [],
    yaw: []
  };
  for (let i = 0; i < xCount; i++) {
    for (let j = 0; j < yCount; j++) {
      columns.x.push((i - (xCount - 1) / 2) * spacing);
      columns.y.push((j - (yCount - 1) / 2) * spacing);
      columns.red.push(i / (xCount - 1));
      columns.blue.push(j / (yCount - 1));
      columns.yaw.push((i / (xCount - 1)) * 60 - 30);
    }
  }
  return tableFromArrays(columns);
})([10, 10], 120);

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1.0
});

const dirLight = new DirectionalLight({
  color: [255, 255, 255],
  intensity: 1.0,
  direction: [-10, -2, -15],
  castShadows: true
});

const background = [
  [
    [-1000.0, -1000.0, -40],
    [1000.0, -1000.0, -40],
    [1000.0, 1000.0, -40],
    [-1000.0, 1000.0, -40]
  ]
];

/** Inputs supplied when embedding the example. */
type AppProps = {device?: Device};

export default function App({device}: AppProps) {
  const isWebGPU = device?.type === 'webgpu';
  return (
    <DeckGL device={device} initialViewState={INITIAL_VIEW_STATE} controller={true}>
      <OrbitView near={0.1} far={2} />
      {!isWebGPU && <LightingEffect ambientLight={ambientLight} dirLight={dirLight} />}
      <SimpleMeshLayer
        id="mini-coopers"
        data={SAMPLE_DATA}
        loaders={[OBJLoader]}
        mesh={MESH_URL}
        loadOptions={{obj: {shape: 'mesh'}}}
        coordinateSystem="cartesian"
        getPosition={{sql: 'ARRAY[x, y]'}}
        getColor={{sql: 'RGBA8(red, 0.5, blue, 1)'}}
        getOrientation={{sql: 'ARRAY_FLOAT32(yaw, 0, -90)'}}
      />
      {/* only needed when using shadows - a plane for shadows to drop on */}
      <SolidPolygonLayer
        id="background"
        data={background}
        extruded={false}
        coordinateSystem="cartesian"
        getPolygon={f => f}
        getFillColor={[0, 0, 0, 0]}
      />
    </DeckGL>
  );
}

export function renderToDOM(container: HTMLElement) {
  createRoot(container).render(<App />);
}
