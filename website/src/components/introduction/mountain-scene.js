// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {AmbientLight, Deck, DirectionalLight, LightingEffect, OrbitView} from '@deck.gl/core';
import {TerrainLayer} from '@deck.gl/geo-layers';
import {GeoJsonLayer, PathLayer, ScatterplotLayer} from '@deck.gl/layers';

// The scene is in meters. The origin is the center of the map at the bottom of the ground.
/** How far one layer rises above the next one when they are fully apart. */
const LAYER_SPACING = 11000;
/** Heights at which the names point to each layer, from top to bottom. */
const NAME_HEIGHTS = [900, 900, 900, -1500];
/** Where each layer goes when they are apart, from top to bottom. The ground stays in place. */
const LAYER_LEVELS = [2, 1, 0, -0.8];
/** Height at the middle of the picture when the layers are fully apart. */
const CENTER_HEIGHT = 7600;
/** Width of the map from corner to corner, with room for the perspective. */
const MAP_WIDTH = 32000;
/** Space on the right for the names, in pixels. */
const NAME_WIDTH = 160;

/** Camera angles at the start, which match the still picture. */
const FIRST_ROTATION = {rotationX: 24, rotationOrbit: -28};

/** Direction of the sunlight at the start. */
const SUN_DIRECTION = [1.2, -0.6, -1];

/** Decodes heights that are stored as whole meters. */
const ELEVATION_DECODER = {rScaler: 256, gScaler: 1, bScaler: 0, offset: 0};

/** Colors for each theme. */
const THEMES = {
  light: {
    ground: [150, 165, 200],
    trails: [214, 92, 0],
    glaciers: [40, 150, 215],
    glacierEdges: [255, 255, 255],
    depths: [
      [255, 176, 32],
      [255, 128, 50],
      [214, 40, 90],
      [120, 40, 160]
    ]
  },
  dark: {
    ground: [70, 84, 146],
    trails: [255, 179, 87],
    glaciers: [120, 215, 255],
    glacierEdges: [225, 248, 255],
    depths: [
      [255, 226, 120],
      [255, 128, 50],
      [214, 40, 90],
      [150, 70, 200]
    ]
  }
};

/** Returns the color for a depth in kilometers, from 3 km above sea level to 3 km below it. */
function getDepthColor(depth, colors) {
  const position = Math.max(0, Math.min(colors.length - 1.001, (depth + 3) / 2));
  const index = Math.floor(position);
  return colors[index].map(
    (value, channel) => value + (colors[index + 1][channel] - value) * (position - index)
  );
}

/** Moves a layer up. */
function getModelMatrix(height) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, height, 1];
}

/**
 * Draws the layers of a Mount Rainier map, which can be turned and pulled apart.
 * `onMove` receives the screen position where the name of each layer should point.
 */
export function createMountainScene({container, data, dataUrl, dark, onMove, onTurn, onReady}) {
  const colors = THEMES[dark ? 'dark' : 'light'];
  const {bounds, glaciers, trails, quakes} = data;
  const corners = [
    [bounds[0], bounds[1]],
    [bounds[2], bounds[1]],
    [bounds[2], bounds[3]],
    [bounds[0], bounds[3]]
  ];
  let spread = 1;
  let isReady = false;
  let deck = null;

  /** Creates the ground at a height. */
  function createGround(id, height, props) {
    return new TerrainLayer({
      id,
      elevationData: `${dataUrl}/elevation.png`,
      elevationDecoder: ELEVATION_DECODER,
      bounds,
      meshMaxError: 8,
      modelMatrix: getModelMatrix(height),
      ...props
    });
  }

  /** Draws see-through ground. Its depth goes first, so that only the nearest surface shows. */
  function createGhostGround(id, height) {
    // Hides the see-through ground when it is on top of the real ground.
    const visible = height > 200;
    const material = {ambient: 0.6, diffuse: 0.45, shininess: 10, specularColor: [0, 0, 0]};
    return [
      createGround(`${id}-depth`, height, {visible, opacity: 0, material: false}),
      createGround(id, height, {
        visible,
        color: colors.ground,
        opacity: 0.5,
        material,
        parameters: {depthCompare: 'less-equal'}
      })
    ];
  }

  /** Creates the layers: 0 is the finished map and 1 is fully apart. */
  function createLayers(amount) {
    const [trailsHeight, glaciersHeight, , quakesHeight] = LAYER_LEVELS.map(
      level => level * LAYER_SPACING * amount
    );
    return [
      new ScatterplotLayer({
        id: 'earthquakes',
        data: quakes,
        modelMatrix: getModelMatrix(quakesHeight),
        billboard: true,
        getPosition: d => d.position,
        getRadius: d => 25 * 2 ** (d.magnitude + 0.5),
        radiusMinPixels: 1.25,
        getFillColor: d => [...getDepthColor(d.depth, colors.depths), 190]
      }),
      createGround('ground', 0, {
        texture: `${dataUrl}/satellite.webp`,
        material: {ambient: 0.65, diffuse: 0.4, shininess: 10, specularColor: [0, 0, 0]}
      }),
      createGhostGround('glaciers-ground', glaciersHeight),
      new GeoJsonLayer({
        id: 'glaciers',
        data: glaciers,
        modelMatrix: getModelMatrix(glaciersHeight),
        // The fill is cut into tiles that follow the ground, so only the separate outlines are drawn.
        getLineWidth: d => (d.geometry.type === 'MultiPolygon' ? 0 : 30),
        getFillColor: colors.glaciers,
        getLineColor: d => [...colors.glacierEdges, d.geometry.type === 'MultiPolygon' ? 0 : 255]
      }),
      createGhostGround('trails-ground', trailsHeight),
      new PathLayer({
        id: 'trails',
        data: trails,
        modelMatrix: getModelMatrix(trailsHeight),
        getPath: d => d,
        getWidth: 110,
        widthMinPixels: 1.5,
        getColor: colors.trails,
        jointRounded: true,
        capRounded: true
      })
    ];
  }

  /** Finds the right edge of each layer. It slides from corner to corner as the map turns. */
  function reportMove() {
    const viewport = deck?.getViewports()[0];
    if (!viewport) {
      return;
    }
    onMove(
      NAME_HEIGHTS.map((nameHeight, index) => {
        const height = nameHeight + LAYER_LEVELS[index] * LAYER_SPACING * spread;
        const points = corners.map(corner => viewport.project([...corner, height]));
        const right = Math.max(...points.map(point => point[0]));
        const weights = points.map(point => Math.exp((point[0] - right) / 12));
        const total = weights.reduce((sum, weight) => sum + weight, 0);
        return [0, 1].map(
          axis => points.reduce((sum, point, i) => sum + point[axis] * weights[i], 0) / total
        );
      })
    );
  }

  let rotation = FIRST_ROTATION;

  /** Lights the scene from the left of the camera, so that every side has the same contrast. */
  function createLighting() {
    const angle = ((FIRST_ROTATION.rotationOrbit - rotation.rotationOrbit) * Math.PI) / 180;
    const [x, y, z] = SUN_DIRECTION;
    const direction = [
      x * Math.cos(angle) - y * Math.sin(angle),
      x * Math.sin(angle) + y * Math.cos(angle),
      z
    ];
    return new LightingEffect({
      ambient: new AmbientLight({intensity: 1}),
      sun: new DirectionalLight({direction, intensity: 2})
    });
  }

  /** Fits the map in the space beside the names. */
  function getViewState() {
    return {
      ...rotation,
      target: [0, 0, 1000 + (CENTER_HEIGHT - 1000) * spread],
      zoom: Math.log2((container.clientWidth - NAME_WIDTH) / MAP_WIDTH),
      minRotationX: 10,
      maxRotationX: 70
    };
  }

  deck = new Deck({
    parent: container,
    // A WebGPU canvas is not multisampled, which would leave the edges of the ground jagged.
    deviceProps: {type: 'webgl'},
    views: new OrbitView({
      orbitAxis: 'Z',
      padding: {right: NAME_WIDTH},
      fovy: 20,
      // The page keeps the wheel, pinches and vertical swipes.
      controller: {
        scrollZoom: false,
        doubleClickZoom: false,
        touchZoom: false,
        dragPan: false,
        inertia: 400
      }
    }),
    touchAction: 'pan-y pinch-zoom',
    viewState: getViewState(),
    onViewStateChange: ({viewState}) => {
      onTurn();
      const {rotationX, rotationOrbit} = viewState;
      rotation = {rotationX, rotationOrbit};
      deck.setProps({viewState: getViewState(), effects: [createLighting()]});
    },
    onResize: () => deck?.setProps({viewState: getViewState()}),
    getCursor: ({isDragging}) => (isDragging ? 'grabbing' : 'grab'),
    effects: [createLighting()],
    layers: createLayers(spread),
    onAfterRender: () => {
      reportMove();
      if (!isReady && deck.props.layers.flat().every(layer => layer.isLoaded)) {
        isReady = true;
        onReady();
      }
    }
  });

  return {
    /** Pulls the layers apart: 0 is the finished map and 1 is fully apart. */
    setSpread(value) {
      spread = value;
      deck.setProps({layers: createLayers(value), viewState: getViewState()});
    },
    /** Turns the map from its first position by an angle in degrees. */
    setTurn(angle) {
      rotation = {...FIRST_ROTATION, rotationOrbit: FIRST_ROTATION.rotationOrbit + angle};
      deck.setProps({viewState: getViewState(), effects: [createLighting()]});
    },
    /** Removes the scene. */
    finalize() {
      deck.finalize();
    }
  };
}
