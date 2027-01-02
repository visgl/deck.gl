// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, expect, test, vi} from 'vitest';
import {type ControllerProps, GlobeView} from '@deck.gl/core';
import ViewManager from '@deck.gl/core/lib/view-manager';
import {Timeline} from '@luma.gl/engine';
import {zoomAdjust} from '../../../../modules/core/src/viewports/globe-viewport';
import {GlobeInertiaInterpolator} from '../../../../modules/core/src/viewports/globe-util';
import {createTestController} from './test-controller';

/** Southwest and northeast corners in degrees. */
type Bounds = [[number, number], [number, number]];

/** Small bounds for testing overshoot on each edge. */
const MAX_BOUNDS: Bounds = [
  [-10, -10],
  [10, 10]
];
/** Center of the test viewport in pixels. */
const CENTER: [number, number] = [50, 50];

/** Creates a globe controller with elastic constraints enabled by default. */
function createController({
  controller: controllerOptions,
  initialViewState,
  ...options
}: Omit<Parameters<typeof createTestController>[0], 'view'> & {
  controller?: Partial<ControllerProps>;
} = {}) {
  return createTestController({
    ...options,
    view: new GlobeView({controller: {rubberBand: true, ...controllerOptions}}),
    initialViewState: {longitude: 0, latitude: 0, zoom: 4, ...initialViewState}
  });
}

/** Supplies the pointer and gesture fields read by the controller. */
function gesture(type: string, x = 50, y = 50, overrides = {}): any {
  return {
    type,
    pointerType: 'touch',
    offsetCenter: {x, y},
    deltaX: x - 50,
    deltaY: y - 50,
    velocity: 0,
    velocityX: 0,
    velocityY: 0,
    scale: 1,
    rotation: 0,
    deltaTime: 0,
    srcEvent: {preventDefault() {}},
    stopPropagation() {},
    ...overrides
  };
}

/** Steps the transition on the test timeline. */
function advance(controller: ReturnType<typeof createController>, milliseconds: number) {
  const timeline = controller.transitionManager.transition._timeline;
  timeline.setTime(timeline.getTime() + milliseconds);
  controller.updateTransition();
}

/** The view state that hard constraints settle on. */
function settle(controller: ReturnType<typeof createController>, props = controller.props) {
  return new controller.ControllerState({
    ...props,
    makeViewport: controller.makeViewport
  }).getViewportProps();
}

afterEach(() => vi.restoreAllMocks());

// Pointer movement to the right moves the camera west. Bounds across the antimeridian
// keep longitude on their interval, so an overshoot stays on the side it happened.
test.each([
  {bounds: MAX_BOUNDS, longitude: 0, pos: [700, 50], key: 'longitude', side: -1},
  {bounds: MAX_BOUNDS, longitude: 0, pos: [-600, 50], key: 'longitude', side: 1},
  {bounds: MAX_BOUNDS, longitude: 0, pos: [50, 700], key: 'latitude', side: 1},
  {bounds: MAX_BOUNDS, longitude: 0, pos: [50, -600], key: 'latitude', side: -1},
  {
    bounds: [
      [170, -10],
      [190, 10]
    ] as Bounds,
    longitude: -175,
    pos: [-600, 50],
    key: 'longitude',
    side: 1
  },
  {
    bounds: [
      [-190, -10],
      [-170, 10]
    ] as Bounds,
    longitude: 175,
    pos: [700, 50],
    key: 'longitude',
    side: -1
  }
])('GlobeState resists a pan past $bounds toward $pos', ({bounds, longitude, pos, key, side}) => {
  const controller = createController({
    controller: {maxBounds: bounds},
    initialViewState: {longitude}
  });
  const started = controller.controllerState.panStart({pos: CENTER});
  const hard = started.pan({pos: pos as [number, number]}, {mode: 'hard'}).getViewportProps();
  const raw = started.pan({pos: pos as [number, number]}, {mode: 'preserve'}).getViewportProps();
  const elastic = started.pan({pos: pos as [number, number]}, {mode: 'elastic'});
  const displayed = elastic.getViewportProps();

  expect(hard.longitude, 'longitude stays on the bounds interval').toBeGreaterThanOrEqual(
    bounds[0][0]
  );
  expect(hard.longitude).toBeLessThanOrEqual(bounds[1][0]);
  expect((displayed[key] - hard[key]) * side, 'overshoot is past the crossed edge').toBeGreaterThan(
    0
  );
  expect(Math.abs(displayed[key] - hard[key]), 'overshoot is resisted').toBeLessThan(
    Math.abs(raw[key] - hard[key])
  );
  const settled = elastic.panEnd({mode: 'rebound'}).getViewportProps();
  expect(settled[key], 'release settles on the crossed edge').toBeCloseTo(hard[key], 6);
  expect(Object.getOwnPropertySymbols(displayed)).toEqual([]);
  controller.finalize();
});

test.each(['pan', 'multipan', 'trackpad'])('GlobeController rebounds after %s', input => {
  const states: any[] = [];
  const controller = createController({
    controller: {maxBounds: MAX_BOUNDS, multiTouchDrag: 'pan', trackpadGesture: true},
    onStateChange: state => states.push({...state})
  });
  const prefix = input === 'pan' ? 'pan' : 'multipan';
  const extra = {pointerType: input === 'trackpad' ? 'trackpad' : 'touch'};
  controller.handleEvent(gesture(`${prefix}start`, 50, 50, extra));
  controller.handleEvent(gesture(`${prefix}move`, 700, 50, extra));
  const displayedLongitude = controller.props.longitude;
  controller.handleEvent(gesture(`${prefix}end`, 700, 50, extra));
  expect(controller.transitionManager.transition.settings.duration).toBe(300);
  expect(controller.props.longitude, 'rebound starts at the overshoot').toBeCloseTo(
    displayedLongitude,
    8
  );
  advance(controller, 75);
  expect(controller.props.longitude).toBeGreaterThan(displayedLongitude);
  advance(controller, 225);
  expect(controller.props.longitude).toBeGreaterThanOrEqual(-10);
  expect(states.at(-1)).toMatchObject({isDragging: false, isPanning: false, inTransition: false});
  controller.finalize();
});

test('GlobeController without rubberBand stops a pan at the bounds', () => {
  const controller = createController({controller: {maxBounds: MAX_BOUNDS, rubberBand: false}});
  controller.handleEvent(gesture('panstart'));
  controller.handleEvent(gesture('panmove', 700));
  expect(controller.props.longitude).toBeCloseTo(settle(controller).longitude, 8);
  expect(controller.props.longitude).toBeGreaterThanOrEqual(-10);
  controller.handleEvent(gesture('panend', 700));
  expect(controller.transitionManager.transition.inProgress, 'no rebound').toBe(false);
  controller.finalize();
});

test('GlobeController can interrupt a rebound with a new drag', () => {
  const controller = createController({controller: {maxBounds: MAX_BOUNDS}});
  controller.handleEvent(gesture('panstart'));
  controller.handleEvent(gesture('panmove', 700));
  controller.handleEvent(gesture('panend', 700));
  advance(controller, 75);
  controller.handleEvent(gesture('panstart'));
  expect(controller.transitionManager.transition.inProgress).toBe(false);
  controller.handleEvent(gesture('panmove', 40));
  controller.handleEvent(gesture('panend', 40));
  advance(controller, 300);
  expect(controller.props.longitude).toBeGreaterThanOrEqual(-10);
  expect(controller.props.longitude).toBeLessThanOrEqual(10);
  controller.finalize();
});

test.each([0, 60, 85])('GlobeState rubber-bands zoom at latitude %s', latitude => {
  const zoomOffset = zoomAdjust(latitude, true) - zoomAdjust(0, true);
  const controller = createController({
    initialViewState: {latitude, zoom: 0.5 + zoomOffset, minZoom: 0, maxZoom: 1}
  });
  for (const scale of [4, 0.25]) {
    const started = controller.controllerState.zoomStart({pos: CENTER});
    const elastic = started.zoom({pos: CENTER, scale}, {mode: 'elastic'});
    const hard = started.zoom({pos: CENTER, scale}, {mode: 'hard'}).getViewportProps();
    const displayed = elastic.getViewportProps();
    expect(Math.abs(displayed.zoom - hard.zoom)).toBeGreaterThan(0);
    expect(Math.abs(displayed.zoom - hard.zoom)).toBeLessThan(1);
    const settled = elastic.zoomEnd({mode: 'rebound'}).getViewportProps();
    expect(settled.zoom).toBeCloseTo(hard.zoom, 6);
    expect(settled.latitude).toBeCloseTo(latitude, 6);
  }
  controller.finalize();
});

test.each(['map', 'ball'] as const)('GlobeState anchors elastic %s zoom', navigation => {
  const controller = createController({
    controller: {navigation},
    initialViewState: {zoom: 1, maxZoom: 1}
  });
  const position: [number, number] = [70, 55];
  const anchor = controller.makeViewport(controller.props).unproject(position);
  const elastic = controller.controllerState
    .zoomStart({pos: position})
    .zoom({pos: position, scale: 2}, {mode: 'elastic'});
  const projected = controller.makeViewport(elastic.getViewportProps()).project(anchor);
  expect(Math.hypot(projected[0] - position[0], projected[1] - position[1])).toBeLessThan(0.1);
  controller.finalize();
});

test.each([
  {navigation: 'map', multiTouchDrag: null},
  {navigation: 'ball', multiTouchDrag: null},
  {navigation: 'map', multiTouchDrag: 'rotate'},
  {navigation: 'ball', multiTouchDrag: 'rotate'}
] as const)(
  'GlobeController rebounds after a $navigation pinch with multiTouchDrag=$multiTouchDrag',
  ({navigation, multiTouchDrag}) => {
    const controller = createController({
      controller: {navigation, multiTouchDrag},
      initialViewState: {zoom: 1, maxZoom: 1}
    });
    controller.handleEvent(gesture('pinchstart'));
    controller.handleEvent(gesture('pinchmove', 50, 50, {scale: 4, rotation: 15}));
    expect(controller.props.bearing).toBeCloseTo(multiTouchDrag === 'rotate' ? -15 : 0);
    const overshoot = controller.props.zoom;
    expect(overshoot).toBeGreaterThan(1);
    controller.handleEvent(gesture('pinchend', 50, 50, {scale: 4}));
    advance(controller, 75);
    expect(controller.props.zoom).toBeGreaterThan(1);
    expect(controller.props.zoom).toBeLessThan(overshoot);
    advance(controller, 225);
    expect(controller.props.zoom).toBeCloseTo(1, 8);
    controller.finalize();
  }
);

test('GlobeController keeps inertia when the app supplies no bounds', () => {
  let now = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const viewManager = new ViewManager({
    views: [new GlobeView({id: 'globe', controller: {rubberBand: true, inertia: 900}})],
    viewState: {longitude: 0, latitude: 0, zoom: 4},
    width: 100,
    height: 100,
    timeline: new Timeline(),
    onViewStateChange: ({viewState}) => viewManager.setProps({viewState})
  });
  try {
    const controller = viewManager.controllers.globe!;
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', 45));
    now = 16;
    controller.handleEvent(gesture('panmove', 30));
    controller.handleEvent(gesture('panend', 30));
    const target = controller._getTransitionTarget();
    expect(target?.remainingTime).toBe(900);
    expect(target?.viewState.longitude).toBeGreaterThan(controller.props.longitude);
  } finally {
    viewManager.finalize();
  }
});

test.each([0.25, 4])('GlobeController rebounds double-click drag zoom at scale %s', scale => {
  const controller = createController({
    controller: {doubleClickDragZoom: true},
    initialViewState: {zoom: 0.5, maxZoom: 1}
  });
  controller.handleEvent(gesture('dblclickdragstart'));
  controller.handleEvent(gesture('dblclickdragmove', 50, 50, {scale}));
  const displayedZoom = controller.props.zoom;
  expect(scale > 1 ? displayedZoom > 1 : displayedZoom < 0).toBe(true);
  controller.handleEvent(gesture('dblclickdragend', 50, 50, {scale}));
  advance(controller, 300);
  expect(controller.props.zoom).toBe(scale > 1 ? 1 : 0);
  controller.finalize();
});

test('GlobeController keeps wheel, double-click and programmatic zoom hard', () => {
  for (const event of [gesture('wheel', 50, 50, {delta: 10000}), gesture('dblclick'), null]) {
    const controller = createController({initialViewState: {zoom: 1, maxZoom: 1}});
    if (event) {
      controller.handleEvent(event);
    } else {
      controller.setProps({...controller.props, zoom: 3, transitionDuration: 300});
    }
    for (let frame = 0; frame < 2; frame++) {
      advance(controller, 150);
      expect(controller.props.zoom).toBeLessThanOrEqual(1);
    }
    controller.finalize();
  }
});

test('GlobeController keeps bounded longitude transitions inside the allowed interval', () => {
  const controller = createController({
    controller: {
      maxBounds: [
        [-170, -80],
        [170, 80]
      ]
    },
    initialViewState: {longitude: 160}
  });
  controller.setProps({...controller.props, longitude: -160, transitionDuration: 300});
  advance(controller, 150);
  expect(controller.props.longitude).toBeCloseTo(0, 8);
  advance(controller, 150);
  expect(controller.props.longitude).toBeCloseTo(-160, 8);
  controller.finalize();
});

// A fling toward an edge eases to the constrained endpoint without reversing,
// including bounds that cross the antimeridian.
test.each([
  {
    navigation: 'map',
    bounds: [
      [-170, -80],
      [170, 80]
    ] as Bounds,
    longitude: 150,
    direction: 1
  },
  {
    navigation: 'map',
    bounds: [
      [-170, -80],
      [170, 80]
    ] as Bounds,
    longitude: -150,
    direction: -1
  },
  {
    navigation: 'map',
    bounds: [
      [160, -60],
      [220, 60]
    ] as Bounds,
    longitude: 175,
    direction: 1
  },
  {
    navigation: 'ball',
    bounds: [
      [160, -60],
      [220, 60]
    ] as Bounds,
    longitude: 175,
    direction: 1
  },
  {
    navigation: 'ball',
    bounds: [
      [-220, -60],
      [-160, 60]
    ] as Bounds,
    longitude: -175,
    direction: -1
  }
] as const)(
  'GlobeController $navigation fling within $bounds keeps its direction $direction',
  ({navigation, bounds, longitude, direction}) => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const controller = createController({
      controller: {navigation, inertia: 900, maxBounds: bounds},
      initialViewState: {longitude}
    });
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', 50 - direction * 5));
    now = 16;
    controller.handleEvent(gesture('panmove', 50 - direction * 50));
    let previous = controller.props.longitude;
    controller.handleEvent(gesture('panend', 50 - direction * 50));
    expect(controller.transitionManager.transition.settings.interpolator).toBeInstanceOf(
      GlobeInertiaInterpolator
    );
    for (let frame = 0; frame < 6; frame++) {
      advance(controller, 150);
      const current = controller.props.longitude;
      expect((current - previous) * direction, 'no reversal').toBeGreaterThanOrEqual(-1e-9);
      expect(current).toBeGreaterThanOrEqual(bounds[0][0]);
      expect(current).toBeLessThanOrEqual(bounds[1][0]);
      previous = current;
    }
    expect(controller.props.longitude).toBeCloseTo(settle(controller).longitude, 8);
    expect(controller.props.latitude).toBeCloseTo(settle(controller).latitude, 8);
    controller.finalize();
  }
);

test.each(['map', 'ball'] as const)(
  'GlobeController %s fling keeps its inertia path when maxBounds covers the globe',
  navigation => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const controller = createController({
      controller: {
        navigation,
        inertia: 900,
        maxBounds: [
          [-180, -90],
          [180, 90]
        ]
      }
    });
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', 45));
    now = 16;
    controller.handleEvent(gesture('panmove', 0));
    controller.handleEvent(gesture('panend', 0));
    expect(controller.transitionManager.transition.settings.interpolator).toBeInstanceOf(
      GlobeInertiaInterpolator
    );
    controller.finalize();
  }
);

test.each(['map', 'ball'] as const)(
  'GlobeController %s pan rebounds on the crossed side of the antimeridian',
  navigation => {
    for (const direction of [-1, 1]) {
      const controller = createController({
        controller: {
          navigation,
          maxBounds: [
            [-170, -80],
            [170, 80]
          ]
        },
        initialViewState: {longitude: 150 * direction}
      });
      controller.handleEvent(gesture('panstart'));
      controller.handleEvent(gesture('panmove', 50 - direction * 800));
      const overshoot = controller.props.longitude * direction;
      const endpoint = settle(controller).longitude * direction;
      expect(overshoot).toBeGreaterThan(endpoint);
      expect(endpoint).toBeGreaterThan(150);
      controller.handleEvent(gesture('panend', 50 - direction * 800));
      advance(controller, 75);
      expect(controller.props.longitude * direction).toBeGreaterThan(endpoint);
      expect(controller.props.longitude * direction).toBeLessThan(overshoot);
      advance(controller, 225);
      expect(controller.props.longitude * direction).toBeCloseTo(endpoint, 8);
      controller.finalize();
    }
  }
);

test('GlobeController follows the actual longitude of an upside-down ball drag', () => {
  const controller = createController({
    controller: {
      navigation: 'ball',
      maxBounds: [
        [-120, -80],
        [120, 80]
      ]
    },
    initialViewState: {zoom: 1, bearing: 180}
  });
  controller.handleEvent(gesture('panstart'));
  // The camera moves west even though the horizontal rotation angle is positive.
  for (const x of [-250, -400, -550, -700]) {
    controller.handleEvent(gesture('panmove', x));
    expect(controller.props.longitude).toBeLessThan(0);
  }
  controller.handleEvent(gesture('panend', -700));
  advance(controller, 300);
  expect(controller.props.longitude).toBeLessThan(0);
  controller.finalize();
});

test.each(['map', 'ball'] as const)(
  'GlobeController %s fling keeps its turn when only latitude is bounded',
  navigation => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    for (const direction of [-1, 1]) {
      const controller = createController({
        controller: {
          navigation,
          inertia: 900,
          maxBounds: [
            [-180, -60],
            [180, 60]
          ]
        }
      });
      controller.handleEvent(gesture('panstart'));
      controller.handleEvent(gesture('panmove', 50 - direction * 5));
      now += 16;
      controller.handleEvent(gesture('panmove', 50 - direction * 165));
      let previous = controller.props.longitude;
      controller.handleEvent(gesture('panend', 50 - direction * 165));
      let travel = 0;
      for (let frame = 0; frame < 12; frame++) {
        advance(controller, 75);
        const current = controller.props.longitude;
        const delta = ((current - previous + 540) % 360) - 180;
        expect(delta * direction).toBeGreaterThanOrEqual(-1e-9);
        travel += delta * direction;
        previous = current;
      }
      expect(travel).toBeGreaterThan(180);
      controller.finalize();
    }
  }
);

test.each([-1, 1])(
  'GlobeController bounded ball fling approaches the latitude limit in direction %s',
  direction => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const controller = createController({
      controller: {
        navigation: 'ball',
        inertia: 900,
        maxBounds: [
          [-180, -60],
          [180, 60]
        ]
      },
      initialViewState: {zoom: 2}
    });
    // An unrestricted spin would cross a pole and finish in the opposite hemisphere.
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', 50, 50 + direction * 5));
    now = 16;
    controller.handleEvent(gesture('panmove', 50, 50 + direction * 40));
    const releaseLatitude = controller.props.latitude * direction;
    controller.handleEvent(gesture('panend', 50, 50 + direction * 40));
    advance(controller, 75);
    expect(controller.props.latitude * direction).toBeGreaterThan(releaseLatitude);
    expect(controller.props.longitude).toBeCloseTo(0, 8);
    advance(controller, 825);
    expect(controller.props.latitude * direction).toBeGreaterThan(45);
    expect(controller.props.latitude * direction).toBeLessThanOrEqual(60);
    expect(controller.props.latitude).toBeCloseTo(settle(controller).latitude, 8);
    controller.finalize();
  }
);

test('GlobeController preserves globe scale throughout a longitude-bounded fling', () => {
  let now = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const controller = createController({
    controller: {
      navigation: 'map',
      rubberBand: false,
      inertia: 900,
      maxBounds: [
        [-170, -80],
        [170, 80]
      ]
    },
    initialViewState: {zoom: 2, minZoom: 2}
  });
  controller.handleEvent(gesture('panstart'));
  controller.handleEvent(gesture('panmove', 50, 55));
  now = 16;
  controller.handleEvent(gesture('panmove', 50, 70));
  controller.handleEvent(gesture('panend', 50, 70));
  advance(controller, 125);
  expect(controller.props.latitude).toBeGreaterThan(10);
  expect(controller.props.zoom).toBeCloseTo(
    2 + zoomAdjust(controller.props.latitude, true) - zoomAdjust(0, true),
    8
  );
  controller.finalize();
});

test.each([-1, 1])(
  'GlobeController clamps a wrapped position to the nearer edge on interval %s',
  direction => {
    const midpoint = 180 * direction;
    const controller = createController({
      controller: {
        maxBounds: [
          [midpoint - 10, -20],
          [midpoint + 10, 20]
        ]
      },
      initialViewState: {longitude: midpoint}
    });
    // On [170, 190], a position at -169 is just past 190. Mirror it on [-190, -170].
    const canonical = settle(controller, {...controller.props, longitude: -169 * direction});
    const unwrapped = settle(controller, {...controller.props, longitude: 191 * direction});
    expect(canonical.longitude * direction).toBeGreaterThan(180);
    expect(canonical.longitude).toBeCloseTo(unwrapped.longitude, 8);
    controller.finalize();
  }
);

test.each([-1, 1])(
  'GlobeController keeps the side of a long fling away from a wrapped edge %s',
  direction => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const midpoint = 180 * direction;
    const controller = createController({
      controller: {
        inertia: 900,
        maxBounds: [
          [midpoint - 10, -20],
          [midpoint + 10, 20]
        ]
      },
      initialViewState: {longitude: midpoint}
    });
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', 50 + direction * 5));
    now = 16;
    controller.handleEvent(gesture('panmove', 50 + direction * 140));
    const releaseLongitude = controller.props.longitude * direction;
    controller.handleEvent(gesture('panend', 50 + direction * 140));
    advance(controller, 900);
    expect(controller.props.longitude * direction).toBeLessThan(releaseLongitude);
    expect(controller.props.longitude * direction).toBeGreaterThanOrEqual(170);
    controller.finalize();
  }
);

test.each([350, -350, 710])('GlobeController accepts a periodic app longitude of %s', longitude => {
  const controller = createController({
    controller: {
      maxBounds: [
        [-170, -80],
        [170, 80]
      ]
    },
    initialViewState: {longitude}
  });
  const expected = longitude > 0 ? -10 : 10;
  expect(controller.props.longitude).toBeCloseTo(expected, 8);
  controller.setProps({...controller.props, longitude: -longitude, transitionDuration: 300});
  advance(controller, 150);
  expect(controller.props.longitude).toBeCloseTo(0, 8);
  advance(controller, 150);
  expect(controller.props.longitude).toBeCloseTo(-expected, 8);
  controller.finalize();
});

test.each(['none', 'pan', 'navigation'])(
  'GlobeController rebounds past 180 degrees on the same side with interruption=%s',
  interrupt => {
    const controller = createController({
      controller: {
        // With an asymmetric inset the elastic center can pass 180 degrees.
        maxBoundsPadding: {right: 45},
        maxBounds: [
          [-178, -80],
          [178, 80]
        ]
      },
      initialViewState: {longitude: 140, zoom: 1}
    });
    controller.handleEvent(gesture('panstart'));
    controller.handleEvent(gesture('panmove', -250));
    const overshoot = controller.props.longitude;
    expect(overshoot).toBeGreaterThan(180);
    controller.handleEvent(gesture('panend', -250));
    expect(controller.props.longitude).toBeCloseTo(overshoot, 8);
    if (interrupt !== 'none') {
      advance(controller, 5);
      expect(controller.props.longitude).toBeGreaterThan(180);
      if (interrupt === 'pan') {
        controller.handleEvent(gesture('panstart'));
        expect(controller.props.longitude).toBeGreaterThan(140);
        controller.handleEvent(gesture('panend'));
      } else {
        controller.setProps({...controller.props, navigation: 'ball'});
      }
      expect(controller.transitionManager.transition.inProgress).toBe(false);
    }
    advance(controller, 75);
    expect(controller.props.longitude).toBeLessThan(overshoot);
    expect(controller.props.longitude).toBeGreaterThan(140);
    advance(controller, 225);
    expect(controller.props.longitude).toBeGreaterThan(140);
    expect(controller.props.longitude).toBeLessThan(178);
    controller.finalize();
  }
);
