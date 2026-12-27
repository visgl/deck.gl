import OpenFreeMapAttribution from '../components/openfreemap-attribution';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import CodeBlock from '@theme/CodeBlock';
import {
  _LegendWidget,
  ScreenshotWidget,
  FullscreenWidget,
  CompassWidget,
  ZoomWidget,
  ResetViewWidget,
  GimbalWidget,
  PopupWidget,
  ScrollbarWidget,
  IconWidget,
  ToggleWidget,
  SelectorWidget,
  ThemeWidget,
  ContextMenuWidget,
  _GeocoderWidget as GeocoderWidget,
  InfoWidget,
  LoadingWidget,
  _StatsWidget as StatsWidget,
  _ScaleWidget as ScaleWidget,
  _TimelineWidget as TimelineWidget,
  _SplitterWidget as SplitterWidget,
  DarkTheme, LightTheme, DarkGlassTheme, LightGlassTheme
} from '@deck.gl/widgets';
import { MapView, OrthographicView, OrbitView } from '@deck.gl/core';
import { DeckGL } from '@deck.gl/react';
import { DeckGL as MapDeckGL } from '@deck.gl/react/maplibre';
import { ScatterplotLayer, GeoJsonLayer, IconLayer, PolygonLayer, TextLayer } from '@deck.gl/layers';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { MVTLayer } from '@deck.gl/geo-layers';
import { Map } from 'react-map-gl/maplibre';
import { useColorMode } from '@docusaurus/theme-common';
import { cloneMapStyle, MAPBOX_STYLES, DATA_URI } from '../constants/defaults';
import {OBJLoader} from '@loaders.gl/scene/obj';
import {tableFromArrays} from 'apache-arrow';

const COUNTRIES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_admin_0_scale_rank.geojson'; //eslint-disable-line
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';
const DEMO_CONTAINER_STYLE = {
  position: 'relative',
  width: '100%',
  height: '50vh',
  minHeight: 200,
};

/** The camera that geographic widget demos start from. */
const GEO_INITIAL_VIEW_STATE = {
  longitude: 0,
  latitude: 52,
  zoom: 4,
  pitch: 0,
  bearing: 0
};

/** Media query for visitors who asked for less motion; demo camera animations are skipped. */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * Plays a camera transition passed in `initialViewState` on a map, as deck.gl does for its own
 * camera. `useAnimatedCamera` chains transitions through `onTransitionEnd`.
 * @param map The MapLibre map, or null before it loads
 * @param viewState The latest view state, with `transitionDuration` and `onTransitionEnd`
 */
function useMapTransition(map, viewState) {
  useEffect(() => {
    // A reduced-motion easeTo ends at once, which would chain transitions without a pause
    if (!map || !viewState?.transitionDuration || window.matchMedia(REDUCED_MOTION).matches) {
      return undefined;
    }
    const {longitude, latitude, zoom, pitch, bearing, transitionDuration, onTransitionEnd} = viewState;
    map.easeTo({
      center: [longitude, latitude],
      zoom,
      pitch,
      bearing,
      duration: transitionDuration,
      easing: t => t
    });
    if (onTransitionEnd) {
      map.once('moveend', onTransitionEnd);
    }
    // Maps are reused across demos, so a transition must not outlive this one
    return () => {
      if (onTransitionEnd) {
        map.off('moveend', onTransitionEnd);
      }
      map.stop();
    };
  }, [map, viewState]);
}

/**
 * Points fullscreen widgets at the map's container. By default they enlarge the overlay's
 * container, which holds the deck.gl canvas but not the map. Runs before the widgets reach
 * deck.gl, which copies a new widget's props onto the one it already has.
 * @param map The MapLibre map, or null before it loads
 * @param widgets The demo's widgets
 * @returns The widgets
 */
function useMapFullscreen(map, widgets) {
  return useMemo(() => {
    for (const widget of (map && widgets) || []) {
      if (widget instanceof FullscreenWidget && !widget.props.container) {
        widget.setProps({container: map.getContainer()});
      }
    }
    return widgets;
  }, [map, widgets]);
}

/**
 * A geographic demo over a MapLibre map, which owns the camera. Widgets go in the map's
 * container, so the theme's CSS variables are set on the map.
 */
function MapGeoDemo({layers, initialViewState = GEO_INITIAL_VIEW_STATE, mapStyle, style, ...deckProps}) {
  const [map, setMap] = useState(null);
  useMapTransition(map, initialViewState);
  const widgets = useMapFullscreen(map, deckProps.widgets);
  const {transitionDuration, onTransitionEnd, ...mapViewState} = {pitch: 0, bearing: 0, ...initialViewState};
  const mapContainerStyle = useMemo(() => ({...style, width: '100%', height: '100%'}), [style]);

  return (
    <Map ref={setMap} reuseMaps mapStyle={mapStyle} initialViewState={mapViewState} style={mapContainerStyle}>
      <MapDeckGL map={map} pickingRadius={5} layers={layers} {...deckProps} widgets={widgets} />
    </Map>
  );
}

function GeoDemoBase(deckProps) {
  const { colorMode } = useColorMode();
  const isDarkMode = colorMode === 'dark';

  const layers = [
    !deckProps.map && new GeoJsonLayer({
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
    }),
  ];

  const showAttribution = !deckProps.map && [deckProps.layers || layers]
    .flat(Infinity)
    .some(layer => layer instanceof MVTLayer);
  const style = {...(isDarkMode ? DarkGlassTheme : LightGlassTheme), ...deckProps.style};
  const mapStyle = useMemo(() => cloneMapStyle(deckProps.mapLabels
    ? (isDarkMode ? MAPBOX_STYLES.DARK_LABEL : MAPBOX_STYLES.LIGHT_LABEL)
    : (isDarkMode ? MAPBOX_STYLES.DARK : MAPBOX_STYLES.LIGHT)), [deckProps.mapLabels, isDarkMode]);

  if (deckProps.map) {
    const {map: _map, mapLabels: _mapLabels, ...mapDemoProps} = deckProps;
    return (
      <div style={DEMO_CONTAINER_STYLE}>
        <MapGeoDemo layers={layers} {...mapDemoProps} mapStyle={mapStyle} style={style} />
      </div>
    );
  }

  return (
    <div style={DEMO_CONTAINER_STYLE}>
      <DeckGL
        views={[new MapView({repeat: true})]}
        initialViewState={{
          longitude: 0,
          latitude: 52,
          zoom: 4,
        }}
        controller
        pickingRadius={5}
        layers={layers}
        {...deckProps}
        style={style}
      />
      {showAttribution && <OpenFreeMapAttribution />}
    </div>
  )
}

function NonGeoDemoBase(deckProps) {
  const { colorMode } = useColorMode();
  const layers = deckProps.layers || [
    new ScatterplotLayer({
      data: generateMatrix(40, 40),
      getPosition: d => d.position,
      getFillColor: d => d.color,
      billboard: true,
      getRadius: 3,
    })
  ];
  return (
    <div style={DEMO_CONTAINER_STYLE}>
      <DeckGL
        views={new OrbitView({orbitAxis: 'Y'})}
        initialViewState={{
          target: [0, 0, 0],
          zoom: 0,
          rotationX: 0,
          rotationOrbit: 0,
        }}
        layers={layers}
        controller
        style={colorMode === 'dark' ? DarkGlassTheme : LightGlassTheme}
        {...deckProps}
      >
      </DeckGL>
    </div>
  )
}

function generateMatrix(nCol, nRow) {
  const space = 10;
  const halfW = (nCol - 1) / 2;
  const halfH = (nRow) / 2;
  return Array.from({ length: nCol * nRow }, (_, i) => {
    const col = i % nCol;
    const row = Math.floor(i / nCol);
    return {
      position: [(col - halfW) * space, (row - halfH) * space],
      color: [col / nCol * 255, row / nRow * 255, 0],
    };
  });
}
function getMVTLayer(overrideProps = {}) {
  return new MVTLayer({
    data: 'https://tiles.openfreemap.org/planet',

    minZoom: 0,
    maxZoom: 14,
    stroked: false,
    getLineColor: [192, 192, 192],
    getFillColor: f => {
      switch (f.properties.layerName) {
        case 'poi':
          return [255, 0, 0];
        case 'water':
          return [120, 150, 180];
        case 'building':
          return [218, 218, 218];
        default:
          return [128, 128, 128, 100];
      }
    },
    getPointRadius: 2,
    pointRadiusUnits: 'pixels',
    getLineWidth: f => {
      switch (f.properties.class) {
        case 'street':
          return 6;
        case 'motorway':
          return 10;
        default:
          return 1;
      }
    },
    lineWidthMinPixels: 1,
    ...overrideProps
  });
}

export function FullscreenWidgetDemo() {
  return <GeoDemoBase map widgets={[new FullscreenWidget()]} />
}
export function ScreenshotWidgetDemo() {
  return <GeoDemoBase layers={[getMVTLayer()]} widgets={[new ScreenshotWidget()]} />
}
export function ZoomWidgetDemo() {
  return <GeoDemoBase map widgets={[new ZoomWidget()]} />
}
export function ResetViewWidgetDemo() {
  return <GeoDemoBase map widgets={[new ResetViewWidget({
    initialViewState: {
      longitude: -20,
      latitude: 15,
      zoom: 1
    }
  })]} />
}
export function GimbalWidgetDemo() {
  const viewState = useAnimatedCamera({
    target: [0, 0, 0],
    zoom: 0,
    rotationX: -45,
    rotationOrbit: 0,
  }, v => ({
    rotationX: 90 - (v.rotationX ?? 0),
    rotationOrbit: (v.rotationOrbit ?? 0) + 120,
    transitionDuration: 4000,
  }))
  return <NonGeoDemoBase initialViewState={viewState} widgets={[new GimbalWidget()]} />
}
export function TimelineWidgetDemo() {
  const [time, setTime] = useState(0);

  const value = Math.ceil(10 - time);
  const data = useMemo(() => [value], [value]);

  const layers = [
    new TextLayer({
      id: 'countdown',
      data: data,
      getText: d => String(d),
      getPosition: d => [0, 0, 0],
      getSize: 200 * Math.sqrt(1 - (time % 1)),
      sizeUnits: 'pixels',
      fontSettings: {
        fontSize: 128,
      }
    })
  ];

  const widgets = useMemo(() => [
    new TimelineWidget({
      timeRange: [0, 10],
      step: 0.01,
      playInterval: 10,
      autoPlay: true,
      loop: false,
      onTimeChange: setTime,
      formatLabel: x => `00:${x.toFixed(0).padStart(2, '0')}`
    })
  ], []);

  return <NonGeoDemoBase layers={layers} widgets={widgets} />
}
export function IconWidgetDemo() {
  return <GeoDemoBase viewState={{
    longitude: 20,
    latitude: 40,
    zoom: 4,
  }} widgets={[
    new IconWidget({
      label: 'Run!',
      icon: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" height="100%" viewBox="0 -960 960 960" width="100%" fill="currentColor"><path d="M520-40v-240l-84-80-40 176-276-56 16-80 192 40 64-324-72 28v136h-80v-188l158-68q35-15 51.5-19.5T480-720q21 0 39 11t29 29l40 64q26 42 70.5 69T760-520v80q-66 0-123.5-27.5T540-540l-24 120 84 80v300h-80Zm-36.5-723.5Q460-787 460-820t23.5-56.5Q507-900 540-900t56.5 23.5Q620-853 620-820t-23.5 56.5Q573-740 540-740t-56.5-23.5Z"/></svg>`,
      onClick: () => alert('Running!')
    })
  ]} />;
}
export function ToggleWidgetDemo() {
  const [mode, setMode] = useState('light');
  const layers = useMemo(() => {
    return mode === 'light' ? getMVTLayer({
      updateTriggers: {
        getFillColor: [mode]
      }
    }) : getMVTLayer({
      getLineColor: [132, 132, 132],
      getFillColor: f => {
        switch (f.properties.layerName) {
          case 'poi':
            return [255, 0, 0];
          case 'water':
            return [40, 60, 80];
          case 'building':
            return [30, 30, 30];
          default:
            return [168, 168, 168, 100];
        }
      },
      updateTriggers: {
        getFillColor: [mode]
      }
    });
  }, [mode]);
  const style = mode === 'light' ? {backgroundColor: 'white'} : {backgroundColor: 'black'};

  return <GeoDemoBase 
    layers={layers}
    style={style}
    widgets={[
    new ToggleWidget({
      initialChecked: true,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24" ><circle cx="12" cy="12" r="6" fill="black" mask="url(%23moon-mask)" /><mask id="moon-mask" viewBox="0 0 24 24" ><rect x="0" y="0" width="24" height="24" fill="white" /><circle cx="24" cy="10" r="12" fill="black"/></mask></svg>',
      onIcon:
        'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24" fill="black" stroke="black"><g ><circle cx="12" cy="12" r="6" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></g></svg>',
      label: 'Color mode',
      color: 'dodgerblue',
      onColor: 'orange',
      onChange: checked => setMode(checked ? 'light' : 'dark')
    })
  ]} />;
}
const ViewLayouts = {
  single: [new MapView({id: 'main', controller: true})],
  'split-vertical': [
    new MapView({id: 'main', x: 0, width: '50%', controller: true}),
    new MapView({id: 'right', x: '50%', width: '50%', controller: true})
  ],
  'split-horizontal': [
    new MapView({id: 'main', y: 0, height: '50%', controller: true}),
    new MapView({id: 'bottom', y: '50%', height: '50%', controller: true})
  ]
};
export function SelectorWidgetDemo() {
  const [viewLayout, setViewLayout] = useState('single');

  return <GeoDemoBase views={ViewLayouts[viewLayout]} widgets={[
    new SelectorWidget({
      initialValue: 'single',
      options: [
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
      ],
      onChange: setViewLayout
    })
  ]} />;
}
export function ScrollbarWidgetDemo() {
  const N = 1000;
  const Spacing = 40;
  const data = Array.from({length: N + 1}, (_, i) => ({
    position: [(i - N / 2) * Spacing, 0, 0],
    color: [
      (Math.sin(i / 20) + 1) * 128,
      (Math.sin(i / 20 + Math.PI * 2 / 3) + 1) * 128,
      (Math.sin(i / 20 + Math.PI * 4 / 3) + 1) * 128,
    ]
  }));
  const contentBounds = [
    [-N / 2 * Spacing - Spacing, -Spacing, 0],
    [N / 2 * Spacing + Spacing, Spacing, 0]
  ];

  const layers = [
    new ScatterplotLayer({
      id: 'points',
      data: data,
      getPosition: d => d.position,
      getFillColor: d => d.color,
      getRadius: 10,
    })
  ];
  return <NonGeoDemoBase
    views={new OrthographicView({id: 'ortho'})}
    initialViewState={{target: [0, 0], zoom: 0, zoomX: 0, zoomY: 10}}
    controller={{scrollZoom: false, maxBounds: contentBounds}}
    layers={layers}
    widgets={[
      new ZoomWidget({ zoomAxis: 'X' }),
      new ResetViewWidget(),
      new ScrollbarWidget({
        placement: 'bottom-right',
        viewId: 'ortho',
        orientation: 'horizontal',
        captureWheel: true
      })
    ]}
  />
}
export function GeocoderWidgetDemo() {
  return <GeoDemoBase map mapLabels widgets={[new GeocoderWidget({
        geocoder: 'coordinates',
        _geolocation: true
      }),]} />
}
export function InfoWidgetDemo() {
  return <GeoDemoBase map widgets={[new InfoWidget({
    getTooltip: (pickInfo) => {
      if (pickInfo.object?.properties) {
        const props = pickInfo.object.properties;
        console.log(pickInfo.object);
        return {
          html: `\
<b>${props.name}</b><br/>
${props.iata_code} | ${props.gps_code} | <a href="${props.wikipedia}">Wikipedia</a>`
        }
      }
    },
    style: {minWidth: '160px', fontSize: '12px'}
  })]} />
}
export function PopupWidgetDemo() {
  return <GeoDemoBase map layers={[]} widgets={[new PopupWidget({
    content: {
      text: 'I\'m here',
    },
    marker: {
      html: `<div style="font-size:28px;transform:translate(-50%,-50%);">🏠</div>`
    },
    defaultIsOpen: true,
    position: [ -0.453, 51.471 ],
    closeButton: true,
    closeOnClickOutside: true,
    style: {minWidth: '160px', fontSize: '12px'}
  })]} />
}
export function CompassWidgetDemo() {
  const viewState = useAnimatedCamera({
    longitude: 0,
    latitude: 50,
    zoom: 4,
    pitch: 45,
    bearing: 0,
  }, v => ({
    bearing: (v.bearing ?? 0) + 120,
    transitionDuration: 4000,
  }));

  return <GeoDemoBase map initialViewState={viewState} widgets={[new CompassWidget()]} />
}
export function ContextMenuWidgetDemo() {
  const [data, setData] = useState(() => [
    [-87.905, 41.977],
    [-122.302, 47.444],
    [-122.383, 37.617],
    [-73.786, 40.646],
    [-104.674, 39.849],
    [-97.04, 32.9],
    [-77.448, 38.953],
    [-111.982, 40.787]
  ]);

  const addPoint = useCallback((pickInfo) => {
    const position = pickInfo.coordinate;
    setData(curr => curr.concat([position]));
  }, []);

  const deletePoint = useCallback((pickInfo) => {
    const index = pickInfo.index;
    setData(curr => {
      const next = curr.slice();
      next.splice(index, 1);
      return next;
    });
  }, []);

  const layers = [
    new GeoJsonLayer({
      id: 'base-map',
      data: COUNTRIES,
      stroked: true,
      filled: true,
      lineWidthMinPixels: 2,
      opacity: 0.4,
      pickable: true,
      getLineColor: [60, 60, 60],
      getFillColor: [200, 200, 200]
    }),
    new IconLayer({
      id: 'pins',
      data,
      iconAtlas: `${DATA_URI}/icon-atlas.png`,
      iconMapping: `${DATA_URI}/icon-atlas.json`,
      getPosition: d => d,
      getIcon: d => 'marker',
      getSize: 20,
      sizeUnits: 'pixels',
      getColor: [200, 0, 80, 180],
      alphaCutoff: 0,
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 255, 0, 100],
    })
  ];

  return <GeoDemoBase
    layers={layers}
    initialViewState={{
      longitude: -100,
      latitude: 40,
      zoom: 2.5,
    }}
    widgets={[
      new ContextMenuWidget({
        getMenuItems: (info) => {
          if (info.layer?.id === 'pins') {
            return [
              { value: 'delete', label: 'Delete pin' }
            ];
          } else if (info.picked) {
            return [{ label: 'Add pin', value: 'add' }];
          }
        },
        onMenuItemSelected: (value, pickInfo) => {
          if (value === 'add') addPoint(pickInfo);
          if (value === 'delete') deletePoint(pickInfo);
        }
      })
    ]} />
}
export function LoadingWidgetDemo() {
  return <GeoDemoBase layers={[getMVTLayer()]} widgets={[new LoadingWidget()]} />
}
export function StatsWidgetDemo() {
  return <GeoDemoBase layers={[getMVTLayer({pickable: true})]} widgets={[new StatsWidget({
    initialExpanded: true
  })]} />
}
export function ThemeWidgetDemo() {
  return <NonGeoDemoBase views={new OrthographicView()} widgets={[
    new ThemeWidget(),
    new FullscreenWidget(),
    new ZoomWidget(),
  ]} />
}
export function ScaleWidgetDemo() {
  return <GeoDemoBase map mapLabels widgets={[new ScaleWidget({placement: 'top-left'})]} />
}
/** Creates a compact choropleth with adjoining districts and sample canopy coverage. */
function makeCanopyDistricts() {
  const junctions = [
    [[-122, -64], [-66, -81], [-7, -78], [59, -69], [105, -49]],
    [[-136, -21], [-69, -30], [-13, -16], [49, -23], [119, -9]],
    [[-127, 27], [-76, 22], [-4, 32], [55, 20], [125, 38]],
    [[-101, 65], [-58, 77], [0, 68], [68, 78], [108, 66]]
  ];
  const path = Array.from({length: 12}, (_, index) => {
    const row = Math.floor(index / 4);
    const col = index % 4;
    return [
      ...junctions[row][col],
      ...junctions[row][col + 1],
      ...junctions[row + 1][col + 1],
      ...junctions[row + 1][col]
    ];
  });
  return tableFromArrays({path, coverage: [17, 26, 54, 74, 22, 38, 61, 81, 31, 45, 66, 89]});
}

/** Demonstrates discovery of a quantile SQL color scale on a polygon layer. */
export function ColorScaleWidgetDemo() {
  const layers = useMemo(() => [
    new PolygonLayer({
      id: 'Tree canopy (%)',
      data: makeCanopyDistricts(),
      coordinateSystem: 'cartesian',
      positionFormat: 'XY',
      getPolygon: {sql: 'path'},
      getFillColor: {sql: "SCALE_QUANTILE(coverage, 5, PALETTE('#000000', '#07542a', '#0d873f', '#1cbd53', '#51ef70'))"},
      getLineColor: [240, 244, 252],
      lineWidthMinPixels: 2,
      pickable: true,
      autoHighlight: true
    }),
    new ScatterplotLayer({
      id: 'Tree height (m)',
      data: tableFromArrays({
        x: [-103, -82, -66, -32, 0, 24, 66, 90],
        y: [-42, 12, -3, 37, -46, 8, 48, -21],
        height: [5.12, 14.7, 11.3, 24.2, 18.6, 15.3, 28.1, 32.8]
      }),
      coordinateSystem: 'cartesian',
      getPosition: {sql: 'ARRAY_FLOAT64(x, y)'},
      getFillColor: {sql: "SCALE_COLOR(height, DOMAIN(height), PALETTE('#fff4b3', '#f18f27', '#8f1d32'))"},
      getLineColor: [255, 255, 255],
      getRadius: 5,
      stroked: true,
      lineWidthMinPixels: 1,
      pickable: true
    }),
    new ScatterplotLayer({
      id: 'Tree species',
      data: tableFromArrays({
        x: [-82, -24, 37, 88],
        y: [-57, 42, 55, 26],
        species: ['Oak', 'Maple', 'Pine', 'Oak']
      }),
      coordinateSystem: 'cartesian',
      getPosition: {sql: 'ARRAY_FLOAT64(x, y)'},
      getFillColor: {
        sql: "SCALE_ORDINAL(species, CATEGORIES('Oak', 'Maple', 'Pine'), PALETTE('#2c7bb6', '#d7191c', '#1a9641'))"
      },
      getRadius: 7,
      getLineColor: [255, 255, 255],
      stroked: true,
      lineWidthMinPixels: 1,
      pickable: true
    })
  ], []);
  const widgets = useMemo(() => [new _LegendWidget({categoricalLayout: 'wrap'})], []);
  return <NonGeoDemoBase
    views={new OrthographicView()}
    layers={layers}
    widgets={widgets}
    getTooltip={({object}) => object && (object.species || (object.height == null
      ? `Tree canopy: ${object.coverage}%`
      : `Tree height: ${object.height} m`))}
  />;
}

export function SplitterWidgetDemo() {
  const { colorMode } = useColorMode();

  const layers = useMemo(() => [
    new SimpleMeshLayer({
      id: 'fill',
      data: [0],
      
      getColor: [100, 140, 20],
      getPosition: [0, 0, -100],
      mesh: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/humanoid_quad.obj',
      sizeScale: 10,
      pickable: true,
      loaders: [OBJLoader],
      loadOptions: {obj: {shape: 'mesh'}},
      material: {
        ambient: 0.9
      }
    }),
    new SimpleMeshLayer({
      id: 'wireframe',
      data: [0],
      
      getPosition: [0, 0, -100],
      mesh: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/humanoid_quad.obj',
      sizeScale: 10,
      wireframe: true,
      getLineColor: [0, 0, 0],
      pickable: true,
      loaders: [OBJLoader],
      loadOptions: {obj: {shape: 'mesh'}},
    }),
  ], []);

  return (
    <div style={DEMO_CONTAINER_STYLE}>
      <DeckGL
        style={colorMode === 'dark' ? DarkGlassTheme : LightGlassTheme}
        initialViewState={{
          'top': {
            target: [0, 0, 0],
            rotationX: 90,
            rotationOrbit: 90,
            zoom: 0,
          },
          'front': {
            target: [0, 0, 0],
            rotationX: 0,
            rotationOrbit: 90,
            zoom: 0,
          },
          'left': {
            target: [0, 0, 0],
            rotationX: -90,
            rotationOrbit: 0,
            zoom: 0,
          },
          'perspective': {
            target: [0, 0, 0],
            rotationX: 45,
            rotationOrbit: 30,
            zoom: 0,
          }
        }}
        widgets={[
          new SplitterWidget({
            viewLayout: {
              orientation: 'horizontal',
              initialSplit: 0.5,
              views: [
                {
                  orientation: 'vertical',
                  initialSplit: 0.5,
                  views: [
                    new OrbitView({id: 'top', orbitAxis: 'Z', orthographic: true, controller: {
                      dragMode: 'pan',
                      dragRotate: false,
                    }}),
                    new OrbitView({id: 'front', orbitAxis: 'Z', orthographic: true, controller: {
                      dragMode: 'pan',
                      dragRotate: false,
                    }}),
                  ],
                },
                {
                  orientation: 'vertical',
                  initialSplit: 0.5,
                  views: [
                    new OrbitView({id: 'left', orbitAxis: 'Y', orthographic: true, controller: {
                      dragMode: 'pan',
                      dragRotate: false,
                    }}),
                    new OrbitView({id: 'perspective', orbitAxis: 'Z', controller: true}),
                  ],
                }
              ]
            }
          })
        ]}
        layers={layers}
      />
    </div>
  )
}


function useAnimatedCamera(viewState, getNextViewState) {
  const [vs, setVs] = useState(viewState);

  useEffect(() => {
    const updateCamera = () => {
      setVs(v => ({
        ...v,
        ...getNextViewState(v),
        onTransitionEnd: updateCamera
      }));
    };
    updateCamera();
  }, []);

  return vs;
}

function Widget({ cls = ScreenshotWidget, props = {} }) {
  return (
    <div style={{ position: 'relative', width: '100%', height: 52 }}>
      <div style={{ pointerEvents: 'auto', position: 'absolute', height: '100%', width: '100%', zIndex: 1000 }} />
      <DeckGL widgets={[new cls(props)]} />
    </div>
  )
}

const THEMES = [
  { code: "import {DarkTheme} from '@deck.gl/widgets';", theme: DarkTheme },
  { code: "import {LightTheme} from '@deck.gl/widgets';", theme: LightTheme },
  { code: "import {DarkGlassTheme} from '@deck.gl/widgets';", theme: DarkGlassTheme },
  { code: "import {LightGlassTheme} from '@deck.gl/widgets';", theme: LightGlassTheme }
]

export function WidgetThemes({ themes = THEMES }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Preview</th>
          <th>Theme</th>
        </tr>
      </thead>
      <tbody>
        {themes.map(({ code, theme }) => (
          <tr key={code}>
            <td><Widget props={{ style: theme }} /></td>
            <td><CodeBlock language="ts">{code}</CodeBlock></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
