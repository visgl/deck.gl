// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  PostProcessEffect,
  LightingEffect,
  ShadowMapEffect,
  AmbientLight,
  DirectionalLight,
  GlobeView,
  _SunLight as SunLight
} from '@deck.gl/core';
import {zoomBlurEffect, vignetteEffect} from '@luma.gl/engine/effects';
import {hexagons, points} from 'deck.gl-test/data';

import {ScatterplotLayer, SolidPolygonLayer, ColumnLayer} from '@deck.gl/layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {MaskExtension} from '@deck.gl/extensions';

import {CubeGeometry} from '@luma.gl/engine';
import {polygons} from 'deck.gl-test/data';
import {describe, expect} from 'vitest';
import {runRenderTestSuite} from '../render-test-suite';
import {expandViewMatrix} from '../view-presets';
import type {TestCase} from '../deck-test-utils';

const cube = new CubeGeometry();

const groundPlane = {
  attributes: {
    positions: {
      size: 3,
      value: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0])
    },
    normals: {
      size: 3,
      value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
    }
  }
};

const MASK_POLYGON = [
  [-122.48, 37.75],
  [-122.43, 37.73],
  [-122.4, 37.76],
  [-122.41, 37.78],
  [-122.45, 37.79],
  [-122.48, 37.75]
];

// Coplanar ground tiles, one layer each. Tiles with a higher layer index must not shadow themselves.
const SHADOW_TILE_SIZE = 0.0008;
const shadowTileLayers = Array.from({length: 8}, (_, i) => {
  const x = -122.4 + ((i % 4) - 1.5) * SHADOW_TILE_SIZE;
  const y = 37.74 + (0.5 - Math.floor(i / 4)) * SHADOW_TILE_SIZE;
  const r = SHADOW_TILE_SIZE / 2;
  return new SolidPolygonLayer({
    id: `shadow-tile-${i}`,
    data: [
      [
        [x - r, y - r],
        [x + r, y - r],
        [x + r, y + r],
        [x - r, y + r]
      ]
    ],
    getPolygon: f => f,
    getFillColor: [200, 200, 200]
  });
});

/** Ground plane and a floating box in meter offsets, for the shadow cases. */
function makeShadowBoxScene(groundProps = {}) {
  return [
    new SimpleMeshLayer({
      id: 'ground',
      data: [0],
      mesh: groundPlane,
      sizeScale: 300,
      coordinateSystem: 'meter-offsets',
      coordinateOrigin: [-122.4, 37.74, 0],
      getPosition: d => [0, 0, 0],
      getColor: [200, 200, 200],
      ...groundProps
    }),
    new SimpleMeshLayer({
      id: 'box',
      data: [0],
      mesh: cube,
      sizeScale: 30,
      coordinateSystem: 'meter-offsets',
      coordinateOrigin: [-122.4, 37.74, 0],
      getPosition: d => [0, 0, 80],
      getColor: [230, 80, 60]
    })
  ];
}

/** View of {@link makeShadowBoxScene}. */
const SHADOW_BOX_VIEW_STATE = {
  latitude: 37.74,
  longitude: -122.4,
  zoom: 16,
  pitch: 45,
  bearing: 20
};

/** Red light from one side, green light from the other. Only the green light casts shadows. */
const redLight = new DirectionalLight({color: [255, 0, 0], direction: [-1, 0.5, -1]});
const greenLight = new DirectionalLight({
  color: [0, 255, 0],
  direction: [1, -0.5, -1],
  castShadows: true
});

/** Half-degree ground tiles over California, for the globe shadow case. */
const GLOBE_GROUND_TILES: number[][][] = [];
for (let lng = -126; lng < -114; lng += 0.5) {
  for (let lat = 33; lat < 41; lat += 0.5) {
    GLOBE_GROUND_TILES.push([
      [lng, lat],
      [lng + 0.5, lat],
      [lng + 0.5, lat + 0.5],
      [lng, lat + 0.5]
    ]);
  }
}

/** Five-degree ground tiles over the whole globe, for the wide globe shadow case. */
const WORLD_GROUND_TILES: number[][][] = [];
for (let lng = -180; lng < 180; lng += 5) {
  for (let lat = -85; lat < 85; lat += 5) {
    WORLD_GROUND_TILES.push([
      [lng, lat],
      [lng + 5, lat],
      [lng + 5, lat + 5],
      [lng, lat + 5]
    ]);
  }
}

/** A 3x3 grid of pillar positions over North America. */
const NORTH_AMERICA_PILLARS = [-115, -100, -85].flatMap(lng => [32, 42, 52].map(lat => [lng, lat]));

// Whole-globe mask case: a lng/lat quad over North America masking a 10-degree point grid
const WORLD_MASK_POLYGON = [
  [-130, 25],
  [-60, 25],
  [-60, 55],
  [-130, 55],
  [-130, 25]
];

const WORLD_GRID: number[][] = [];
for (let lng = -180; lng < 180; lng += 10) {
  for (let lat = -80; lat <= 80; lat += 10) {
    WORLD_GRID.push([lng, lat]);
  }
}

const testCases = [
  {
    name: 'shadow-effect',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({
          color: [255, 255, 255],
          intensity: 1.0
        }),
        dirLight: new DirectionalLight({
          color: [255, 255, 255],
          intensity: 1.0,
          direction: [-10, 2, -15],
          castShadows: true
        })
      })
    ],
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 30,
      bearing: 0,
      orthographic: true
    },
    layers: [
      new ColumnLayer({
        id: 'column-layer',
        data: hexagons,
        radius: 250,
        angle: Math.PI / 2,
        coverage: 1,
        extruded: true,
        pickable: true,
        getPosition: h => h.centroid,
        getFillColor: h => [48, 128, h.value * 255, 255],
        getElevation: h => h.value * 5000
      }),
      new SimpleMeshLayer({
        id: 'mesh-layer',
        data: points.slice(0, 50),
        mesh: cube,
        sizeScale: 150,
        shadowEnabled: false,
        getPosition: d => d.COORDINATES,
        getColor: [200, 200, 200],
        getTranslation: d => [0, 0, d.RACKS * 500],
        getOrientation: d => [45, 0, d.SPACES * 10]
      })
    ],
    goldenImage: './test/render/golden-images/shadow-effect.png'
  },
  {
    // A lit SimpleMeshLayer must not shadow itself: the ground receives only the box's shadow
    name: 'shadow-effect-simple-mesh',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({
          color: [255, 255, 255],
          intensity: 1.0
        }),
        dirLight: new DirectionalLight({
          color: [255, 255, 255],
          intensity: 1.0,
          direction: [1, -0.5, -1],
          castShadows: true
        })
      })
    ],
    viewState: {
      latitude: 37.74,
      longitude: -122.4,
      zoom: 16,
      pitch: 45,
      bearing: 20
    },
    layers: [
      new SimpleMeshLayer({
        id: 'ground',
        data: [0],
        mesh: groundPlane,
        sizeScale: 300,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: [-122.4, 37.74, 0],
        getPosition: d => [0, 0, 0],
        getColor: [200, 200, 200]
      }),
      new SimpleMeshLayer({
        id: 'box',
        data: [0],
        mesh: cube,
        sizeScale: 30,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: [-122.4, 37.74, 0],
        getPosition: d => [0, 0, 80],
        getColor: [230, 80, 60]
      })
    ],
    goldenImage: './test/render/golden-images/shadow-effect-simple-mesh.png'
  },
  {
    name: 'shadow-effect-layer-index',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({
          color: [255, 255, 255],
          intensity: 1.0
        }),
        dirLight: new DirectionalLight({
          color: [255, 255, 255],
          intensity: 1.0,
          direction: [1, -0.5, -1],
          castShadows: true
        })
      })
    ],
    viewState: {
      latitude: 37.74,
      longitude: -122.4,
      zoom: 17,
      pitch: 45,
      bearing: 0
    },
    layers: [
      ...shadowTileLayers,
      new SolidPolygonLayer({
        id: 'shadow-box',
        data: [
          [
            [-122.4003, 37.7397],
            [-122.3997, 37.7397],
            [-122.3997, 37.7403],
            [-122.4003, 37.7403]
          ]
        ],
        extruded: true,
        getPolygon: f => f,
        getElevation: 40,
        getFillColor: [230, 80, 60]
      })
    ],
    goldenImage: './test/render/golden-images/shadow-effect-layer-index.png'
  },
  {
    // The top of the viewport is above the horizon
    name: 'shadow-effect-high-pitch',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({
          color: [255, 255, 255],
          intensity: 1.0
        }),
        dirLight: new DirectionalLight({
          color: [255, 255, 255],
          intensity: 1.0,
          direction: [1, -1, -0.6],
          castShadows: true
        })
      })
    ],
    viewState: {
      latitude: 37.74,
      longitude: -122.4,
      zoom: 16,
      pitch: 80,
      bearing: 0
    },
    layers: [
      new SolidPolygonLayer({
        id: 'ground',
        data: [
          [
            [-122.434, 37.713],
            [-122.366, 37.713],
            [-122.366, 37.767],
            [-122.434, 37.767]
          ]
        ],
        getPolygon: f => f,
        getFillColor: [200, 200, 200]
      }),
      new SolidPolygonLayer({
        id: 'boxes',
        data: Array.from({length: 9}, (_, i) => {
          const x = -122.4032 + i * 0.0008;
          return [
            [x - 0.0002, 37.7398],
            [x + 0.0002, 37.7398],
            [x + 0.0002, 37.7402],
            [x - 0.0002, 37.7402]
          ];
        }),
        extruded: true,
        getPolygon: f => f,
        getElevation: 60,
        getFillColor: [230, 80, 60]
      })
    ],
    goldenImage: './test/render/golden-images/shadow-effect-high-pitch.png'
  },
  // Two lights in both orders. Only the green light casts, so its shadow keeps its direction.
  // Golden: one shadow on the ground, pointing away from the green light. Both orders match.
  // The tint also darkens the red light and the ambient term inside the shadow (RFC question 3).
  ...[
    {name: 'shadow-effect-two-lights', lights: {redLight, greenLight}},
    {name: 'shadow-effect-two-lights-swapped', lights: {greenLight, redLight}}
  ].map(({name, lights}) => ({
    name,
    effects: [new LightingEffect({ambientLight: new AmbientLight({intensity: 0.5}), ...lights})],
    viewState: SHADOW_BOX_VIEW_STATE,
    layers: makeShadowBoxScene({shadowEnabled: false}),
    goldenImage: './test/render/golden-images/shadow-effect-two-lights.png'
  })),
  {
    // Both lights cast. Each casting light contributes half of the occlusion.
    // Golden: two half-strength shadows, one on each side of the box, on an olive ground.
    name: 'shadow-effect-two-casting-lights',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.5}),
        redLight: new DirectionalLight({
          color: [255, 0, 0],
          direction: [-1, 0.5, -1],
          castShadows: true
        }),
        greenLight
      })
    ],
    viewState: SHADOW_BOX_VIEW_STATE,
    layers: makeShadowBoxScene({shadowEnabled: false}),
    goldenImage: './test/render/golden-images/shadow-effect-two-casting-lights.png'
  },
  {
    // Hexagon columns over San Francisco at 18:30 local time on 20 June.
    // Golden: long shadows reach east-southeast from each column across the ground.
    name: 'shadow-effect-sunlight-city',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 1}),
        sunLight: new SunLight({timestamp: Date.UTC(2021, 5, 21, 1, 30), castShadows: true})
      })
    ],
    viewState: {latitude: 37.755, longitude: -122.425, zoom: 12.6, pitch: 50, bearing: -30},
    layers: [
      new SolidPolygonLayer({
        id: 'ground',
        data: [
          [
            [-122.56, 37.68],
            [-122.32, 37.68],
            [-122.32, 37.84],
            [-122.56, 37.84]
          ]
        ],
        shadowEnabled: false,
        getPolygon: f => f,
        getFillColor: [220, 220, 220]
      }),
      new ColumnLayer({
        id: 'hexagons',
        data: hexagons,
        diskResolution: 6,
        radius: 300,
        coverage: 0.6,
        extruded: true,
        getPosition: h => h.centroid,
        getFillColor: h => [255, 200 - Math.sqrt(h.value) * 160, 80],
        getElevation: h => Math.sqrt(h.value) * 1200
      })
    ],
    goldenImage: './test/render/golden-images/shadow-effect-sunlight-city.png'
  },
  {
    // Nine 600 km pillars over North America on a whole-globe ground, sun at 22:00 UTC.
    // Golden: each pillar casts a soft shadow toward the east, starting at its base.
    name: 'shadow-effect-sunlight-globe-wide',
    views: [new GlobeView()],
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.4}),
        sunLight: new SunLight({timestamp: Date.UTC(2021, 5, 19, 22), castShadows: true})
      })
    ],
    viewState: {latitude: 40, longitude: -95, zoom: 2.6, pitch: 0, bearing: 0},
    layers: [
      new SolidPolygonLayer({
        id: 'ground',
        data: WORLD_GROUND_TILES,
        shadowEnabled: false,
        getPolygon: f => f,
        getFillColor: [200, 200, 200]
      }),
      new ColumnLayer({
        id: 'pillars',
        data: NORTH_AMERICA_PILLARS,
        radius: 120000,
        extruded: true,
        getPosition: d => d,
        getFillColor: [48, 128, 255, 255],
        getElevation: 600000
      })
    ],
    imageDiffOptions: {threshold: 0.97},
    goldenImage: './test/render/golden-images/shadow-effect-sunlight-globe-wide.png'
  },
  // A see-through ground that catches the box's shadow.
  // Golden: a red box and one dark shadow, on an empty background (transparent) or on a pale gray
  // ground (translucent). Both shadows are equally dark.
  ...[
    {name: 'shadow-effect-transparent-ground', getColor: [0, 0, 0, 0]},
    {name: 'shadow-effect-translucent-ground', getColor: [200, 200, 200, 128]}
  ].map(({name, getColor}) => ({
    name,
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 1}),
        dirLight: new DirectionalLight({direction: [1, -0.5, -1], castShadows: true})
      })
    ],
    viewState: SHADOW_BOX_VIEW_STATE,
    layers: makeShadowBoxScene({shadowEnabled: false, getColor}),
    goldenImage: `./test/render/golden-images/${name}.png`
  })),
  {
    // Padding moves the projection center off the canvas center.
    // Golden: the box and its shadow sit right of center; the shadow is not clipped.
    name: 'shadow-effect-off-center',
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 1}),
        dirLight: new DirectionalLight({direction: [1, -0.5, -1], castShadows: true})
      })
    ],
    viewState: {...SHADOW_BOX_VIEW_STATE, padding: {left: 400, top: 0, right: 0, bottom: 0}},
    layers: makeShadowBoxScene({shadowEnabled: false}),
    goldenImage: './test/render/golden-images/shadow-effect-off-center.png'
  },
  {
    // Evening sun over California at a globe zoom, below the switch to Web Mercator.
    // Golden: each pillar casts a long shadow toward the east-southeast, starting at its base.
    name: 'shadow-effect-sunlight-globe',
    views: [new GlobeView()],
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 1}),
        sunLight: new SunLight({timestamp: Date.UTC(2021, 5, 20, 2), castShadows: true})
      })
    ],
    viewState: {latitude: 37, longitude: -120, zoom: 6, pitch: 0, bearing: 0},
    layers: [
      new SolidPolygonLayer({
        // Small tiles follow the globe surface; one large quad would cut below it.
        id: 'ground',
        data: GLOBE_GROUND_TILES,
        shadowEnabled: false,
        getPolygon: f => f,
        getFillColor: [200, 200, 200]
      }),
      new ColumnLayer({
        id: 'pillars',
        data: [
          [-122, 38],
          [-120, 37],
          [-118, 36]
        ],
        radius: 20000,
        extruded: true,
        getPosition: d => d,
        getFillColor: [48, 128, 255, 255],
        getElevation: 100000
      })
    ],
    // The dithered edges of long penumbras differ slightly between backends.
    imageDiffOptions: {threshold: 0.97},
    goldenImage: './test/render/golden-images/shadow-effect-sunlight-globe.png'
  },
  {
    // Meter offsets in GlobeView, where common positions are absolute. The light is the
    // other box cases' [1, -0.5, -1] in east-north-up, turned into globe space at the origin.
    // Golden: a red box floats over a gray ground and casts one soft shadow down and to its right.
    name: 'shadow-effect-globe-meter-offsets',
    views: [new GlobeView()],
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 1}),
        dirLight: new DirectionalLight({direction: [-0.13, -1.1, -1.01], castShadows: true})
      })
    ],
    viewState: {...SHADOW_BOX_VIEW_STATE, zoom: 10, pitch: 30},
    layers: makeShadowBoxScene({shadowEnabled: false, sizeScale: 20000}).map(layer =>
      layer.id === 'box' ? layer.clone({sizeScale: 2000, getPosition: d => [0, 0, 5000]}) : layer
    ),
    goldenImage: './test/render/golden-images/shadow-effect-globe-meter-offsets.png'
  },
  // Mask polygons per fragment and points by their anchor in map/globe views.
  // Golden: green polygons and blue circles appear inside (or outside) the red mask.
  ...[true, false].flatMap(maskInverted =>
    expandViewMatrix(
      {
        name: `mask-effect${maskInverted ? '-inverted' : ''}`,
        layers: [
          new SolidPolygonLayer({
            id: 'mask-layer',
            operation: 'mask',
            data: [{polygon: MASK_POLYGON}],
            getFillColor: [255, 255, 255]
          }),
          new SolidPolygonLayer({
            id: 'polygon',
            data: polygons,
            getPolygon: f => f,
            getFillColor: [200, 0, 0]
          }),
          new SolidPolygonLayer({
            id: 'polygon-masked',
            maskId: 'mask-layer',
            maskInverted,
            extensions: [new MaskExtension()],
            data: polygons,
            getPolygon: f => f,
            getFillColor: [0, 200, 0]
          }),
          new ScatterplotLayer({
            id: 'points',
            maskId: 'mask-layer',
            maskInverted,
            extensions: [new MaskExtension()],
            data: points,
            getPosition: d => d.COORDINATES,
            getFillColor: d => [0, 0, 200],
            getRadius: d => d.SPACES,
            radiusScale: 30,
            radiusMinPixels: 1,
            radiusMaxPixels: 30
          })
        ],
        imageDiffOptions: {
          threshold: 0.985
        }
      },
      ['map', 'globe']
    )
  ),
  {
    // Most of the globe is visible. `resolution` subdivides the quad so its edges follow the parallels.
    // Golden: blue grid points appear only inside the translucent mask quad.
    name: 'mask-effect-globe-world',
    views: new GlobeView({resolution: 36}),
    viewState: {longitude: -100, latitude: 40, zoom: 0.5},
    layers: [
      new SolidPolygonLayer({
        id: 'world-mask-layer',
        operation: 'mask',
        data: [{polygon: WORLD_MASK_POLYGON}],
        getFillColor: [255, 255, 255]
      }),
      new SolidPolygonLayer({
        id: 'world-mask-outline',
        data: [{polygon: WORLD_MASK_POLYGON}],
        getFillColor: [200, 200, 200, 80]
      }),
      new ScatterplotLayer({
        id: 'world-grid',
        data: WORLD_GRID,
        getPosition: d => d,
        getFillColor: [200, 0, 0],
        getRadius: 2,
        radiusUnits: 'pixels'
      }),
      new ScatterplotLayer({
        id: 'world-grid-masked',
        maskId: 'world-mask-layer',
        extensions: [new MaskExtension()],
        data: WORLD_GRID,
        getPosition: d => d,
        getFillColor: [0, 0, 200],
        getRadius: 6,
        radiusUnits: 'pixels'
      })
    ],
    imageDiffOptions: {
      threshold: 0.985
    },
    goldenImage: './test/render/golden-images/mask-effect-globe-world.png'
  },

  {
    name: 'post-process-effects',
    effects: [
      new PostProcessEffect(zoomBlurEffect, {uniforms: {zoomBlur: {strength: 0.6}}}),
      new PostProcessEffect(vignetteEffect)
    ],
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new ScatterplotLayer({
        id: 'post-process-effects',
        data: points,
        getPosition: d => d.COORDINATES,
        getFillColor: d => [255, 128, 0],
        getRadius: d => d.SPACES,
        pickable: true,
        radiusScale: 30,
        radiusMinPixels: 1,
        radiusMaxPixels: 30
      })
    ],
    imageDiffOptions: {
      threshold: 0.985
    },
    goldenImage: './test/render/golden-images/post-process-effects.png'
  }
];

// The sampler and filter passes share a golden across both backends.
runRenderTestSuite(
  (testCases as TestCase[]).filter(testCase => testCase.name === 'post-process-effects'),
  'webgpu'
);

describe.each([
  'webgl'
  // 'webgpu'
] as const)('%s', deviceType => {
  runRenderTestSuite(testCases as TestCase[], deviceType);
});

// Golden: WebGPU masking matches the WebGL map and globe images.
describe('webgpu', () => {
  runRenderTestSuite(
    (testCases as TestCase[]).filter(testCase => testCase.name.startsWith('mask-effect')),
    'webgpu'
  );
});

// Golden: LightingEffect shadows on WebGPU match the WebGL images.
describe('webgpu', () => {
  runRenderTestSuite(
    (testCases as TestCase[]).filter(
      testCase =>
        testCase.name.startsWith('shadow-effect') &&
        // WebGPU lights SimpleMeshLayer in globe meter offsets darker, with or without shadows.
        testCase.name !== 'shadow-effect-globe-meter-offsets'
    ),
    'webgpu'
  );
});

const baseShadowTest = (testCases as TestCase[]).find(
  testCase => testCase.name === 'shadow-effect-simple-mesh'
)!;
runRenderTestSuite(
  [
    {
      ...baseShadowTest,
      name: 'cascaded-shadow-map',
      goldenImage: './test/render/golden-images/cascaded-shadow-map.png',
      layers: baseShadowTest.layers.map(layer =>
        layer instanceof SimpleMeshLayer
          ? layer.clone({shadowEnabled: layer.id !== 'ground', pickable: layer.id === 'box'})
          : layer
      ),
      onAfterRender: async ({deck, done}) => {
        try {
          const [x, y] = deck.getViewports()[0].project([-122.4, 37.74, 80]);
          const picked = await deck.pickObjectAsync({x, y});
          expect(picked?.layer?.id).toBe('box');
        } finally {
          done();
        }
      },
      effects: [
        new LightingEffect({
          ambientLight: new AmbientLight({intensity: 1}),
          directionalLight: new DirectionalLight({direction: [1, -0.5, -1], intensity: 1})
        }),
        new ShadowMapEffect({direction: [1, -0.5, -1]})
      ]
    }
  ],
  'webgpu'
);
