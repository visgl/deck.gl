// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {MapView, TerrainController, log} from '@deck.gl/core';
import ViewManager from '@deck.gl/core/lib/view-manager';
import {equals} from '@math.gl/core/matrix';
import {EventManager} from 'mjolnir.js';
import type {CanvasContext} from '@luma.gl/core';
import {Timeline} from '@luma.gl/engine';

test('ViewManager#constructor', () => {
  const viewManager = new ViewManager({
    views: [new MapView({id: 'map'})],
    viewState: {longitude: -122, latitude: 38, zoom: 12},
    width: 100,
    height: 100
  });
  expect(viewManager, 'ViewManager is constructed').toBeTruthy();

  viewManager.finalize();
});

test('ViewManager#getView, getViewState, getViewport', () => {
  const mainView = new MapView({id: 'main'});
  const minimapView = new MapView({id: 'minimap', width: '10%', height: '10%', x: '5%', y: '5%'});

  const viewManager = new ViewManager({
    views: [mainView, minimapView],
    viewState: {
      longitude: -122,
      latitude: 38,
      zoom: 12,
      pitch: 30,
      minimap: {longitude: -122, latitude: 38, zoom: 8}
    },
    width: 100,
    height: 100
  });

  expect(viewManager.getViews(), 'returns view map').toEqual({
    main: mainView,
    minimap: minimapView
  });

  expect(viewManager.getView('main'), 'returns correct view').toBe(mainView);
  expect(viewManager.getView('minimap'), 'returns correct view').toBe(minimapView);

  expect(viewManager.getViewState('main').zoom, 'returns correct view state').toBe(12);
  expect(viewManager.getViewState('minimap').zoom, 'returns correct view state').toBe(8);

  expect(
    viewManager.getViewports().map(v => v.id),
    'returns all viewports'
  ).toEqual(['main', 'minimap']);
  expect(
    viewManager.getViewports({x: 10, y: 10}).map(v => v.id),
    'returns correct viewports'
  ).toEqual(['main', 'minimap']);
  expect(
    viewManager.getViewports({x: 50, y: 50}).map(v => v.id),
    'returns correct viewports'
  ).toEqual(['main']);

  expect(viewManager.getViewport('main').id, 'returns correct viewport').toBe('main');
  expect(viewManager.getViewport('minimap').id, 'returns correct viewport').toBe('minimap');

  viewManager.finalize();
});

test('ViewManager#unproject', () => {
  const mainView = new MapView({id: 'main'});
  const minimapView = new MapView({id: 'minimap', width: '10%', height: '10%', x: '5%', y: '5%'});

  const viewManager = new ViewManager({
    views: [mainView, minimapView],
    viewState: {
      longitude: -122,
      latitude: 38,
      zoom: 12,
      pitch: 30,
      minimap: {longitude: -122, latitude: 38, zoom: 8}
    },
    width: 100,
    height: 100
  });

  expect(equals(viewManager.unproject([50, 50]), [-122, 38]), 'viewManager.unproject').toBeTruthy();
  expect(equals(viewManager.unproject([10, 10]), [-122, 38]), 'viewManager.unproject').toBeTruthy();

  viewManager.finalize();
});

/* eslint-disable max-statements */
test('ViewManager#controllers', () => {
  const mainView = new MapView({id: 'main', controller: true});
  const mainViewDisabled = new MapView({id: 'main', controller: false});
  const minimapView = new MapView({
    id: 'minimap',
    width: '10%',
    height: '10%',
    x: '5%',
    y: '5%',
    controller: true
  });
  const minimapViewDisabled = new MapView({
    id: 'minimap',
    width: '10%',
    height: '10%',
    x: '5%',
    y: '5%',
    controller: false
  });

  const viewManager = new ViewManager({
    views: [mainViewDisabled, minimapView],
    viewState: {
      longitude: -122,
      latitude: 38,
      zoom: 12,
      pitch: 30,
      minimap: {longitude: -122, latitude: 38, zoom: 8}
    },
    width: 100,
    height: 100
  });

  expect(viewManager.controllers.main, 'main controller is disabled').toBeFalsy();
  expect(viewManager.controllers.minimap, 'minimap controller is constructed').toBeTruthy();

  const viewport = viewManager.controllers.minimap.makeViewport(
    viewManager.controllers.minimap.props
  );
  expect(
    viewport.viewProjectionMatrix.every(Number.isFinite),
    'makeViewport returns valid viewport'
  ).toBeTruthy();

  // Enable main controller
  let oldControllers = viewManager.controllers;
  viewManager.setProps({views: [mainView, minimapView]});
  expect(viewManager.controllers.main, 'main controller is constructed').toBeTruthy();
  expect(viewManager.controllers.minimap, 'minimap controller is persistent').toBe(
    oldControllers.minimap
  );

  // Update viewport dimensions
  oldControllers = viewManager.controllers;
  viewManager.setProps({width: 200, height: 100});
  expect(viewManager.controllers.main, 'main controller is persistent').toBe(oldControllers.main);
  expect(viewManager.controllers.minimap, 'minimap controller is persistent').toBe(
    oldControllers.minimap
  );

  // Disable minimap controller
  viewManager.setProps({views: [mainView, minimapViewDisabled]});
  expect(viewManager.controllers.main, 'main controller is persistent').toBe(oldControllers.main);
  expect(viewManager.controllers.minimap, 'minimap controller is removed').toBeFalsy();

  // Enable minimap controller
  viewManager.setProps({views: [mainView, minimapView]});
  expect(viewManager.controllers.main, 'main controller is invalidated').not.toBe(
    oldControllers.main
  );
  expect(viewManager.controllers.minimap, 'minimap controller is recreated').toBeTruthy();

  viewManager.finalize();
  expect(
    viewManager.controllers.main || viewManager.controllers.minimap,
    'controllers are deleted'
  ).toBeFalsy();
});

test('ViewManager keeps the top view first when its controller type changes', () => {
  const element = document.createElement('div');
  const eventManager = new EventManager(element);
  const main = new MapView({id: 'main', controller: true});
  const inset = {id: 'inset', width: 50, height: 50};
  const changedViews: string[] = [];
  const viewManager = new ViewManager({
    eventManager,
    views: [main, new MapView({...inset, controller: {type: TerrainController}})],
    viewState: {longitude: -122, latitude: 38, zoom: 12},
    width: 100,
    height: 100,
    onViewStateChange: ({viewId}) => changedViews.push(viewId)
  });
  try {
    const finalize = vi.spyOn(viewManager.controllers.inset!, 'finalize');
    viewManager.setProps({views: [main, new MapView({...inset, controller: true})]});
    expect(finalize).toHaveBeenCalledOnce();

    // Zoom inside the inset, then over the part of the main view it leaves exposed.
    changedViews.length = 0;
    for (const clientX of [25, 75]) {
      element.dispatchEvent(new WheelEvent('wheel', {clientX, clientY: 25, deltaY: -120}));
    }
    expect(changedViews).toEqual(['inset', 'main']);
  } finally {
    viewManager.finalize();
    eventManager.destroy();
  }
});

test.each([100, 150])(
  'TerrainController#keeps the camera stable when a recreated controller samples %i m',
  async altitude => {
    vi.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
    const main = new MapView({id: 'main', controller: {type: TerrainController}});
    const inset = {id: 'inset', width: 50, height: 50};
    const initial = {longitude: 0, latitude: 0, zoom: 15, pitch: 50};
    const onViewStateChange = vi.fn();
    const pickPositionAsync = vi.fn(async (x: number, y: number, viewId: string) =>
      viewId === 'main' ? {coordinate: [0, 0, 100]} : null
    );
    const viewManager = new ViewManager({
      timeline: new Timeline(),
      views: [main, new MapView({...inset, controller: {type: TerrainController}})],
      viewState: {main: initial, inset: initial},
      width: 400,
      height: 300,
      onViewStateChange,
      pickPositionAsync
    });
    try {
      onViewStateChange.mockClear();
      await vi.advanceTimersByTimeAsync(20);
      const rebased = onViewStateChange.mock.calls[0][0].viewState;
      expect(rebased.position).toEqual([0, 0, 100]);

      // Changing the inset's controller recreates the lower controller to keep event order.
      viewManager.setProps({
        views: [main, new MapView({...inset, controller: true})],
        viewState: {main: rebased, inset: initial}
      });
      const cameraZ = viewManager.getViewport('main')!.cameraPosition[2];
      onViewStateChange.mockClear();
      pickPositionAsync.mockClear().mockResolvedValue({coordinate: [0, 0, altitude]});
      await vi.advanceTimersByTimeAsync(20);
      expect(pickPositionAsync).toHaveBeenCalledExactlyOnceWith(200, 150, 'main');
      if (altitude === 100) {
        expect(onViewStateChange).not.toHaveBeenCalled();
      } else {
        const next = onViewStateChange.mock.calls[0][0].viewState;
        expect(next.position).toEqual([0, 0, altitude]);
        viewManager.setProps({viewState: {main: next, inset: initial}});
        expect(viewManager.getViewport('main')!.cameraPosition[2]).toBeCloseTo(cameraZ, 8);
      }
    } finally {
      viewManager.finalize();
      vi.useRealTimers();
    }
  }
);

test.each(['move', 'jump', 'drag', 'replace', 'finalize', 'equal bounds', 'invalid altitude'])(
  'TerrainController#handles a pending center pick after %s',
  async change => {
    vi.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
    const viewState = {longitude: -122, latitude: 38, zoom: 15, pitch: 50};
    const onViewStateChange = vi.fn();
    let resolvePick!: (result: {coordinate: number[]}) => void;
    const pending = new Promise<{coordinate: number[]}>(resolve => {
      resolvePick = resolve;
    });
    const pickPositionAsync = vi.fn(() => pending);
    const makeView = () =>
      new MapView({
        id: 'map',
        x: 10,
        width: 200,
        controller: {
          type: TerrainController,
          maxBounds: [
            [-123, 37],
            [-121, 39]
          ]
        }
      });
    const viewManager = new ViewManager({
      timeline: new Timeline(),
      eventManager: null,
      views: [makeView()],
      viewState,
      width: 400,
      height: 300,
      onViewStateChange,
      pickPositionAsync
    });
    try {
      vi.advanceTimersByTime(600);
      expect(pickPositionAsync).toHaveBeenCalledExactlyOnceWith(110, 150, 'map');
      if (change === 'move') {
        for (const frame of [1, 2]) {
          vi.advanceTimersToNextFrame();
          viewManager.setProps({
            viewState: {
              ...viewState,
              longitude: viewState.longitude + frame * 0.00001,
              zoom: 15 + frame / 2,
              bearing: 15 * frame
            }
          });
        }
      } else if (change === 'jump') {
        viewManager.setProps({viewState: {...viewState, longitude: -121.5}});
      } else if (change === 'drag') {
        vi.spyOn(viewManager.controllers.map!, 'isDragging').mockReturnValue(true);
      } else if (change === 'replace') {
        viewManager.setProps({views: [new MapView({id: 'map', controller: true})]});
      } else if (change === 'equal bounds') {
        viewManager.setProps({views: [makeView()]});
      } else if (change === 'finalize') {
        viewManager.finalize();
      }
      const before = viewManager.getViewport('map');
      onViewStateChange.mockClear();
      resolvePick({coordinate: [-122, 38, change === 'invalid altitude' ? NaN : 100]});
      await pending;
      if (change === 'move' || change === 'equal bounds') {
        expect(onViewStateChange).toHaveBeenCalledTimes(1);
        const next = onViewStateChange.mock.calls[0][0].viewState;
        expect(next.position).toEqual([0, 0, 100]);
        expect(next.bearing).toBe(change === 'move' ? 30 : 0);
        viewManager.setProps({viewState: next});
        const after = viewManager.getViewport('map')!;
        const driftMeters = after.cameraPosition.map(
          (value, axis) =>
            (value - before!.cameraPosition[axis]) * after.distanceScales.metersPerUnit[axis]
        );
        expect(Math.hypot(...driftMeters)).toBeLessThan(0.01);
      } else {
        expect(onViewStateChange).not.toHaveBeenCalled();
      }
      if (change === 'jump') {
        // The previous location's height must not initialize the new camera.
        pickPositionAsync.mockResolvedValue({coordinate: [-121.5, 38, 150]});
        await vi.advanceTimersByTimeAsync(520);
        expect(onViewStateChange.mock.calls[0][0].viewState.position).toEqual([0, 0, 150]);
      }
      if (change === 'replace' || change === 'finalize') {
        vi.advanceTimersByTime(600);
        expect(pickPositionAsync).toHaveBeenCalledTimes(1);
      }
    } finally {
      viewManager.finalize();
      vi.useRealTimers();
    }
  }
);

test('TerrainController#keeps a controlled zoom running when a center pick resolves', async () => {
  vi.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
  const timeline = new Timeline();
  const viewState = {longitude: -122, latitude: 38, zoom: 14, pitch: 50};
  const onViewStateChange = vi.fn();
  const viewManager = new ViewManager({
    timeline,
    views: [new MapView({id: 'map', controller: {type: TerrainController}})],
    viewState,
    width: 400,
    height: 300,
    onViewStateChange,
    pickPositionAsync: vi
      .fn()
      .mockResolvedValueOnce({coordinate: [-122, 38, 100]})
      .mockResolvedValueOnce({coordinate: [-122, 38, 150]})
  });
  try {
    onViewStateChange.mockImplementation(({viewState}) => viewManager.setProps({viewState}));
    vi.advanceTimersToNextFrame();
    viewManager.setProps({viewState: {...viewState, zoom: 15, transitionDuration: 400}});
    timeline.setTime(200);
    viewManager.updateViewStates();
    expect(viewManager.getViewport('map')!.zoom).toBeCloseTo(14.5);
    await vi.advanceTimersByTimeAsync(0);
    expect(viewManager.getTransitionTarget('map')?.remainingTime).toBe(200);

    timeline.setTime(400);
    viewManager.updateViewStates();
    expect(viewManager.getViewport('map')!.zoom).toBeCloseTo(15);
    await vi.advanceTimersByTimeAsync(520);
    expect(viewManager.getViewport('map')!.position[2]).toBe(150);
  } finally {
    viewManager.finalize();
    vi.useRealTimers();
  }
});

test('ViewManager#duplicate view ids', () => {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  const proto = ViewManager.prototype as unknown as {_createController: (...args) => any};
  const createController = proto._createController;
  const controllers: {controller: any; finalized: boolean}[] = [];
  proto._createController = function (...args) {
    const controller = createController.apply(this, args);
    const record = {controller, finalized: false};
    const finalize = controller.finalize.bind(controller);
    controller.finalize = () => {
      record.finalized = true;
      finalize();
    };
    controllers.push(record);
    return controller;
  };

  try {
    const makeViews = () => [
      new MapView({id: 'main', controller: true, width: '50%'}),
      new MapView({id: 'main', controller: true, x: '50%', width: '50%'})
    ];
    const viewManager = new ViewManager({
      views: makeViews(),
      viewState: {longitude: -122, latitude: 38, zoom: 12},
      width: 200,
      height: 100
    });

    expect(warn).toHaveBeenCalledWith('Multiple views with same id main');
    expect(viewManager.getViewports(), 'both views are drawn').toHaveLength(2);
    expect(controllers, 'only the first view gets a controller').toHaveLength(1);
    expect(viewManager.controllers.main.props.x, 'the controller belongs to the first view').toBe(
      0
    );

    warn.mockClear();
    viewManager.setProps({viewState: {longitude: -121, latitude: 38, zoom: 12}});
    expect(warn, 'view state changes do not warn again').not.toHaveBeenCalled();

    viewManager.setProps({views: makeViews(), width: 300, height: 100});
    expect(controllers, 'the controller is reused').toHaveLength(1);
    expect(warn, 'unchanged views do not warn again').not.toHaveBeenCalled();

    // The same view instance passed twice is drawn twice but controlled once
    const view = new MapView({id: 'shared', controller: true});
    viewManager.setProps({
      views: [view, view],
      viewState: {longitude: -122, latitude: 38, zoom: 12}
    });
    expect(viewManager.getViewports()).toHaveLength(2);
    expect(
      controllers.filter(record => !record.finalized),
      'one live controller'
    ).toHaveLength(1);

    viewManager.finalize();
    expect(
      controllers.every(record => record.finalized),
      'every controller is finalized'
    ).toBeTruthy();
  } finally {
    proto._createController = createController;
    warn.mockRestore();
  }
});

test('ViewManager#controller without a matching view state', () => {
  // A deck created with `controller: true`, a per-view `initialViewState` and no `views` (a
  // widget will provide them) starts out with a default view whose state cannot be resolved
  const viewState = {
    a: {longitude: -122, latitude: 38, zoom: 12},
    b: {longitude: -73, latitude: 40, zoom: 6}
  };
  const viewManager = new ViewManager({
    views: [new MapView({id: 'default-view', controller: true})],
    viewState,
    width: 100,
    height: 100
  });
  expect(viewManager.controllers['default-view'], 'no controller without a view state').toBeFalsy();
  expect(viewManager.getViewports(), 'viewport is still built').toHaveLength(1);

  // The controller is created once a view state for the view arrives
  viewManager.setProps({
    viewState: {...viewState, 'default-view': {longitude: 0, latitude: 0, zoom: 1}}
  });
  expect(
    viewManager.controllers['default-view'],
    'controller created with late view state'
  ).toBeTruthy();
  viewManager.setProps({viewState});

  viewManager.setProps({
    views: [new MapView({id: 'a', controller: true}), new MapView({id: 'b', controller: true})]
  });
  expect(viewManager.controllers.a, 'controller a is constructed').toBeTruthy();
  expect(viewManager.controllers.b, 'controller b is constructed').toBeTruthy();

  // A view that fully defines its own view state does not need an entry in the keyed map
  viewManager.setProps({
    views: [
      new MapView({
        id: 'own-state',
        controller: true,
        viewState: {longitude: 0, latitude: 0, zoom: 3}
      })
    ]
  });
  expect(
    viewManager.controllers['own-state'],
    'view-owned state keeps its controller'
  ).toBeTruthy();

  viewManager.finalize();
});

test('ViewManager#update view props', () => {
  let viewStateChangedEvent;

  const viewManager = new ViewManager({
    views: [new MapView({id: 'main', controller: true, width: '50%'})],
    onViewStateChange: evt => (viewStateChangedEvent = evt),
    viewState: {
      longitude: -122,
      latitude: 38,
      zoom: 1
    },
    width: 100,
    height: 100
  });

  // Scroll at the viewport center
  viewManager.controllers.main.handleEvent(
    mockControllerEvent('wheel', 25, 50, {
      delta: 10
    })
  );

  expect(
    equals(viewStateChangedEvent.viewState.longitude, -122),
    'Map center is calculated correctly'
  ).toBeTruthy();

  viewManager.setProps({
    views: [new MapView({id: 'main', controller: true, width: '100%'})]
  });

  // Scroll at the viewport center
  viewManager.controllers.main.handleEvent(
    mockControllerEvent('wheel', 50, 50, {
      delta: 10
    })
  );

  expect(
    equals(viewStateChangedEvent.viewState.longitude, -122),
    'Map center is calculated correctly'
  ).toBeTruthy();

  viewManager.finalize();
});

test('ViewManager#view state changes leave out controller options the app did not supply', () => {
  /** The last change a controller reported. */
  let change;
  /** The app's controlled view state. */
  let viewState: Record<string, any> = {longitude: -74, latitude: 40.7, zoom: 12};

  const viewManager = new ViewManager({
    views: [new MapView({id: 'main', controller: true})],
    onViewStateChange: evt => (change = evt),
    viewState,
    width: 100,
    height: 100
  });

  viewManager.controllers.main.handleEvent(mockControllerEvent('wheel', 50, 50, {delta: 10}));
  expect(change.viewState.zoom, 'the wheel zooms in').toBeGreaterThan(12);
  for (const key of ['maxBounds', 'maxBoundsPadding', 'rubberBand']) {
    expect(key in change.viewState, `${key} is not in the view state`).toBe(false);
    expect(key in change.oldViewState, `${key} is not in the old view state`).toBe(false);
  }

  // An app saves the view state as JSON, restores it, and moves the camera
  viewState = {
    ...JSON.parse(JSON.stringify(change.viewState)),
    longitude: 30,
    latitude: 10,
    zoom: 4
  };
  viewManager.setProps({viewState});
  viewManager.controllers.main.handleEvent(mockControllerEvent('wheel', 50, 50, {delta: 10}));
  expect(
    equals(change.viewState.longitude, 30) && equals(change.viewState.latitude, 10),
    'the restored view state keeps the center the app set'
  ).toBeTruthy();

  viewManager.finalize();
});

test('ViewManager#view state changes keep controller options from the view state', () => {
  /** The last change a controller reported. */
  let change;
  /** Bounds the app keeps in its view state. */
  const maxBounds = [
    [-75, 40],
    [-73, 41]
  ];

  const viewManager = new ViewManager({
    views: [new MapView({id: 'main', controller: true})],
    onViewStateChange: evt => (change = evt),
    viewState: {longitude: -74, latitude: 40.7, zoom: 12, maxBounds},
    width: 100,
    height: 100
  });

  viewManager.controllers.main.handleEvent(mockControllerEvent('wheel', 50, 50, {delta: 10}));
  expect(change.viewState.maxBounds, 'maxBounds from the view state is kept').toEqual(maxBounds);
  expect('rubberBand' in change.viewState, 'rubberBand is not in the view state').toBe(false);

  viewManager.finalize();
});

test('ViewManager#view state changes leave out options from the controller prop', () => {
  /** The last change a controller reported. */
  let change;

  const viewManager = new ViewManager({
    views: [
      new MapView({
        id: 'main',
        controller: {
          maxBounds: [
            [-75, 40],
            [-73, 41]
          ],
          rubberBand: true
        }
      })
    ],
    onViewStateChange: evt => (change = evt),
    viewState: {longitude: -74, latitude: 40.7, zoom: 12},
    width: 100,
    height: 100
  });

  viewManager.controllers.main.handleEvent(mockControllerEvent('wheel', 50, 50, {delta: 10}));
  expect(change.viewState.zoom, 'the wheel zooms in').toBeGreaterThan(12);
  expect('maxBounds' in change.viewState, 'maxBounds is not in the view state').toBe(false);
  expect('rubberBand' in change.viewState, 'rubberBand is not in the view state').toBe(false);

  viewManager.finalize();
});

test('ViewManager#routes controllers by canvas event manager', () => {
  const defaultEventManager = new EventManager(document.createElement('div'));
  const leftEventManager = new EventManager(document.createElement('div'));
  const rightEventManager = new EventManager(document.createElement('div'));
  const replacementRightEventManager = new EventManager(document.createElement('div'));
  const leftView = new MapView({id: 'left', canvasId: 'left-canvas', controller: true});
  const rightView = new MapView({id: 'right', canvasId: 'right-canvas', controller: true});

  const viewManager = new ViewManager({
    views: [leftView, rightView],
    viewState: {
      left: {longitude: -122, latitude: 38, zoom: 10},
      right: {longitude: -74, latitude: 40.7, zoom: 11}
    },
    width: 100,
    height: 100,
    eventManager: defaultEventManager,
    eventManagers: {
      'left-canvas': leftEventManager,
      'right-canvas': rightEventManager
    }
  });

  expect(viewManager.getCanvasId('left')).toBe('left-canvas');
  expect(viewManager.getCanvasId('right')).toBe('right-canvas');
  expect(viewManager.getCanvasId(new MapView({id: 'default'}))).toBe('default-canvas');
  expect((viewManager.controllers.left as any).eventManager).toBe(leftEventManager);
  expect((viewManager.controllers.right as any).eventManager).toBe(rightEventManager);

  const originalLeftController = viewManager.controllers.left;
  const originalRightController = viewManager.controllers.right;
  viewManager.setProps({
    eventManagers: {
      'left-canvas': leftEventManager,
      'right-canvas': rightEventManager
    }
  });

  expect(viewManager.controllers.left).toBe(originalLeftController);
  expect(viewManager.controllers.right).toBe(originalRightController);

  viewManager.setProps({
    eventManagers: {
      'left-canvas': leftEventManager,
      'right-canvas': replacementRightEventManager
    }
  });

  expect(viewManager.controllers.right).not.toBe(originalRightController);
  expect((viewManager.controllers.left as any).eventManager).toBe(leftEventManager);
  expect((viewManager.controllers.right as any).eventManager).toBe(replacementRightEventManager);

  const leftController = viewManager.controllers.left;
  const rightController = viewManager.controllers.right;
  viewManager.setProps({
    views: [new MapView({id: 'left', canvasId: 'right-canvas', controller: true}), rightView]
  });

  expect(viewManager.getCanvasId('left')).toBe('right-canvas');
  expect(viewManager.controllers.left).not.toBe(leftController);
  expect((viewManager.controllers.left as any).eventManager).toBe(replacementRightEventManager);
  expect(viewManager.controllers.right).toBe(rightController);

  viewManager.finalize();
  defaultEventManager.destroy();
  leftEventManager.destroy();
  rightEventManager.destroy();
  replacementRightEventManager.destroy();
});

/* eslint-disable max-statements */
test('ViewManager#layouts and filters views by canvas', () => {
  const leftEventManager = new EventManager(document.createElement('div'));
  const rightEventManager = new EventManager(document.createElement('div'));
  const leftView = new MapView({id: 'left', canvasId: 'left-canvas'});
  const rightView = new MapView({id: 'right', canvasId: 'right-canvas'});
  const canvasSizes: Record<string, [number, number]> = {
    'left-canvas': [200, 100],
    'right-canvas': [120, 180]
  };
  const canvasContexts = Object.fromEntries(
    Object.keys(canvasSizes).map(canvasId => [
      canvasId,
      {id: canvasId, getCSSSize: () => canvasSizes[canvasId]} as CanvasContext
    ])
  );

  const viewManager = new ViewManager({
    views: [leftView, rightView],
    viewState: {
      left: {longitude: -122, latitude: 38, zoom: 10},
      right: {longitude: -74, latitude: 40.7, zoom: 11}
    },
    width: 1,
    height: 1,
    getCanvasContext: viewId =>
      canvasContexts[viewId === 'right' ? 'right-canvas' : 'left-canvas'] || null,
    eventManager: leftEventManager,
    eventManagers: {
      'left-canvas': leftEventManager,
      'right-canvas': rightEventManager
    }
  });

  expect(viewManager.getViewport('left')?.width).toBe(200);
  expect(viewManager.getViewport('right')?.height).toBe(180);
  expect(viewManager.getViewports({x: 1, y: 1, canvasId: 'left-canvas'})).toEqual([
    viewManager.getViewport('left')
  ]);
  expect(viewManager.getViewports({canvasId: 'left-canvas'})).toEqual([
    viewManager.getViewport('left')
  ]);
  expect(viewManager.getViewports({canvasId: 'right-canvas'})).toEqual([
    viewManager.getViewport('right')
  ]);
  expect(viewManager.getViewports({canvasId: 'unknown-canvas'})).toEqual([]);
  expect(viewManager.getViewports({x: 1, y: 1, canvasId: 'unknown-canvas'})).toEqual([]);

  const viewports = viewManager.getViewports();
  viewManager.setProps({});
  expect(viewManager.getViewports(), 'unchanged canvas dimensions preserve viewports').toBe(
    viewports
  );

  canvasSizes['left-canvas'] = [240, 140];
  viewManager.setNeedsUpdate('Canvas resized');
  viewManager.setProps({});
  expect(viewManager.getViewport('left')?.width, 'updated dimensions rebuild the viewport').toBe(
    240
  );

  viewManager.finalize();
  leftEventManager.destroy();
  rightEventManager.destroy();
});

test('ViewManager#uses the first canvas for views without an explicit canvas id', () => {
  const eventManager = new EventManager(document.createElement('div'));
  const canvasContext = {
    id: 'first-canvas',
    getCSSSize: () => [160, 90]
  } as CanvasContext;
  const viewManager = new ViewManager({
    views: [new MapView({id: 'main'})],
    viewState: {longitude: -122, latitude: 38, zoom: 10},
    width: 1,
    height: 1,
    getCanvasContext: () => canvasContext,
    eventManager
  });

  expect(viewManager.getCanvasId('main')).toBe('first-canvas');
  expect(viewManager.getViewport('main')?.width).toBe(160);
  expect(viewManager.getViewports({x: 1, y: 1, canvasId: 'first-canvas'})).toHaveLength(1);

  viewManager.finalize();
  eventManager.destroy();
});

test('ViewManager#zero-size', () => {
  const mainView = new MapView({id: 'main', controller: true});

  const viewManager = new ViewManager({
    views: [mainView],
    viewState: {
      longitude: -122,
      latitude: 38,
      zoom: 12
    },
    width: 100,
    height: 100
  });

  expect(viewManager.controllers.main, 'main controller is created').toBeTruthy();
  expect(viewManager.getViewports().length, 'viewport is created').toBe(1);

  viewManager.setProps({width: 0, height: 0});

  expect(viewManager.controllers.main, 'no valid controllers').toBeFalsy();
  expect(viewManager.getViewports().length, 'no valid viewports').toBe(0);
});

function mockControllerEvent(type, x, y, details) {
  return {
    type,
    offsetCenter: {x, y},
    ...details,
    stopPropagation: () => {},
    srcEvent: {
      preventDefault: () => {}
    }
  };
}

test.each(['synchronous', 'asynchronous'] as const)(
  'ViewManager reports %s initialization errors and continues initializing other views',
  async failureType => {
    const error = new Error('View initialization failed');
    const onError = vi.fn();
    const initializeOtherView = vi.fn();
    class FailingView extends MapView {
      initialize() {
        if (failureType === 'synchronous') throw error;
        return Promise.reject(error);
      }
      makeViewport() {
        return null;
      }
    }
    class OtherView extends MapView {
      initialize() {
        initializeOtherView();
      }
    }
    const manager = new ViewManager({
      width: 100,
      height: 100,
      viewState: {longitude: 0, latitude: 0, zoom: 1},
      onError
    });
    try {
      expect(() =>
        manager.setProps({views: [new FailingView({id: 'failing'}), new OtherView({id: 'other'})]})
      ).not.toThrow();
      await vi.waitFor(() => expect(onError).toHaveBeenCalledExactlyOnceWith(error));
      expect(initializeOtherView).toHaveBeenCalledTimes(1);
      expect(manager.getViewports().map(viewport => viewport.id)).toEqual(['other']);
    } finally {
      manager.finalize();
    }
  }
);

test.each(['synchronous', 'asynchronous'] as const)(
  'ViewManager replaces a view after %s failure even when the retry is synchronous',
  async failureType => {
    const error = new Error('View initialization failed');
    const onError = vi.fn();
    let attempts = 0;
    class RetryingView extends MapView {
      #ready = false;
      initialize() {
        if (++attempts === 1) {
          if (failureType === 'synchronous') throw error;
          return Promise.reject(error);
        }
        this.#ready = true;
      }
      makeViewport(options: Parameters<MapView['makeViewport']>[0]) {
        return this.#ready ? super.makeViewport(options) : null;
      }
    }
    const view = new RetryingView({id: 'retry'});
    const manager = new ViewManager({
      views: [view],
      onError,
      width: 100,
      height: 100,
      viewState: {longitude: 0, latitude: 0, zoom: 1}
    });
    try {
      await vi.waitFor(() => expect(onError).toHaveBeenCalledExactlyOnceWith(error));
      expect(manager.getViewports()).toHaveLength(0);
      manager.setProps({views: [view]});
      expect(attempts).toBe(1);
      const replacement = view.clone({});
      manager.setProps({views: [replacement]});
      expect(attempts).toBe(2);
      expect(manager.views[0]).toBe(replacement);
      expect(manager.getViewports()).toHaveLength(1);
    } finally {
      manager.finalize();
    }
  }
);
