// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable max-statements */
import {test, expect, vi} from 'vitest';

import {GoogleMapsOverlay} from '@deck.gl/google-maps';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device, gl} from '@deck.gl/test-utils/vitest';
import {equals} from '@math.gl/core/matrix';

import * as mapsApi from './mock-maps-api';

globalThis.google = {maps: mapsApi};

const withDevice = props => ({device, ...props});

test('GoogleMapsOverlay#constructor', () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1
  });

  const overlay = new GoogleMapsOverlay({
    device,
    layers: []
  });

  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();
  expect(overlay.props.interleaved, 'interleaved defaults to true').toBeTruthy();

  overlay.setMap(map);
  expect(overlay._deck, 'Deck instance is the same').toBe(deck);

  overlay.setMap(null);
  expect(overlay._deck, 'Deck instance is not removed').toBe(deck);

  overlay.finalize();
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('GoogleMapsOverlay#interleaved prop', () => {
  const overlay = new GoogleMapsOverlay({
    device,
    interleaved: false,
    layers: []
  });

  expect(!overlay.props.interleaved, 'interleaved set to false').toBeTruthy();
});

test('GoogleMapsOverlay#pixelSizeSource css-dpr when no external gl', () => {
  const map = new mapsApi.Map({width: 1, height: 1, longitude: 0, latitude: 0, zoom: 1});

  const overlay = new GoogleMapsOverlay(withDevice({interleaved: false, layers: []}));
  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  expect(
    overlay._deck.props.deviceProps?.createCanvasContext?.pixelSizeSource,
    'pixelSizeSource is css-dpr when Deck creates its own context'
  ).toBe('css-dpr');

  overlay.finalize();
});

test('GoogleMapsOverlay#useDevicePixels prop', () => {
  const map = new mapsApi.Map({width: 1, height: 1, longitude: 0, latitude: 0, zoom: 1});

  let overlay = new GoogleMapsOverlay(withDevice({useDevicePixels: 3, layers: []}));
  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  expect(
    overlay._deck.props.useDevicePixels,
    'useDevicePixels is forced to true in interleaved mode'
  ).toBeTruthy();

  overlay = new GoogleMapsOverlay(withDevice({interleaved: false, useDevicePixels: 3, layers: []}));
  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  expect(
    overlay._deck.props.useDevicePixels,
    'useDevicePixels is overridden when not interleaved'
  ).toBe(3);
});

test('GoogleMapsOverlay#raster lifecycle', () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.RASTER
  });

  const overlay = new GoogleMapsOverlay({
    device,
    layers: []
  });

  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  expect(overlay._overlay.onAdd, 'onAdd lifecycle function is registered').toBeTruthy();
  expect(overlay._overlay.draw, 'draw lifecycle function is registered').toBeTruthy();
  expect(overlay._overlay.onRemove, 'onRemove lifecycle function is registered').toBeTruthy();
  overlay.finalize();
});

for (const interleaved of [true, false]) {
  test(`GoogleMapsOverlay#vector lifecycle (interleaved:${interleaved}`, () => {
    const map = new mapsApi.Map({
      width: 1,
      height: 1,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType: mapsApi.RenderingType.VECTOR
    });

    const overlay = new GoogleMapsOverlay({
      device,
      interleaved,
      layers: []
    });

    overlay.setMap(map);
    map.emit({type: 'renderingtype_changed'});
    expect(overlay._overlay.onAdd, 'onAdd lifecycle function is registered').toBeTruthy();
    expect(
      overlay._overlay.onContextLost,
      'onContextLost lifecycle function is registered'
    ).toBeTruthy();
    expect(
      overlay._overlay.onContextRestored,
      'onContextRestored lifecycle function is registered'
    ).toBeTruthy();
    expect(overlay._overlay.onDraw, 'onDraw lifecycle function is registered').toBeTruthy();
    expect(overlay._overlay.onRemove, 'onRemove lifecycle function is registered').toBeTruthy();

    // Dual overlay setup: positioning overlay + WebGL overlay
    expect(overlay._positioningOverlay, 'Positioning overlay is created').toBeTruthy();
    expect(overlay._positioningOverlay.onAdd, 'Positioning overlay has onAdd').toBeTruthy();
    expect(overlay._positioningOverlay.draw, 'Positioning overlay has draw').toBeTruthy();
    expect(overlay._positioningOverlay.onRemove, 'Positioning overlay has onRemove').toBeTruthy();
    expect(overlay._overlay, 'WebGL overlay is created').toBeTruthy();
    expect(overlay._overlay.onDraw, 'WebGL overlay has onDraw').toBeTruthy();

    // Positioning container should be created in the DOM
    const container = map.getDiv().querySelector('#deck-gl-google-maps-container');
    expect(container, 'Positioning container is created in DOM').toBeTruthy();

    expect(overlay._overlay._draws, 'Map not yet drawn').toBeFalsy();
    overlay.setMap(null);
    if (interleaved) {
      expect(overlay._overlay._draws, 'Redraw requested when map removed').toBeTruthy();
    } else {
      expect(overlay._overlay._draws, 'Redraw not requested when map removed').toBeFalsy();
    }

    overlay.finalize();
  });
}

for (const renderingType of [mapsApi.RenderingType.RASTER, mapsApi.RenderingType.VECTOR]) {
  test(`GoogleMapsOverlay#finalize removes its containers (${renderingType})`, () => {
    const map = new mapsApi.Map({
      width: 1,
      height: 1,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType
    });
    const overlay = new GoogleMapsOverlay({device, interleaved: false, layers: []});

    overlay.setMap(map);
    expect(map.getDiv().childElementCount, 'Deck is added to the map').toBe(2);
    overlay.finalize();
    expect(map.getDiv().childElementCount, 'Only the map is left').toBe(1);
  });
}

for (const interleaved of [true, false]) {
  test(`GoogleMapsOverlay#vector map bound again (interleaved:${interleaved})`, () => {
    const map = new mapsApi.Map({
      width: 1,
      height: 1,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType: mapsApi.RenderingType.VECTOR
    });
    const layerFilter = () => true;
    const overlay = new GoogleMapsOverlay({device, interleaved, layerFilter, layers: []});

    overlay.setMap(map);
    const deck = overlay._deck;
    overlay.setMap(null);
    expect(deck.props.layerFilter, 'Layers are hidden').not.toBe(layerFilter);
    expect(
      map.getDiv().querySelector('#deck-gl-google-maps-container'),
      'Positioning container is removed'
    ).toBeNull();

    overlay.setMap(map);
    const containers = map.getDiv().querySelectorAll('#deck-gl-google-maps-container');
    expect(containers.length, 'One positioning container').toBe(1);
    expect(overlay._deck, 'Deck instance is the same').toBe(deck);
    expect(deck.props.parent.parentElement, 'Deck is in the new container').toBe(containers[0]);
    expect(deck.props.layerFilter, 'Layers are shown again').toBe(layerFilter);

    overlay.finalize();
    expect(map.getDiv().childElementCount, 'Only the map is left').toBe(1);
  });
}

for (const {interleaved, contextLost} of [
  {interleaved: true, contextLost: false},
  {interleaved: true, contextLost: true},
  {interleaved: false, contextLost: false}
]) {
  test(`GoogleMapsOverlay#vector to raster fallback (interleaved:${interleaved}${contextLost ? ', context lost first' : ''})`, async () => {
    const map = new mapsApi.Map({
      width: 800,
      height: 400,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType: mapsApi.RenderingType.VECTOR
    });
    // Defer the mock's synchronous callbacks so the vector map's context can be supplied
    const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
      map._overlays.add(mapOverlay);
    });
    const createLayer = () =>
      new ScatterplotLayer({
        id: 'points',
        data: [{position: [0, 0]}],
        getPosition: d => d.position
      });
    // The app supplies new layers to each deck that the overlay creates
    let suppliedLayer;
    const overlay = new GoogleMapsOverlay({
      interleaved,
      onLoad: () => {
        suppliedLayer = createLayer();
        overlay.setProps({layers: [suppliedLayer]});
      },
      ...(!interleaved && {device})
    });

    try {
      overlay.setMap(map);
      overlay._positioningOverlay.onAdd();
      overlay._overlay.onContextRestored({gl});
      const vectorOverlay = overlay._overlay;
      const vectorDeck = overlay._deck;
      expect((await vectorDeck.props.device).handle).toBe(interleaved ? gl : device.handle);
      await expect.poll(() => vectorDeck.isInitialized).toBe(true);
      const layer = suppliedLayer;
      vectorOverlay.onDraw({gl, transformer: map.transformer});
      await expect.poll(() => layer.isLoaded, 'Layer is initialized').toBe(true);
      addOverlaySpy.mockRestore();

      if (contextLost) {
        // The vector map's context may be lost before Google reports the fallback
        vectorOverlay.onContextLost();
        expect(overlay._deck, 'Deck is destroyed with the context').toBeNull();
      }
      // Google reports VECTOR first, then falls back when the browser cannot run the vector map
      map.opts.renderingType = mapsApi.RenderingType.RASTER;
      map.emit({type: 'renderingtype_changed'});
      expect(overlay._overlay, 'Raster overlay is created').toBeInstanceOf(mapsApi.OverlayView);
      expect(map._overlays.size, 'Vector overlays are removed').toBe(1);
      expect(
        map.getDiv().querySelector('#deck-gl-google-maps-container'),
        'Positioning container is removed'
      ).toBeNull();
      const deck = overlay._deck;
      expect(deck, 'Deck is replaced').not.toBe(vectorDeck);
      expect(deck.props.device).toBe(interleaved ? null : device);
      expect(deck.props.parent.parentElement, 'Deck is in the overlay pane').toBe(map.getDiv());
      expect(deck.props.layers, 'Deck does not get the finalized layer').toEqual([]);
      await expect.poll(() => deck.isInitialized).toBe(true);
      const newLayer = suppliedLayer;
      expect(newLayer, 'The app supplies a new layer').not.toBe(layer);
      if (interleaved) {
        expect(deck.getCanvas(), 'Deck has its own canvas').not.toBe(gl.canvas);
      }

      // Google may still call the vector overlay after replacing it
      vectorOverlay.onContextLost();
      vectorOverlay.onContextRestored({gl});
      vectorOverlay.onRemove();
      expect(overlay._deck, 'The replaced overlay does not change the deck').toBe(deck);
      expect(deck.props.layerFilter, 'The replaced overlay does not hide the layers').toBeNull();

      map.draw();
      expect(deck.props.width, 'Raster overlay draws').toBe(800);
      await expect.poll(() => newLayer.isLoaded, 'New layer is initialized').toBe(true);
      expect(deck.layerManager.getLayers()).toEqual([newLayer]);
      expect(
        newLayer.getAttributeManager().attributes.instancePositions.getBuffer()?.destroyed,
        'New layer draws with live buffers'
      ).toBe(false);
      expect(newLayer.state.model.device, 'New layer is on the new device').toBe(deck.device);
    } finally {
      addOverlaySpy.mockRestore();
      finalizeOverlay(overlay);
    }
    expect(map.getDiv().childElementCount, 'Only the map is left').toBe(1);
  });
}

test('GoogleMapsOverlay#vector map context lost and restored', async () => {
  const map = new mapsApi.Map({
    width: 800,
    height: 400,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  // Defer the mock's synchronous callbacks so the vector map's context can be supplied
  const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
    map._overlays.add(mapOverlay);
  });
  // The app supplies new layers to each deck that the overlay creates
  let suppliedLayer;
  const overlay = new GoogleMapsOverlay({
    interleaved: true,
    onLoad: () => {
      suppliedLayer = new ScatterplotLayer({
        id: 'points',
        data: [{position: [0, 0]}],
        getPosition: d => d.position
      });
      overlay.setProps({layers: [suppliedLayer]});
    }
  });

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    const vectorOverlay = overlay._overlay;
    vectorOverlay.onContextRestored({gl});
    const lostDeck = overlay._deck;
    await expect.poll(() => lostDeck.isInitialized).toBe(true);
    const layer = suppliedLayer;
    vectorOverlay.onDraw({gl, transformer: map.transformer});
    await expect.poll(() => layer.isLoaded, 'Layer is initialized').toBe(true);

    vectorOverlay.onContextLost();
    expect(overlay._deck, 'Deck is destroyed with the context').toBeNull();
    expect(overlay.props.layers, 'The finalized layer is removed').toEqual([]);

    vectorOverlay.onContextRestored({gl});
    const deck = overlay._deck;
    expect(deck, 'Deck is replaced').not.toBe(lostDeck);
    await expect.poll(() => deck.isInitialized).toBe(true);
    const newLayer = suppliedLayer;
    expect(newLayer, 'The app supplies a new layer').not.toBe(layer);
    vectorOverlay.onDraw({gl, transformer: map.transformer});
    await expect.poll(() => newLayer.isLoaded, 'New layer is initialized').toBe(true);
    expect(deck.layerManager.getLayers()).toEqual([newLayer]);
    expect(
      newLayer.getAttributeManager().attributes.instancePositions.getBuffer()?.destroyed,
      'New layer draws with live buffers'
    ).toBe(false);
    expect(newLayer.state.model.device, 'New layer is on the new device').toBe(deck.device);
  } finally {
    addOverlaySpy.mockRestore();
    finalizeOverlay(overlay);
  }
});

/** Release Deck-owned WebGL contexts before Chromium evicts the shared test device. */
function finalizeOverlay(overlay: GoogleMapsOverlay): void {
  const deckDevice = overlay._deck?.device;
  overlay.finalize();
  if (deckDevice && deckDevice !== device) {
    deckDevice.loseDevice();
    deckDevice.destroy();
  }
}

test('GoogleMapsOverlay#getViewports and getCanvas forward to the Deck on a raster map', async () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.RASTER
  });
  const overlay = new GoogleMapsOverlay({device, layers: []});
  expect(overlay.getViewports(), 'before setMap').toEqual([]);
  expect(overlay.getCanvas(), 'before setMap').toBeNull();

  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  const deck = overlay._deck;
  expect(overlay.getCanvas(), "the Deck's canvas").toBe(deck.getCanvas());
  await expect.poll(() => deck.isInitialized).toBe(true);
  expect(overlay.getViewports(), "the Deck's viewports").toEqual(deck.getViewports());

  overlay.finalize();
  expect(overlay.getViewports(), 'after finalize').toEqual([]);
  expect(overlay.getCanvas(), 'after finalize').toBeNull();
});

test('GoogleMapsOverlay#getViewports and getCanvas forward to the Deck of an interleaved vector map', async () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  // Defer the mock's synchronous callbacks so the vector map's context can be supplied
  const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
    map._overlays.add(mapOverlay);
  });
  const overlay = new GoogleMapsOverlay({interleaved: true, layers: []});

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    expect(overlay.getViewports(), 'waits for the shared context').toEqual([]);
    expect(overlay.getCanvas(), 'waits for the shared context').toBeNull();

    overlay._overlay.onContextRestored({gl});
    const deck = overlay._deck;
    expect(overlay.getCanvas(), "the Deck's canvas").toBe(deck.getCanvas());
    await expect.poll(() => deck.isInitialized).toBe(true);
    expect(overlay.getViewports(), "the Deck's viewports").toEqual(deck.getViewports());
  } finally {
    addOverlaySpy.mockRestore();
    finalizeOverlay(overlay);
  }
  expect(overlay.getViewports(), 'after finalize').toEqual([]);
});

for (const positioningFirst of [true, false]) {
  test(`GoogleMapsOverlay#interleaved context (positioning first:${positioningFirst})`, async () => {
    const map = new mapsApi.Map({
      width: 1,
      height: 1,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType: mapsApi.RenderingType.VECTOR
    });
    // Defer the mock's synchronous callbacks so both Google callback orders can be tested.
    const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
      map._overlays.add(mapOverlay);
    });
    const overlay = new GoogleMapsOverlay({interleaved: true, layers: []});

    try {
      overlay.setMap(map);
      const positioningOverlay = overlay._positioningOverlay;
      const webglOverlay = overlay._overlay;

      if (positioningFirst) {
        positioningOverlay.onAdd();
        expect(overlay._deck, 'Deck waits for the shared context').toBeNull();
      }
      webglOverlay.onContextRestored({gl});
      const deck = overlay._deck;
      if (!positioningFirst) {
        positioningOverlay.onAdd();
      }

      expect(overlay._deck, 'Positioning does not replace the shared Deck').toBe(deck);
      expect((await deck.props.device).handle).toBe(gl);
      await expect.poll(() => deck.isInitialized).toBe(true);
      expect(deck.getCanvas(), 'Deck uses the supplied context canvas').toBe(gl.canvas);
      expect(deck.props._customRender, 'Map owns redraws').toBeTypeOf('function');
      expect(map.getDiv().querySelector('canvas'), 'Deck does not add its own canvas').toBeNull();

      overlay._overlay.onDraw({gl, transformer: map.transformer});
      const {width, height} = gl.canvas;
      for (let i = 0; i < 3; i++) {
        overlay._overlay.onDraw({gl, transformer: map.transformer});
      }
      expect(
        [gl.canvas.width, gl.canvas.height],
        'Repeated draws do not grow the shared canvas'
      ).toEqual([width, height]);
      expect(
        deck.device.getDefaultCanvasContext().getDrawingBufferSize(),
        'Drawing buffer matches the shared canvas'
      ).toEqual([width, height]);
    } finally {
      finalizeOverlay(overlay);
      addOverlaySpy.mockRestore();
    }
  });
}

test('GoogleMapsOverlay#vector draws at the size of the canvas Google draws into', async () => {
  // After the map container resizes, Google can draw a frame before it resizes its canvas (#11668)
  const map = new mapsApi.Map({
    width: 500,
    height: 400,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  const canvasSize = {width: 400, height: 200};
  const spies = [
    vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
      map._overlays.add(mapOverlay);
    }),
    vi.spyOn(gl.canvas, 'clientWidth', 'get').mockImplementation(() => canvasSize.width),
    vi.spyOn(gl.canvas, 'clientHeight', 'get').mockImplementation(() => canvasSize.height)
  ];
  const overlay = new GoogleMapsOverlay({interleaved: true, layers: []});

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    overlay._overlay.onContextRestored({gl});
    const deck = overlay._deck;
    await expect.poll(() => deck.isInitialized).toBe(true);

    overlay._overlay.onDraw({gl, transformer: map.transformer});
    expect([deck.width, deck.height], "Google's canvas size").toEqual([400, 200]);
    const {projectionMatrix} = deck.props.viewState;
    expect(projectionMatrix[5] / projectionMatrix[0], 'aspect ratio').toBeCloseTo(2);

    Object.assign(canvasSize, {width: 500, height: 400});
    overlay._overlay.onDraw({gl, transformer: map.transformer});
    expect([deck.width, deck.height], 'canvas resized').toEqual([500, 400]);

    // A canvas hidden with the map has no layout size
    Object.assign(canvasSize, {width: 0, height: 0});
    overlay._overlay.onDraw({gl, transformer: map.transformer});
    expect([deck.width, deck.height], 'map size').toEqual([500, 400]);
  } finally {
    finalizeOverlay(overlay);
    spies.forEach(spy => spy.mockRestore());
  }
});

test('GoogleMapsOverlay#non-interleaved context', async () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
    map._overlays.add(mapOverlay);
  });
  const overlay = new GoogleMapsOverlay({interleaved: false, layers: []});

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    const deck = overlay._deck;
    expect(deck, 'Positioning creates Deck before the context arrives').toBeTruthy();

    overlay._overlay.onContextRestored({gl});
    expect(overlay._deck, 'Context callback does not replace Deck').toBe(deck);
    expect(deck.props.device).toBeNull();
    await expect.poll(() => deck.isInitialized).toBe(true);
    expect(deck.device.type).toBe('webgl');
    expect(deck.getCanvas(), 'Deck keeps its own canvas').not.toBe(gl.canvas);
    expect(deck.getCanvas().parentElement.parentElement.id).toBe('deck-gl-google-maps-container');
    expect(
      map.getDiv().querySelectorAll('#deck-gl-google-maps-container canvas'),
      'Exactly one Deck canvas is positioned'
    ).toHaveLength(1);
  } finally {
    finalizeOverlay(overlay);
    addOverlaySpy.mockRestore();
  }
});

for (const interleaved of [true, false]) {
  for (const positioningFirst of [true, false]) {
    for (const changeBeforeContext of [true, false]) {
      test(`GoogleMapsOverlay#vector rendering mode (interleaved:${interleaved}, positioning first:${positioningFirst}, change before context:${changeBeforeContext})`, async () => {
        const map = new mapsApi.Map({
          width: 1,
          height: 1,
          longitude: 0,
          latitude: 0,
          zoom: 1,
          renderingType: mapsApi.RenderingType.VECTOR
        });
        const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
          map._overlays.add(mapOverlay);
        });
        const overlay = new GoogleMapsOverlay({interleaved, layers: []});
        const spies = [addOverlaySpy];

        try {
          overlay.setMap(map);
          if (changeBeforeContext) {
            overlay.setProps({interleaved: !interleaved});
          }
          if (positioningFirst) {
            overlay._positioningOverlay.onAdd();
            if (interleaved) {
              expect(overlay._deck, 'Deck waits for the shared context').toBeNull();
            } else {
              expect(overlay._deck, 'Positioning still creates the standalone Deck').toBeTruthy();
            }
          }

          overlay._overlay.onContextRestored({gl});
          if (!positioningFirst) {
            overlay._positioningOverlay.onAdd();
          }
          const deck = overlay._deck;
          expect((await deck.props.device)?.handle).toBe(interleaved ? gl : undefined);
          await expect.poll(() => deck.isInitialized).toBe(true);
          expect(deck.getCanvas() === gl.canvas, 'Canvas matches the selected mode').toBe(
            interleaved
          );
          deck.animationLoop.stop();
          if (!changeBeforeContext) {
            overlay.setProps({interleaved: !interleaved});
          }

          const redrawSpy = vi.spyOn(deck, 'redraw');
          const drawLayersSpy = vi.spyOn(deck, '_drawLayers');
          spies.push(redrawSpy, drawLayersSpy);
          map.opts.longitude = 0.01;
          overlay._overlay.onDraw({gl, transformer: map.transformer});

          if (interleaved) {
            expect(
              drawLayersSpy,
              'Map motion draws directly into the shared context'
            ).toHaveBeenCalledWith('google-vector', {clearCanvas: false});
            expect(
              redrawSpy,
              'Shared rendering does not defer another map repaint'
            ).not.toHaveBeenCalled();
          } else {
            expect(redrawSpy, 'Map motion redraws the standalone canvas').toHaveBeenCalled();
            expect(deck.props.width, 'Standalone canvas retains its CSS width').toBe(1);
            expect(deck.props.height, 'Standalone canvas retains its CSS height').toBe(1);
          }
        } finally {
          spies.forEach(spy => spy.mockRestore());
          finalizeOverlay(overlay);
        }
      });
    }
  }
}

test('GoogleMapsOverlay#style', () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1
  });

  const overlay = new GoogleMapsOverlay({
    device,
    style: {zIndex: 10},
    layers: []
  });

  overlay.setMap(map);
  map.emit({type: 'renderingtype_changed'});
  const deck = overlay._deck;

  expect(deck.props.parent.style.zIndex, 'parent zIndex is set').toBe('10');
  expect(deck.canvas?.style.zIndex ?? '', 'canvas zIndex is not set').toBe('');

  if (deck.canvas?.parentElement) {
    overlay.setProps({
      style: {zIndex: 5}
    });
    expect(deck.props.parent.style.zIndex, 'parent zIndex is set').toBe('5');
    expect(deck.canvas.style.zIndex, 'canvas zIndex is not set').toBe('');
  }

  overlay.finalize();
});

for (const renderingType of ['RASTER', 'VECTOR']) {
  test(`GoogleMapsOverlay moves the map when deck.gl changes the view state (${renderingType})`, () => {
    const map = new mapsApi.Map({
      width: 1,
      height: 1,
      longitude: 0,
      latitude: 0,
      zoom: 1,
      renderingType: mapsApi.RenderingType[renderingType]
    });
    map.moveCamera = vi.fn();
    const onViewStateChange = vi.fn(() => undefined);
    const overlay = new GoogleMapsOverlay({
      device,
      interleaved: false,
      layers: [],
      onViewStateChange
    });

    overlay.setMap(map);
    map.emit({type: 'renderingtype_changed'});
    const changeViewState = () =>
      overlay._deck.props.onViewStateChange({
        viewId: 'MapView',
        viewState: {longitude: 1, latitude: 2, zoom: 3, bearing: 10, pitch: 20},
        interactionState: {}
      });

    // As a widget such as ZoomWidget does; deck.gl zoom is Google Maps zoom minus one
    changeViewState();
    expect(onViewStateChange).toHaveBeenCalledTimes(1);
    expect(map.moveCamera).toHaveBeenCalledWith({
      center: {lat: 2, lng: 1},
      zoom: 4,
      heading: 10,
      tilt: 20
    });

    // A callback from setProps runs inside the overlay's handler, and its return value wins
    overlay.setProps({onViewStateChange: ({viewState}) => ({...viewState, zoom: 5})});
    changeViewState();
    expect(map.moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({zoom: 6}));

    overlay.finalize();
  });
}

test('GoogleMapsOverlay moves an interleaved vector map when a widget changes the view state', async () => {
  const map = new mapsApi.Map({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 1,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  map.moveCamera = vi.fn();
  // Defer the mock's synchronous callbacks so the vector map's context can be supplied
  const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
    map._overlays.add(mapOverlay);
  });
  const onViewStateChange = vi.fn(() => undefined);
  // The default mode: deck.gl is created in onContextRestored with Google's context
  const overlay = new GoogleMapsOverlay({layers: [], onViewStateChange});

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    overlay._overlay.onContextRestored({gl});
    const deck = overlay._deck;
    await expect.poll(() => deck.isInitialized).toBe(true);

    // Widgets call Deck#_onViewStateChange, which calls the overlay's handler
    deck._onViewStateChange({
      viewId: 'MapView',
      viewState: {longitude: 1, latitude: 2, zoom: 3, bearing: 10, pitch: 20},
      interactionState: {}
    });
    expect(onViewStateChange).toHaveBeenCalledTimes(1);
    expect(map.moveCamera).toHaveBeenCalledWith({
      center: {lat: 2, lng: 1},
      zoom: 4,
      heading: 10,
      tilt: 20
    });
  } finally {
    addOverlaySpy.mockRestore();
    overlay.finalize();
  }
});

test('GoogleMapsOverlay#draw tolerates a zero-width vector map', async () => {
  const map = new mapsApi.Map({
    width: 0,
    height: 600,
    longitude: -122.45,
    latitude: 37.78,
    zoom: 13,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  let resolveDeviceInitialized = () => {};
  const deviceInitialized = new Promise<void>(resolve => {
    resolveDeviceInitialized = resolve;
  });
  const overlay = new GoogleMapsOverlay({
    device,
    interleaved: false,
    onDeviceInitialized: () => resolveDeviceInitialized(),
    layers: [
      new ScatterplotLayer({
        data: [{position: [-122.45, 37.78]}],
        getPosition: datum => datum.position,
        radiusMinPixels: 10
      })
    ]
  });

  overlay.setMap(map);
  await deviceInitialized;

  try {
    expect(() => map.draw()).not.toThrow();
  } finally {
    overlay.finalize();
  }
});

test('GoogleMapsOverlay#draw recovers when an interleaved vector map is briefly zero-width', async () => {
  const map = new mapsApi.Map({
    width: 800,
    height: 600,
    longitude: -122.45,
    latitude: 37.78,
    zoom: 13,
    renderingType: mapsApi.RenderingType.VECTOR
  });
  // Defer the mock's synchronous callbacks so the vector map's context can be supplied
  const addOverlaySpy = vi.spyOn(map, '_addOverlay').mockImplementation(mapOverlay => {
    map._overlays.add(mapOverlay);
  });
  const overlay = new GoogleMapsOverlay({
    layers: [
      new ScatterplotLayer({
        data: [{position: [-122.45, 37.78]}],
        getPosition: datum => datum.position,
        radiusMinPixels: 10
      })
    ]
  });

  try {
    overlay.setMap(map);
    overlay._positioningOverlay.onAdd();
    overlay._overlay.onContextRestored({gl});
    const deck = overlay._deck;
    await expect.poll(() => deck.isInitialized).toBe(true);

    /** Draws the map at a width, and returns where Deck projects a point near the center. */
    const drawAtWidth = (width: number): number[] => {
      map.opts.width = width;
      overlay._overlay.onDraw({gl, transformer: map.transformer});
      return deck.getViewports()[0].project([-122.44, 37.785]);
    };

    const visible = drawAtWidth(800);
    expect(drawAtWidth(0).every(Number.isFinite), 'projection is valid at zero width').toBe(true);
    expect(drawAtWidth(800), 'projection is restored').toEqual(visible);
  } finally {
    addOverlaySpy.mockRestore();
    finalizeOverlay(overlay);
  }
});

function drawPickTest(renderingType) {
  test(`GoogleMapsOverlay#draw, pick ${renderingType}`, () => {
    const map = new mapsApi.Map({
      width: 800,
      height: 400,
      longitude: -122.45,
      latitude: 37.78,
      zoom: 13,
      renderingType
    });

    const overlay = new GoogleMapsOverlay({
      device,
      layers: [
        new ScatterplotLayer({
          data: [{position: [0, 0]}, {position: [0, 0]}],
          radiusMinPixels: 100,
          pickable: true
        })
      ]
    });

    overlay.setMap(map);
    map.emit({type: 'renderingtype_changed'});
    const deck = overlay._deck;

    expect(deck.props.viewState, 'Deck does not have view state').toBeFalsy();

    map.draw();
    const {viewState, width, height} = deck.props;
    expect(equals(viewState.longitude, map.opts.longitude), 'longitude is set').toBeTruthy();
    expect(equals(viewState.latitude, map.opts.latitude), 'latitude is set').toBeTruthy();
    expect(equals(viewState.zoom, map.opts.zoom - 1), 'zoom is set').toBeTruthy();
    if (renderingType === mapsApi.RenderingType.RASTER) {
      expect(equals(width, map.opts.width), 'width is set').toBeTruthy();
      expect(equals(height, map.opts.height), 'height is set').toBeTruthy();
    } else {
      expect(equals(width, null), 'width is not set').toBeTruthy();
      expect(equals(height, null), 'height is not set').toBeTruthy();
    }

    // Removed as part of https://github.com/visgl/deck.gl/pull/7723
    // TODO: reintroduce when the mock context has `deck.isInitialized` (required for event forwarding)
    /*
    const pointerMoveSpy = vi.spyOn(overlay._deck, '_onPointerMove');
    map.emit({type: 'mousemove', pixel: [0, 0]});
    expect(pointerMoveSpy, 'pointer move event is handled').toHaveBeenCalledTimes(1);

    map.emit({type: 'mouseout', pixel: [0, 0]});
    expect(pointerMoveSpy, 'pointer leave event is handled').toHaveBeenCalledTimes(2);
    pointerMoveSpy.mockClear();
    */

    overlay.finalize();
  });
}
for (const renderingType of [mapsApi.RenderingType.RASTER, mapsApi.RenderingType.VECTOR]) {
  drawPickTest(renderingType);
}

function cssTransformTest(renderingType, cssScale: number | [number, number]) {
  const [scaleX, scaleY = scaleX] = [cssScale].flat();
  test(`GoogleMapsOverlay#${renderingType} CSS transform (scale:${scaleX},${scaleY})`, async () => {
    const map = new mapsApi.Map({
      width: 800,
      height: 400,
      longitude: -122.45,
      latitude: 37.78,
      zoom: 13,
      renderingType,
      cssScale
    });

    const overlay = new GoogleMapsOverlay({device, layers: []});
    overlay.setMap(map);
    map.emit({type: 'renderingtype_changed'});
    const deck = overlay._deck;

    map.draw();
    const {viewState, width, height} = deck.props;
    expect(viewState.longitude, 'longitude is set').toBeCloseTo(map.opts.longitude, 6);
    expect(viewState.latitude, 'latitude is set').toBeCloseTo(map.opts.latitude, 6);
    expect(viewState.zoom, 'zoom is set').toBeCloseTo(map.opts.zoom - 1, 6);
    if (renderingType === mapsApi.RenderingType.RASTER) {
      expect(width, 'width is in layout pixels').toBe(800);
      expect(height, 'height is in layout pixels').toBe(400);
      const canvasParent = deck.getCanvas()?.parentElement || deck.props.parent;
      expect(canvasParent.style.left, 'canvas is aligned with the map').toBe('-400px');
      expect(canvasParent.style.top, 'canvas is aligned with the map').toBe('-200px');
    }

    await expect.poll(() => deck.isInitialized).toBe(true);
    const pointerMoveSpy = vi.spyOn(deck, '_onPointerMove');
    map.emit({type: 'mousemove', pixel: {x: 400 * scaleX, y: 100 * scaleY}});
    expect(pointerMoveSpy.mock.calls[0][0].offsetCenter, 'event pixel is in layout pixels').toEqual(
      {
        x: 400,
        y: 100
      }
    );

    pointerMoveSpy.mockRestore();
    overlay.finalize();
  });
}
for (const renderingType of [mapsApi.RenderingType.RASTER, mapsApi.RenderingType.VECTOR]) {
  for (const cssScale of [1, 0.5, [0.75, 0.5]] as const) {
    cssTransformTest(renderingType, cssScale as number | [number, number]);
  }
}
