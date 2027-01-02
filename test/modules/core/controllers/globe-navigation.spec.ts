// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {GlobeController, GlobeView, GlobeViewport} from '@deck.gl/core';
import ViewManager from '@deck.gl/core/lib/view-manager';
import {Globe} from '@deck.gl/core/viewports/globe-util';
import {Timeline} from '@luma.gl/engine';
import {MAX_LATITUDE} from '@math.gl/geospatial/web-mercator';
import {createTestController} from './test-controller';

/** Camera properties used to compare consecutive frames. */
type ViewState = {longitude: number; latitude: number; bearing?: number};

/** Starting camera centered in the northern hemisphere. */
const VIEW_STATE = {width: 800, height: 600, longitude: 0, latitude: 75, zoom: 0, bearing: 0};
/** Controller state constructor for checking gestures without a running transition. */
const GlobeState = new GlobeController({} as any).ControllerState;

/** Generate a pointer or pinch event in viewport pixels. */
const makeEvent = (type: string, x = 400, y = 300, props = {}) => ({
  type,
  pointerType: type.startsWith('pinch') ? 'touch' : 'mouse',
  offsetCenter: {x, y},
  delta: -60,
  scale: 1,
  rotation: 0,
  deltaTime: 16,
  velocity: 0,
  velocityX: 0,
  velocityY: 0,
  srcEvent: {preventDefault() {}},
  stopPropagation() {},
  ...props
});

/** Create a controller and apply emitted camera updates. */
const makeController = (controller: object, viewState = {}) =>
  createTestController({
    view: new GlobeView({controller}),
    initialViewState: {...VIEW_STATE, ...viewState}
  });

/** Drag from the screen center to the given pixel. */
const drag = (controller, [x, y] = [480, 340]) => {
  controller.handleEvent(makeEvent('panstart'));
  controller.handleEvent(makeEvent('panmove', x, y));
  controller.handleEvent(makeEvent('panend', x, y));
};

/** Largest angle in degrees that the camera position or up vector turned between two view states */
function getFrameStep(a: ViewState, b: ViewState): number {
  const frameA = Globe.cameraFrame(a.longitude, a.latitude, a.bearing || 0);
  const frameB = Globe.cameraFrame(b.longitude, b.latitude, b.bearing || 0);
  const angle = (u: number[], v: number[]) =>
    Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * (180 / Math.PI);
  return Math.max(angle(frameA.position, frameB.position), angle(frameA.up, frameB.up));
}

/** Plays the active transition in 16ms frames */
function playTransition(controller, onFrame = () => {}) {
  const {transition} = controller.transitionManager;
  const startTime = transition._timeline.getTime();
  for (let elapsed = 16; transition.inProgress && elapsed < 2000; elapsed += 16) {
    transition._timeline.setTime(startTime + elapsed);
    controller.updateTransition();
    onFrame();
  }
}

// Characterization values from #10298's locked pan, before #10598 removed that path.
// Rotating the camera and the screen drag together must follow the same geographic path.
// [bearing, latitude, longitude, pan offset, expected longitude, latitude and zoom]
test.each([
  [0, -75, 0, [80, 40], [-7.368659198256055, -73.99256541637756, 3.0914803297151443]],
  [0, 0, 0, [80, 40], [-7.872233702373929, 3.890096841116076, 2.9966722242700756]],
  [0, 75, 0, [80, 40], [-8.41004469276098, 76.00617245907846, 2.901974064385081]],
  [90, 75, 0, [40, -80], [-8.41004469276098, 76.00617245907846, 2.901974064385081]],
  [0, 45, 179, [-120, 0], [-169.21902754903826, 45, 3]]
])(
  'GlobeState map pan keeps the locked v9 trajectory at bearing %s and latitude %s',
  (bearing, latitude, longitude, [dx, dy], expected) => {
    const makeViewport = props => new GlobeViewport(props);
    const state = new GlobeState({
      ...VIEW_STATE,
      latitude,
      longitude,
      bearing,
      zoom: 3,
      navigation: 'map',
      makeViewport
    });
    const props = state
      .panStart({pos: [400, 300]})
      .pan({pos: [400 + dx, 300 + dy]})
      .getViewportProps();
    [props.longitude, props.latitude, props.zoom].forEach((value, index) => {
      expect(value).toBeCloseTo(expected[index], 10);
    });
    expect(props.bearing).toBe(bearing);
  }
);

test.each([0, 45, 405])('GlobeController defaults to map navigation at bearing %s', bearing => {
  const [defaultController, mapController, ballController] = [
    true,
    {navigation: 'map'},
    {navigation: 'ball'}
  ].map(controller => makeController(controller, {bearing}));
  for (const controller of [defaultController, mapController, ballController])
    drag(controller, [500, 350]);

  for (const key of ['longitude', 'latitude', 'zoom', 'bearing']) {
    expect(defaultController.props[key], `default ${key} matches map navigation`).toBeCloseTo(
      mapController.props[key]
    );
  }
  expect(defaultController.props.bearing, 'map navigation keeps the bearing').toBeCloseTo(
    bearing % 360
  );
  expect(ballController.props.bearing, 'ball navigation turns the camera frame').not.toBeCloseTo(
    bearing % 360
  );
});

test.each([
  ['map', -1],
  ['map', 1],
  ['ball', -1],
  ['ball', 1]
] as const)('GlobeController %s drag toward pole %s', (navigation, direction) => {
  const controller = makeController({navigation}, {latitude: direction * 80, bearing: 360});
  controller.handleEvent(makeEvent('panstart'));
  let previous = controller.props;
  for (let index = 1; index <= 15; index++) {
    controller.handleEvent(makeEvent('panmove', 400, 300 + direction * index * 10));
    expect(getFrameStep(previous, controller.props), 'the camera moves continuously').toBeLessThan(
      2
    );
    expect(Number.isFinite(controller.props.zoom), 'zoom stays finite').toBe(true);
    previous = controller.props;
  }
  const {longitude, latitude, bearing} = controller.props;
  if (navigation === 'map') {
    expect(Math.abs(latitude), 'map drag reaches the latitude limit').toBeCloseTo(MAX_LATITUDE);
    expect(longitude, 'map drag stays in its hemisphere').toBeCloseTo(0);
    expect(bearing, 'map drag keeps the bearing').toBeCloseTo(0);
  } else {
    expect(Math.abs(longitude), 'ball drag crosses the pole').toBeCloseTo(180);
    expect(Math.abs(bearing), 'ball drag turns the camera frame').toBeCloseTo(180);
  }
});

test.each([
  {navigation: 'map', gesture: 'wheel'},
  {navigation: 'map', gesture: 'smooth wheel'},
  {navigation: 'map', gesture: 'dblclick'},
  {navigation: 'map', gesture: 'pinch'},
  {navigation: 'ball', gesture: 'wheel'},
  {navigation: 'ball', gesture: 'smooth wheel'},
  {navigation: 'ball', gesture: 'pinch'}
] as const)(
  'GlobeController $navigation $gesture zoom around a pointer near a pole',
  ({navigation, gesture}) => {
    // A rotated map camera must keep its bearing and latitude limit, including in transitions.
    const bearing = navigation === 'map' ? 35 : 0;
    for (const direction of [-1, 1]) {
      const controller = makeController(
        {navigation, zoomAround: 'pointer', scrollZoom: {smooth: gesture === 'smooth wheel'}},
        {latitude: direction * 80, zoom: 5, minZoom: 0, bearing}
      );
      const [x, y] = [550, 300 - direction * 220];
      const frames = [controller.props];
      const record = () => frames.push(controller.props);
      if (gesture === 'pinch') {
        controller.handleEvent(makeEvent('pinchstart', x, y, {deltaTime: 0}));
        for (let index = 1; index <= 16; index++) {
          controller.handleEvent(makeEvent('pinchmove', x, y, {scale: 0.85 ** index}));
          record();
        }
      } else {
        for (let index = 0; index < 4; index++) {
          controller.handleEvent(makeEvent(gesture === 'dblclick' ? 'dblclick' : 'wheel', x, y));
          record();
          playTransition(controller, record);
        }
      }

      for (let index = 1; index < frames.length; index++) {
        const frame = frames[index];
        expect(
          getFrameStep(frames[index - 1], frame),
          'the camera moves continuously'
        ).toBeLessThan(15);
        if (navigation === 'map') {
          expect(frame.bearing, 'map zoom keeps the bearing').toBeCloseTo(bearing);
          expect(Math.abs(frame.latitude), 'map zoom stays off the pole').toBeLessThanOrEqual(
            MAX_LATITUDE + 1e-9
          );
        }
      }
      expect(frames[frames.length - 1].longitude, 'zoom steers toward the pointer').not.toBeCloseTo(
        0
      );
    }
  }
);

test.each(['dblclick', 'wheel'])(
  'GlobeController map %s transition toward a pointer past the pole stays on its path',
  type => {
    // The pointer is past the latitude limit, so the zoom ends around the center. Each frame
    // must stay between the start and the end instead of swinging toward the pointer.
    const controller = makeController(
      {navigation: 'map', zoomAround: 'pointer', scrollZoom: {smooth: true}},
      {latitude: 83, zoom: 1, bearing: 35}
    );
    const start = controller.props;
    const frames: any[] = [];
    controller.handleEvent(makeEvent(type, 300, 150, {delta: 60}));
    playTransition(controller, () => frames.push(controller.props));
    const end = frames[frames.length - 1];
    for (const frame of frames) {
      for (const key of ['longitude', 'latitude']) {
        const [min, max] = [start[key], end[key]].sort((a, b) => a - b);
        expect(frame[key], key).toBeGreaterThanOrEqual(min - 1e-6);
        expect(frame[key], key).toBeLessThanOrEqual(max + 1e-6);
      }
    }
  }
);

test.each(['map', 'ball'] as const)(
  'GlobeController %s center zoom keeps the camera position',
  navigation => {
    const controller = makeController(
      {navigation, zoomAround: 'center'},
      {longitude: 30, latitude: 80, zoom: 5, bearing: 35}
    );
    controller.handleEvent(makeEvent('wheel', 550, 100));
    expect(controller.props.longitude).toBeCloseTo(30);
    expect(controller.props.latitude).toBeCloseTo(80);
    expect(controller.props.bearing).toBeCloseTo(35);
    expect(controller.props.zoom).not.toBe(5);
  }
);

test.each(['map', 'ball'] as const)(
  'GlobeController %s pointer zoom works on the high-zoom viewport',
  navigation => {
    const view = new GlobeView({controller: {navigation, zoomAround: 'pointer'}});
    const controller = createTestController({
      view,
      initialViewState: {...VIEW_STATE, latitude: 45, zoom: 14, bearing: 35}
    });
    expect(
      view.makeViewport({width: 800, height: 600, viewState: controller.props})
    ).not.toBeInstanceOf(GlobeViewport);
    controller.handleEvent(makeEvent('wheel', 550, 150));
    expect(controller.props.zoom).not.toBeCloseTo(14);
    expect(controller.props.longitude, 'zoom steers toward the pointer').not.toBe(0);
    expect(controller.props.bearing).toBeCloseTo(35);
  }
);

test.each([
  ['map', -75],
  ['map', 75],
  ['ball', -75],
  ['ball', 75]
] as const)('GlobeController %s inertia from latitude %s', (navigation, latitude) => {
  const bearing = navigation === 'map' ? 35 : 0;
  const controller = makeController({navigation, inertia: 600}, {latitude, bearing});
  const direction = Math.sign(latitude);
  const dx = navigation === 'map' ? 10 : 0;
  controller.handleEvent(makeEvent('panstart'));
  for (let index = 1; index <= 5; index++) {
    controller.handleEvent(makeEvent('panmove', 400 + index * dx, 300 + direction * index * 10));
  }
  controller._panHistory.forEach((sample, index) => {
    sample.timestamp = index * 16;
  });
  const velocity =
    navigation === 'map' ? {velocity: Math.SQRT2, velocityX: 1, velocityY: direction} : {};
  controller.handleEvent(makeEvent('panend', 400 + 5 * dx, 300 + direction * 50, velocity));
  expect(controller.transitionManager.transition.inProgress, 'release starts inertia').toBe(true);
  playTransition(controller, () => {
    if (navigation === 'map') {
      expect(controller.props.bearing, 'map inertia keeps the bearing').toBeCloseTo(bearing);
      expect(Math.abs(controller.props.latitude), 'map inertia stays off the pole').toBeLessThan(
        90
      );
    }
  });
  if (navigation === 'ball') {
    expect(Math.abs(controller.props.longitude), 'ball inertia crosses the pole').toBeCloseTo(180);
    expect(Math.abs(controller.props.bearing), 'ball inertia turns the camera frame').toBeCloseTo(
      180
    );
  }
});

test('GlobeController map navigation still rotates on explicit rotate gestures', () => {
  const controller = makeController({navigation: 'map', dragMode: 'rotate'}, {bearing: 35});
  drag(controller, [480, 300]);
  expect(controller.props.bearing, 'rotate drag changes the bearing').not.toBeCloseTo(35);

  const keyboard = makeController({navigation: 'map'}, {bearing: 45});
  const pressKey = (code: string, shiftKey = false) => {
    keyboard.handleEvent({type: 'keydown', srcEvent: {code, shiftKey}});
    playTransition(keyboard);
  };
  for (const code of ['ArrowUp', 'ArrowLeft', 'Minus', 'Equal']) pressKey(code);
  expect(keyboard.props.bearing, 'keyboard movement keeps the bearing').toBeCloseTo(45);
  pressKey('ArrowRight', true);
  pressKey('ArrowUp');
  expect(keyboard.props.bearing, 'shift+arrow rotates').toBeCloseTo(60);
});

test('GlobeController applies navigation changes to the next gesture', () => {
  const controller = makeController(
    {navigation: 'map', zoomAround: 'pointer', scrollZoom: {smooth: true}},
    {zoom: 1, bearing: 45}
  );
  drag(controller);
  expect(controller.props.bearing, 'map drag keeps the bearing').toBeCloseTo(45);

  controller.handleEvent(makeEvent('wheel', 550, 150));
  const {transition} = controller.transitionManager;
  expect(transition.inProgress).toBe(true);
  controller.setProps({...controller.props, navigation: 'ball'});
  expect(transition.inProgress, 'switching cancels the running transition').toBe(false);
  drag(controller);
  expect(controller.props.bearing, 'ball drag turns the camera frame').not.toBeCloseTo(45);

  const ballBearing = controller.props.bearing;
  controller.setProps({...controller.props, navigation: 'map'});
  drag(controller);
  expect(controller.props.bearing, 'map drag keeps the new bearing').toBeCloseTo(ballBearing);
});

test.each([
  {navigation: 'map', gesture: 'pinch'},
  {navigation: 'ball', gesture: 'pinch'},
  {navigation: 'map', gesture: 'dblclickdrag'},
  {navigation: 'ball', gesture: 'dblclickdrag'}
] as const)(
  'GlobeController switching from $navigation cancels an active $gesture',
  ({navigation, gesture}) => {
    const controller = makeController(
      {navigation, zoomAround: 'center', doubleClickDragZoom: true},
      {latitude: 45, zoom: 5, bearing: 35}
    );
    const zoomEvent = (phase: string, scale: number) =>
      makeEvent(`${gesture}${phase}`, 400, 300, {
        pointerType: 'touch',
        scale,
        deltaTime: phase === 'start' ? 0 : 16
      });
    controller.handleEvent(zoomEvent('start', 1));
    controller.handleEvent(zoomEvent('move', 1.2));
    controller.setProps({...controller.props, navigation: navigation === 'map' ? 'ball' : 'map'});
    const {zoom} = controller.props;
    controller.handleEvent(zoomEvent('move', 1.2));
    expect(controller.props.zoom, 'the old gesture scale is not applied again').toBeCloseTo(zoom);
    controller.handleEvent(zoomEvent('end', 1.2));
    controller.handleEvent(zoomEvent('start', 1));
    controller.handleEvent(zoomEvent('move', 1.2));
    expect(controller.props.zoom, 'a new gesture zooms').toBeGreaterThan(zoom);
  }
);

test('GlobeController navigation change reports the view state on screen', () => {
  // A controlled app shows each emitted view state on its next render, so the emitted
  // old view state must be the inertia frame on screen, not the inertia destination.
  const view = new GlobeView({controller: {navigation: 'ball', inertia: 500}});
  const updates: any[] = [];
  const controller = new GlobeController({
    timeline: new Timeline(),
    onViewStateChange: update => {
      updates.push(update);
    },
    onStateChange: () => {},
    makeViewport: viewState => view.makeViewport({width: 800, height: 600, viewState})
  } as any);
  let props: any = {...view.controller, id: 'test-view', x: 0, y: 0, ...VIEW_STATE, zoom: 3};
  const render = () => {
    props = {...props, ...updates[updates.length - 1].viewState};
    controller.setProps(props);
  };
  controller.setProps(props);

  const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
  controller.handleEvent(makeEvent('panstart'));
  controller.handleEvent(makeEvent('panmove', 420, 300));
  render();
  now.mockReturnValue(1016);
  controller.handleEvent(makeEvent('panmove', 440, 300));
  render();
  controller.handleEvent(makeEvent('panend', 440, 300));
  now.mockRestore();
  render();
  expect(controller.transitionManager.transition.inProgress, 'inertia started').toBe(true);
  const displayed = updates[updates.length - 1].viewState;
  expect(displayed.longitude).not.toBeCloseTo(props.longitude, 3);

  updates.length = 0;
  controller.setProps({...props, navigation: 'map'});
  expect(updates).toHaveLength(1);
  const {oldViewState, viewState} = updates[0];
  for (const key of ['longitude', 'latitude', 'zoom', 'bearing']) {
    expect(oldViewState[key], key).toBeCloseTo(displayed[key], 10);
    expect(viewState[key], key).toBeCloseTo(displayed[key], 10);
  }
  expect(controller.transitionManager.transition.inProgress).toBe(false);
  expect([oldViewState.navigation, viewState.navigation]).toEqual(['ball', 'map']);
  controller.finalize();
});

test.each([-90, 90])(
  'GlobeController map navigation starts at latitude %s without jumping',
  latitude => {
    for (const zoomAround of ['center', 'pointer']) {
      const controller = makeController({zoomAround}, {latitude, zoom: 2});
      controller.handleEvent(makeEvent('wheel'));
      expect(controller.props.latitude, 'center zoom preserves the pole').toBeCloseTo(latitude, 8);
      expect(controller.props.zoom).not.toBeCloseTo(2);
      controller.handleEvent(makeEvent('panstart'));
      controller.handleEvent(makeEvent('panmove', 400, 300 - Math.sign(latitude) * 10));
      expect(Math.abs(controller.props.latitude), 'drag moves away from the pole').toBeLessThan(90);
      expect(Math.abs(controller.props.latitude), 'no jump to the latitude limit').toBeGreaterThan(
        89
      );
      expect(controller.props.longitude).toBeCloseTo(0, 8);
      controller.handleEvent(makeEvent('panmove', 400, 300 + Math.sign(latitude) * 10));
      expect(controller.props.latitude, 'drag stops at the pole').toBeCloseTo(latitude, 8);
      controller.finalize();
    }
  }
);

test('GlobeController keeps the polar camera when switching to map navigation', () => {
  const controller = makeController({navigation: 'ball'}, {latitude: 89, zoom: 3, bearing: 45});
  controller.setProps({...controller.props, navigation: 'map'});
  expect(controller.props.latitude).toBeCloseTo(89, 8);
  controller.finalize();
});

test.each([true, {inertia: true}] as const)(
  'GlobeView restores map navigation when navigation is removed from controller %j',
  nextController => {
    const viewManager = new ViewManager({
      views: [new GlobeView({id: 'globe', controller: {navigation: 'ball'}})],
      viewState: {...VIEW_STATE, bearing: 45},
      width: 800,
      height: 600,
      timeline: new Timeline(),
      eventManager: null,
      onViewStateChange: ({viewState, oldViewState}) => {
        // Saving a camera should not persist the controller's navigation mode.
        expect(viewState).not.toHaveProperty('navigation');
        expect(oldViewState).not.toHaveProperty('navigation');
        viewManager.setProps({viewState});
      }
    });
    const controller = viewManager.controllers.globe!;
    drag(controller);
    const {bearing} = controller.props;
    expect(bearing, 'ball drag turns the camera frame').not.toBeCloseTo(45);

    viewManager.setProps({views: [new GlobeView({id: 'globe', controller: nextController})]});
    expect(viewManager.controllers.globe, 'the controller is reused').toBe(controller);
    drag(controller);
    expect(controller.props.bearing, 'map drag keeps the bearing').toBeCloseTo(bearing);
    viewManager.finalize();
  }
);
