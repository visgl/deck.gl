// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useMemo, useRef, useState} from 'react';
import CodeBlock from '@theme/CodeBlock';
import {useColorMode} from '@docusaurus/theme-common';

import {DeckGL} from '@deck.gl/react';
import {
  LightingEffect,
  AmbientLight,
  DirectionalLight,
  PointLight,
  OrbitView,
  _CameraLight as CameraLight,
  _SunLight as SunLight
} from '@deck.gl/core';
import {ColumnLayer, PointCloudLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {CubeGeometry, SphereGeometry} from '@luma.gl/engine';
import {ResetViewWidget, DarkGlassTheme, LightGlassTheme} from '@deck.gl/widgets';

/** Size of the demo canvas. */
const DEMO_STYLE = {position: 'relative', width: '100%', height: '50vh', minHeight: 360};

/** Layout of the row of controls under the canvas. */
const CONTROLS_STYLE = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px 32px',
  padding: '12px 0',
  fontSize: 13
};

/** Layout of one labelled control. */
const ROW_STYLE = {display: 'inline-flex', alignItems: 'center', gap: 8};

/** Media query for visitors who asked for less motion; the sun does not move on its own. */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** The scene is drawn in meters around this point, in San Francisco. */
const ORIGIN = [-122.42, 37.77];
/** San Francisco is 7 hours behind UTC in June. */
const UTC_OFFSET_HOURS = -7;

/** Shared props of the layers, which draw in meters around {@link ORIGIN}. */
const LAYER_PROPS = {coordinateSystem: 'meter-offsets', coordinateOrigin: ORIGIN};

/** Camera that the demo starts from, looking north-northwest over the scene. */
const INITIAL_VIEW_STATE = {
  longitude: ORIGIN[0],
  latitude: ORIGIN[1],
  zoom: 15.6,
  pitch: 50,
  bearing: -20,
  maxPitch: 80
};

/** Half the width of the square ground, in meters. */
const GROUND_SIZE = 300;
/** Ground square that receives the shadows. */
const GROUND = [
  [-GROUND_SIZE, -GROUND_SIZE],
  [GROUND_SIZE, -GROUND_SIZE],
  [GROUND_SIZE, GROUND_SIZE],
  [-GROUND_SIZE, GROUND_SIZE]
];

/** A 5x5 grid of pillars with heights from 20 to 120 meters. */
const PILLARS = Array.from({length: 25}, (_, i) => {
  const x = ((i % 5) - 2) * 90;
  const y = (Math.floor(i / 5) - 2) * 90;
  // A fixed pattern of heights, so the scene is the same on every visit
  const height = 20 + ((i * 37) % 100);
  return {position: [x, y], height};
});

/** Mesh of the floating cube. */
const CUBE = new CubeGeometry();

/** Default shadow tint alpha of `LightingEffect`. */
const DEFAULT_SHADOW_ALPHA = Math.round((200 / 255) * 100) / 100;

/**
 * Returns the timestamp of `hour` local time in San Francisco on 20 June 2024.
 * @param hour Hour of the day, with fractions for minutes
 */
function getTimestamp(hour) {
  return Date.UTC(2024, 5, 20) + (hour - UTC_OFFSET_HOURS) * 3600 * 1000;
}

/**
 * Formats a fractional hour as `hh:mm`.
 * @param hour Hour of the day, with fractions for minutes
 */
function formatHour(hour) {
  const hours = Math.floor(hour);
  const minutes = Math.round((hour - hours) * 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Returns the lights of the demo.
 * @param settings Current control values
 */
function getLights({hour, warmCasts, coolCasts}) {
  return {
    ambient: new AmbientLight({intensity: 0.6}),
    sun: new SunLight({timestamp: getTimestamp(hour), intensity: 1, castShadows: true}),
    warm: new DirectionalLight({
      color: [255, 190, 130],
      intensity: 0.4,
      direction: [-1, -1, -1],
      castShadows: warmCasts
    }),
    cool: new DirectionalLight({
      color: [130, 170, 255],
      intensity: 0.4,
      direction: [1, -1, -0.8],
      castShadows: coolCasts
    })
  };
}

/**
 * Returns the code shown under the demo for the current control values.
 * @param settings Current control values
 */
function getShadowCode({hour, warmCasts, coolCasts, shadowAlpha, cubeShadowEnabled}) {
  const time = new Date(getTimestamp(hour));
  const utcDate = [time.getUTCDate(), time.getUTCHours(), time.getUTCMinutes()].join(', ');
  return `import {
  LightingEffect,
  AmbientLight,
  DirectionalLight,
  _SunLight as SunLight
} from '@deck.gl/core';
import {ColumnLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {CubeGeometry} from '@luma.gl/engine';

const lightingEffect = new LightingEffect({
  ambient: new AmbientLight({intensity: 0.6}),
  // ${formatHour(hour)} in San Francisco
  sun: new SunLight({timestamp: Date.UTC(2024, 5, ${utcDate}), castShadows: true}),
  warm: new DirectionalLight({
    color: [255, 190, 130],
    intensity: 0.4,
    direction: [-1, -1, -1],
    castShadows: ${warmCasts}
  }),
  cool: new DirectionalLight({
    color: [130, 170, 255],
    intensity: 0.4,
    direction: [1, -1, -0.8],
    castShadows: ${coolCasts}
  })
});
// A field, not a constructor option
lightingEffect.shadowColor = [0, 0, 0, ${shadowAlpha}];

const layerProps = {coordinateSystem: 'meter-offsets', coordinateOrigin: [-122.42, 37.77]};

const deckProps = {
  effects: [lightingEffect],
  layers: [
    // Receives shadows. With shadowEnabled: false it does not cast them.
    new SolidPolygonLayer({
      ...layerProps,
      id: 'ground',
      data: [[[-300, -300], [300, -300], [300, 300], [-300, 300]]],
      getPolygon: d => d,
      getFillColor: [230, 230, 230],
      shadowEnabled: false
    }),
    new ColumnLayer({
      ...layerProps,
      id: 'pillars',
      data: pillars, // [{position: [x, y], height}] in meters
      getPosition: d => d.position,
      getElevation: d => d.height,
      radius: 18,
      extruded: true,
      getFillColor: [80, 140, 220]
    }),
    new SimpleMeshLayer({
      ...layerProps,
      id: 'cube',
      data: [0],
      mesh: new CubeGeometry(),
      sizeScale: 25,
      getPosition: d => [60, -60, 160],
      getColor: [230, 80, 60],
      shadowEnabled: ${cubeShadowEnabled}
    })
  ]
};`;
}

/**
 * Lights and shadows on a small scene, with the sun moving through a summer day.
 * Each change of a control builds a new `LightingEffect` with new lights.
 */
export function ShadowDemo() {
  const {colorMode} = useColorMode();
  const [hour, setHour] = useState(16);
  const [animate, setAnimate] = useState(false);
  const [warmCasts, setWarmCasts] = useState(false);
  const [coolCasts, setCoolCasts] = useState(false);
  const [shadowAlpha, setShadowAlpha] = useState(DEFAULT_SHADOW_ALPHA);
  const [cubeShadowEnabled, setCubeShadowEnabled] = useState(true);

  // The sun moves on its own unless the visitor asked for less motion
  useEffect(() => {
    setAnimate(!window.matchMedia(REDUCED_MOTION).matches);
  }, []);

  useEffect(() => {
    if (!animate) {
      return undefined;
    }
    // Six minutes of sun every 50 ms, from 06:00 to 20:00
    const timer = setInterval(() => {
      setHour(value => (value >= 20 ? 6 : Math.round((value + 0.1) * 10) / 10));
    }, 50);
    return () => clearInterval(timer);
  }, [animate]);

  // Deck keeps the LightingEffect it has when its device is ready, just before onLoad, and copies
  // the lights of later ones into it with setProps. shadowColor is a field, so it must also be set
  // on that instance.
  const latestEffect = useRef(null);
  const deckEffect = useRef(null);
  const lightingEffect = useMemo(() => {
    const effect = new LightingEffect(getLights({hour, warmCasts, coolCasts}));
    for (const target of [effect, deckEffect.current]) {
      if (target) {
        target.shadowColor = [0, 0, 0, shadowAlpha];
      }
    }
    return effect;
  }, [hour, warmCasts, coolCasts, shadowAlpha]);
  latestEffect.current = lightingEffect;

  const isDark = colorMode === 'dark';
  const layers = [
    new SolidPolygonLayer({
      ...LAYER_PROPS,
      id: 'ground',
      data: [GROUND],
      getPolygon: d => d,
      getFillColor: isDark ? [150, 150, 150] : [230, 230, 230],
      shadowEnabled: false,
      updateTriggers: {getFillColor: isDark}
    }),
    new ColumnLayer({
      ...LAYER_PROPS,
      id: 'pillars',
      data: PILLARS,
      getPosition: d => d.position,
      getElevation: d => d.height,
      radius: 18,
      extruded: true,
      getFillColor: [80, 140, 220]
    }),
    new SimpleMeshLayer({
      ...LAYER_PROPS,
      id: 'cube',
      data: [0],
      mesh: CUBE,
      sizeScale: 25,
      getPosition: () => [60, -60, 160],
      getColor: [230, 80, 60],
      shadowEnabled: cubeShadowEnabled
    })
  ];

  return (
    <>
      <div style={DEMO_STYLE}>
        <DeckGL
          initialViewState={INITIAL_VIEW_STATE}
          controller
          effects={[lightingEffect]}
          layers={layers}
          onLoad={() => {
            deckEffect.current = latestEffect.current;
          }}
          widgets={[new ResetViewWidget()]}
          style={isDark ? DarkGlassTheme : LightGlassTheme}
        />
      </div>
      <div style={CONTROLS_STYLE}>
        <Control label="SunLight hour">
          <Slider
            value={hour}
            min={6}
            max={20}
            step={0.1}
            format={formatHour}
            onChange={value => {
              setAnimate(false);
              setHour(value);
            }}
          />
        </Control>
        <Control label="Animate sun">
          <input type="checkbox" checked={animate} onChange={e => setAnimate(e.target.checked)} />
        </Control>
        <Control label="Warm light castShadows">
          <input
            type="checkbox"
            checked={warmCasts}
            onChange={e => setWarmCasts(e.target.checked)}
          />
        </Control>
        <Control label="Cool light castShadows">
          <input
            type="checkbox"
            checked={coolCasts}
            onChange={e => setCoolCasts(e.target.checked)}
          />
        </Control>
        <Control label="shadowColor alpha">
          <Slider value={shadowAlpha} min={0} max={1} step={0.01} onChange={setShadowAlpha} />
        </Control>
        <Control label="Cube shadowEnabled">
          <input
            type="checkbox"
            checked={cubeShadowEnabled}
            onChange={e => setCubeShadowEnabled(e.target.checked)}
          />
        </Control>
      </div>
      <CodeBlock language="js">
        {getShadowCode({hour, warmCasts, coolCasts, shadowAlpha, cubeShadowEnabled})}
      </CodeBlock>
    </>
  );
}

/* Lighting and material demo */

/** Two spheres side by side, in world units around the orbit target. */
const SPHERES = [{position: [-25, 0, 0]}, {position: [25, 0, 0]}];

/** Mesh of the spheres. */
const SPHERE = new SphereGeometry({radius: 20, nlat: 100, nlong: 100});

/** Orange point light, just above the gap between the spheres. */
const POINT_LIGHT_1 = {color: [255, 128, 0], position: [0, 0, 30]};
/** Blue point light, above and behind the right sphere. */
const POINT_LIGHT_2 = {color: [0, 128, 255], position: [50, 50, 50]};

/** Camera of the lighting demo, looking down on the spheres. */
const LIGHTING_VIEW_STATE = {target: [0, 0, 0], rotationX: 30, rotationOrbit: 0, zoom: 2.3};

/** Orbit camera with a narrower field of view than the default. */
const LIGHTING_VIEWS = [new OrbitView({fov: 50})];

/** Initial light intensities, and the default material of lit layers. */
const DEFAULT_LIGHTING = {
  ambientLight: 1,
  directionalLight: 1,
  pointLight1: 1,
  pointLight2: 0,
  cameraLight: 0,
  ambient: 0.35,
  diffuse: 0.6,
  shininess: 32,
  specularColor: '#262626'
};

/** Light sliders of the lighting demo: setting key, minimum, maximum and step. */
const LIGHT_SLIDERS = [
  ['ambientLight', 0, 1, 0.1],
  ['directionalLight', 0, 1, 0.1],
  ['pointLight1', 0, 1, 0.1],
  ['pointLight2', 0, 1, 0.1],
  ['cameraLight', 0, 1, 0.1]
];
/** Material sliders of the lighting demo: setting key, minimum, maximum and step. */
const MATERIAL_SLIDERS = [
  ['ambient', 0, 1, 0.05],
  ['diffuse', 0, 1, 0.05],
  ['shininess', 1, 200, 1]
];

/**
 * Converts a `#rrggbb` color to normalized RGB, rounded to two decimals.
 * @param hex Color from a color input
 */
function hexToNormalizedRGB(hex) {
  return [1, 3, 5].map(i => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 100) / 100);
}

/**
 * Returns the lights of the lighting demo.
 * @param settings Current control values
 */
function getDemoLights(settings) {
  return {
    ambientLight: new AmbientLight({intensity: settings.ambientLight}),
    directionalLight: new DirectionalLight({
      direction: [0, 0, -1],
      intensity: settings.directionalLight
    }),
    pointLight1: new PointLight({...POINT_LIGHT_1, intensity: settings.pointLight1}),
    pointLight2: new PointLight({...POINT_LIGHT_2, intensity: settings.pointLight2}),
    cameraLight: new CameraLight({intensity: settings.cameraLight})
  };
}

/**
 * Returns the code shown under the lighting demo for the current control values.
 * @param settings Current control values
 */
function getLightingCode(settings) {
  const specularColor = hexToNormalizedRGB(settings.specularColor).join(', ');
  return `import {
  LightingEffect,
  AmbientLight,
  DirectionalLight,
  PointLight,
  OrbitView,
  _CameraLight as CameraLight
} from '@deck.gl/core';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {SphereGeometry} from '@luma.gl/engine';

const lightingEffect = new LightingEffect({
  ambientLight: new AmbientLight({intensity: ${settings.ambientLight}}),
  directionalLight: new DirectionalLight({direction: [0, 0, -1], intensity: ${settings.directionalLight}}),
  pointLight1: new PointLight({color: [255, 128, 0], position: [0, 0, 30], intensity: ${settings.pointLight1}}),
  pointLight2: new PointLight({color: [0, 128, 255], position: [50, 50, 50], intensity: ${settings.pointLight2}}),
  // Moves with the camera
  cameraLight: new CameraLight({intensity: ${settings.cameraLight}})
});

const deckProps = {
  views: [new OrbitView({fov: 50})],
  initialViewState: {target: [0, 0, 0], rotationX: 30, zoom: 2.3},
  effects: [lightingEffect],
  layers: [
    new SimpleMeshLayer({
      id: 'spheres',
      coordinateSystem: 'cartesian',
      data: [{position: [-25, 0, 0]}, {position: [25, 0, 0]}],
      mesh: new SphereGeometry({radius: 20, nlat: 100, nlong: 100}),
      getPosition: d => d.position,
      getColor: [200, 200, 200],
      material: {
        ambient: ${settings.ambient},
        diffuse: ${settings.diffuse},
        shininess: ${settings.shininess},
        specularColor: [${specularColor}]
      }
    })
  ]
};`;
}

/**
 * Two gray spheres lit by ambient, directional, point and camera lights, with sliders for each
 * light's intensity and for the spheres' material.
 * Each change of a control builds a new `LightingEffect` with new lights.
 */
export function LightingDemo() {
  const {colorMode} = useColorMode();
  const [settings, setSettings] = useState(DEFAULT_LIGHTING);
  const setSetting = (key, value) => setSettings(current => ({...current, [key]: value}));

  const lightingEffect = useMemo(() => new LightingEffect(getDemoLights(settings)), [settings]);
  const material = useMemo(
    () => ({
      ambient: settings.ambient,
      diffuse: settings.diffuse,
      shininess: settings.shininess,
      specularColor: hexToNormalizedRGB(settings.specularColor)
    }),
    [settings]
  );

  const layers = [
    new PointCloudLayer({
      // Markers at the point lights. Unlit, so they show the light color.
      id: 'point-lights',
      coordinateSystem: 'cartesian',
      data: [POINT_LIGHT_1, POINT_LIGHT_2],
      getPosition: d => d.position,
      getColor: d => d.color,
      pointSize: 5,
      material: false
    }),
    new SimpleMeshLayer({
      id: 'spheres',
      coordinateSystem: 'cartesian',
      data: SPHERES,
      mesh: SPHERE,
      getPosition: d => d.position,
      getColor: [200, 200, 200],
      material
    })
  ];

  return (
    <>
      <div style={DEMO_STYLE}>
        <DeckGL
          views={LIGHTING_VIEWS}
          initialViewState={LIGHTING_VIEW_STATE}
          controller
          effects={[lightingEffect]}
          layers={layers}
          widgets={[new ResetViewWidget()]}
          style={colorMode === 'dark' ? DarkGlassTheme : LightGlassTheme}
        />
      </div>
      <div style={CONTROLS_STYLE}>
        {LIGHT_SLIDERS.map(([key, min, max, step]) => (
          <Control key={key} label={key}>
            <Slider
              value={settings[key]}
              min={min}
              max={max}
              step={step}
              onChange={value => setSetting(key, value)}
            />
          </Control>
        ))}
      </div>
      <div style={CONTROLS_STYLE}>
        {MATERIAL_SLIDERS.map(([key, min, max, step]) => (
          <Control key={key} label={`material.${key}`}>
            <Slider
              value={settings[key]}
              min={min}
              max={max}
              step={step}
              onChange={value => setSetting(key, value)}
            />
          </Control>
        ))}
        <Control label="material.specularColor">
          <input
            type="color"
            value={settings.specularColor}
            onChange={e => setSetting('specularColor', e.target.value)}
          />
        </Control>
      </div>
      <CodeBlock language="js">{getLightingCode(settings)}</CodeBlock>
    </>
  );
}

/** A control with a label in front of it. */
function Control({label, children}) {
  return (
    <label style={ROW_STYLE}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/** A range input followed by its value. */
function Slider({value, min, max, step, format = String, onChange}) {
  return (
    <span style={ROW_STYLE}>
      <input
        type="range"
        style={{width: 120}}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={e => onChange(Number(e.target.value))}
      />
      <span style={{minWidth: 36}}>{format(value)}</span>
    </span>
  );
}
