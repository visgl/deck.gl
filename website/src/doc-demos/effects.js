// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useMemo, useRef, useState} from 'react';
import CodeBlock from '@theme/CodeBlock';
import {useColorMode} from '@docusaurus/theme-common';
import styled from 'styled-components';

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

/** Color of the warm directional light of the shadow demo. */
const WARM_LIGHT_COLOR = [255, 190, 130];
/** Color of the cool directional light of the shadow demo. */
const COOL_LIGHT_COLOR = [130, 170, 255];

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
      color: WARM_LIGHT_COLOR,
      intensity: 0.4,
      direction: [-1, -1, -1],
      castShadows: warmCasts
    }),
    cool: new DirectionalLight({
      color: COOL_LIGHT_COLOR,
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
      <ControlPanel>
        <ControlGroup title="SunLight">
          <Control label="hour" value={formatHour(hour)}>
            <Slider
              value={hour}
              min={6}
              max={20}
              step={0.1}
              onChange={value => {
                setAnimate(false);
                setHour(value);
              }}
            />
          </Control>
          <Control label="animate">
            <Toggle checked={animate} onChange={setAnimate} />
          </Control>
        </ControlGroup>
        <ControlGroup title="Shadows">
          <Control label="warm castShadows" swatch={WARM_LIGHT_COLOR}>
            <Toggle checked={warmCasts} onChange={setWarmCasts} />
          </Control>
          <Control label="cool castShadows" swatch={COOL_LIGHT_COLOR}>
            <Toggle checked={coolCasts} onChange={setCoolCasts} />
          </Control>
          <Control label="shadowColor alpha" value={shadowAlpha.toFixed(2)}>
            <Slider value={shadowAlpha} min={0} max={1} step={0.01} onChange={setShadowAlpha} />
          </Control>
          <Control label="cube shadowEnabled">
            <Toggle checked={cubeShadowEnabled} onChange={setCubeShadowEnabled} />
          </Control>
        </ControlGroup>
      </ControlPanel>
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
/** Blue point light, in front of and above the right sphere. */
const POINT_LIGHT_2 = {color: [0, 128, 255], position: [20, -20, 30]};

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

/**
 * Light sliders of the lighting demo: setting key, minimum, maximum, step and, for colored
 * lights, the light color.
 */
const LIGHT_SLIDERS = [
  ['ambientLight', 0, 1, 0.1],
  ['directionalLight', 0, 1, 0.1],
  ['pointLight1', 0, 1, 0.1, POINT_LIGHT_1.color],
  ['pointLight2', 0, 1, 0.1, POINT_LIGHT_2.color],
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
  pointLight2: new PointLight({color: [0, 128, 255], position: [20, -20, 30], intensity: ${settings.pointLight2}}),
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
      <ControlPanel>
        <ControlGroup title="Light intensity">
          {LIGHT_SLIDERS.map(([key, min, max, step, swatch]) => (
            <Control key={key} label={key} swatch={swatch} value={formatStep(settings[key], step)}>
              <Slider
                value={settings[key]}
                min={min}
                max={max}
                step={step}
                onChange={value => setSetting(key, value)}
              />
            </Control>
          ))}
        </ControlGroup>
        <ControlGroup title="material">
          {MATERIAL_SLIDERS.map(([key, min, max, step]) => (
            <Control key={key} label={key} value={formatStep(settings[key], step)}>
              <Slider
                value={settings[key]}
                min={min}
                max={max}
                step={step}
                onChange={value => setSetting(key, value)}
              />
            </Control>
          ))}
          <Control label="specularColor">
            <ColorInput
              value={settings.specularColor}
              onChange={e => setSetting('specularColor', e.target.value)}
            />
          </Control>
        </ControlGroup>
      </ControlPanel>
      <CodeBlock language="js">{getLightingCode(settings)}</CodeBlock>
    </>
  );
}

/** Card under the canvas that holds the groups of controls, in columns where there is room. */
const ControlPanel = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px 40px;
  margin: 12px 0 var(--ifm-leading);
  padding: 14px 16px;
  border: 1px solid var(--ifm-color-emphasis-300);
  border-radius: var(--ifm-global-radius);
  background: var(--ifm-background-surface-color);
  font-size: 13px;
`;

/** Grid of one group: label, control and value columns. */
const GroupGrid = styled.div`
  display: grid;
  grid-template-columns: max-content minmax(80px, 1fr) 5ch;
  align-content: start;
  align-items: center;
  gap: 10px 12px;
`;

/** Title above a group of controls. */
const GroupTitle = styled.div`
  grid-column: 1 / -1;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ifm-color-emphasis-600);
`;

/** One row of a group. Its children are the cells of the group grid. */
const Row = styled.label`
  display: contents;
  cursor: pointer;
`;

/** Prop name in front of a control. */
const Label = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--ifm-font-family-monospace);
  font-size: 12px;
  color: var(--ifm-color-emphasis-800);
`;

/** Dot in the color of the light a control changes. */
const Swatch = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--ifm-color-emphasis-300);
`;

/** Current value, after the control. */
const Value = styled.span`
  font-family: var(--ifm-font-family-monospace);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--ifm-color-emphasis-700);
`;

/** Range input with a thin track, filled up to `--fill` in the theme's primary color. */
const RangeInput = styled.input.attrs({type: 'range'})`
  appearance: none;
  width: 100%;
  height: 4px;
  margin: 0;
  border-radius: 2px;
  background: linear-gradient(
    to right,
    var(--ifm-color-primary) var(--fill),
    var(--ifm-color-emphasis-300) var(--fill)
  );
  cursor: pointer;

  &::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    border: 2px solid var(--ifm-color-primary);
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  }

  &::-moz-range-thumb {
    width: 10px;
    height: 10px;
    border: 2px solid var(--ifm-color-primary);
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  }

  &:focus-visible {
    outline: 2px solid var(--ifm-color-primary);
    outline-offset: 4px;
  }
`;

/** Checkbox drawn as a switch. */
const SwitchInput = styled.input.attrs({type: 'checkbox', role: 'switch'})`
  appearance: none;
  justify-self: start;
  position: relative;
  width: 28px;
  height: 16px;
  margin: 0;
  border-radius: 8px;
  background: var(--ifm-color-emphasis-300);
  cursor: pointer;
  transition: background 0.15s;

  &::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transition: transform 0.15s;
  }

  &:checked {
    background: var(--ifm-color-primary);
  }

  &:checked::before {
    transform: translateX(12px);
  }

  &:focus-visible {
    outline: 2px solid var(--ifm-color-primary);
    outline-offset: 2px;
  }
`;

/** Color input drawn as a small swatch. */
const ColorInput = styled.input.attrs({type: 'color'})`
  justify-self: start;
  width: 36px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--ifm-color-emphasis-300);
  border-radius: 4px;
  background: none;
  cursor: pointer;

  &::-webkit-color-swatch-wrapper {
    padding: 0;
  }

  &::-webkit-color-swatch,
  &::-moz-color-swatch {
    border: none;
    border-radius: 3px;
  }
`;

/** A titled group of controls. */
function ControlGroup({title, children}) {
  return (
    <GroupGrid role="group" aria-label={title}>
      <GroupTitle aria-hidden="true">{title}</GroupTitle>
      {children}
    </GroupGrid>
  );
}

/**
 * A row of a control group: the prop name, the control and its current value.
 * @param swatch Color of the light the control changes, in byte RGB
 */
function Control({label, swatch, value, children}) {
  return (
    <Row>
      <Label>
        {swatch && <Swatch style={{background: `rgb(${swatch.join(', ')})`}} />}
        {label}
      </Label>
      {children}
      <Value>{value}</Value>
    </Row>
  );
}

/**
 * Formats a slider value with as many decimals as its step has.
 * @param value Slider value
 * @param step Slider step
 */
function formatStep(value, step) {
  const decimals = (String(step).split('.')[1] || '').length;
  return value.toFixed(decimals);
}

/** A range input that reports numbers. */
function Slider({value, min, max, step, onChange}) {
  return (
    <RangeInput
      style={{'--fill': `${((value - min) / (max - min)) * 100}%`}}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={e => onChange(Number(e.target.value))}
    />
  );
}

/** A switch that reports booleans. */
function Toggle({checked, onChange}) {
  return <SwitchInput checked={checked} onChange={e => onChange(e.target.checked)} />;
}
