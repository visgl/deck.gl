// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  Deck,
  MapView,
  GlobeView,
  FlyToInterpolator,
  _flatten as flatten,
  _getDeviceProps
} from '@deck.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';

import {
  getMapLibreCameraElevation,
  getMapLibreProjection,
  type MapLibreRenderParameters
} from './compatibility';
import {getMapLibreLayerGroupId} from './layer-utils';

import type {DeckProps, Layer, MapViewState, Viewport} from '@deck.gl/core';
import type {Parameters} from '@luma.gl/core';
import type {JumpToOptions, Map as MapLibreMap} from 'maplibre-gl';
import type MapLibreLayerGroup from './layer-group';
import type {MapLibreLayerProps} from './layer-utils';

export const MAPLIBRE_VIEW_ID = 'maplibre';

/** A deck.gl view state with the transition props a widget or app may pass. */
type MapViewStateChange = Partial<MapViewState> & {
  transitionDuration?: number | 'auto';
  transitionInterpolator?: unknown;
};

/**
 * Moves the map's camera to a view state that deck.gl received, such as one set by a widget.
 * The map owns the camera, so deck.gl's own transitions don't apply: a `FlyToInterpolator` or an
 * `'auto'` duration flies, a positive duration eases, and anything else jumps.
 * @param map The map whose camera follows
 * @param viewState The view state deck.gl was asked to apply
 */
export function moveMapToViewState(map: MapLibreMap, viewState: MapViewStateChange): void {
  const {longitude, latitude, zoom, bearing, pitch, transitionDuration, transitionInterpolator} =
    viewState;
  const camera = {
    ...(longitude !== undefined && latitude !== undefined && {center: [longitude, latitude]}),
    ...(zoom !== undefined && {zoom}),
    ...(bearing !== undefined && {bearing}),
    ...(pitch !== undefined && {pitch})
  } as JumpToOptions;

  if (transitionInterpolator instanceof FlyToInterpolator || transitionDuration === 'auto') {
    map.flyTo(
      typeof transitionDuration === 'number' ? {...camera, duration: transitionDuration} : camera
    );
  } else if (typeof transitionDuration === 'number' && transitionDuration > 0) {
    map.easeTo({...camera, duration: transitionDuration});
  } else {
    map.jumpTo(camera);
  }
}

type UserData = {
  currentViewport?: Viewport | null;
};

type MapLibreDeckState = {
  deck: Deck;
  moveListener: () => void;
  renderListener: () => void;
  watchingMove: boolean;
};

const MAPLIBRE_DECK_STATES = new WeakMap<MapLibreMap, MapLibreDeckState>();

export function createMapLibreInterleavedDeck(map: MapLibreMap, props: DeckProps): Deck {
  if (MAPLIBRE_DECK_STATES.has(map)) {
    throw new Error('MapLibreOverlay supports one interleaved overlay per map');
  }

  const gl = map.getCanvas().getContext('webgl2');
  if (!gl) {
    throw new Error('MapLibreOverlay interleaved rendering requires WebGL2.');
  }

  const {device: _, ...deckProps} = props;
  const deck = new Deck({
    ...deckProps,
    device: webgl2Adapter.attach(gl, _getDeviceProps(deckProps))
  });
  try {
    return createMapLibreDeckInstance(map, deck);
  } catch (error) {
    if (getMapLibreDeckInstance(map) === deck) {
      removeMapLibreDeckInstance(map);
    } else {
      deck.finalize();
    }
    throw error;
  }
}

export function getMapLibreDefaultParameters(_map: MapLibreMap, interleaved: boolean): Parameters {
  return interleaved
    ? {
        depthWriteEnabled: true,
        depthCompare: 'less-equal',
        depthBias: 0,
        blend: true,
        blendColorSrcFactor: 'src-alpha',
        blendColorDstFactor: 'one-minus-src-alpha',
        blendAlphaSrcFactor: 'one',
        blendAlphaDstFactor: 'one-minus-src-alpha',
        blendColorOperation: 'add',
        blendAlphaOperation: 'add'
      }
    : {};
}

export function getMapLibreDefaultView(map: MapLibreMap): GlobeView | MapView {
  return getMapLibreProjection(map) === 'globe'
    ? new GlobeView({id: MAPLIBRE_VIEW_ID})
    : new MapView({id: MAPLIBRE_VIEW_ID});
}

export function getMapLibreViewState(map: MapLibreMap): MapViewState & {
  repeat: boolean;
  padding: {top: number; bottom: number; left: number; right: number};
} {
  const {lng, lat} = map.getCenter();
  const padding = map.getPadding();
  const viewState: MapViewState & {
    repeat: boolean;
    padding: {top: number; bottom: number; left: number; right: number};
  } = {
    longitude: ((lng + 540) % 360) - 180,
    latitude: lat,
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
    padding: {
      top: padding.top ?? 0,
      bottom: padding.bottom ?? 0,
      left: padding.left ?? 0,
      right: padding.right ?? 0
    },
    repeat: map.getRenderWorldCopies()
  };

  const elevation = getMapLibreCameraElevation(map, viewState.zoom);
  if (elevation !== undefined) {
    viewState.position = [0, 0, elevation];
  }

  return viewState;
}

export function createMapLibreDeckInstance(map: MapLibreMap, deck: Deck): Deck {
  const existingState = MAPLIBRE_DECK_STATES.get(map);
  if (existingState) {
    throw new Error('MapLibreOverlay supports one interleaved overlay per map');
  }

  const customRender = deck.props._customRender;
  const onLoad = deck.props.onLoad;
  const state: MapLibreDeckState = {
    deck,
    watchingMove: false,
    moveListener: () => {
      if (deck.isInitialized) {
        onMapLibreMove(deck, map);
      } else {
        stopWatchingMove(map, state);
      }
    },
    renderListener: () => {
      if (deck.isInitialized) {
        syncMapLibreElevation(deck, map);
        afterMapLibreRender(deck, map);
      }
    }
  };
  MAPLIBRE_DECK_STATES.set(map, state);

  const deckProps: any = {
    ...deck.props,
    _customRender: () => {
      map.triggerRepaint();
      customRender?.('');
    }
  };
  deckProps.views ||= getMapLibreDefaultView(map);
  Object.assign(deckProps, {
    width: null,
    height: null,
    touchAction: 'unset',
    viewState: getMapLibreViewState(map)
  });

  if (deck.isInitialized) {
    startWatchingMove(map, state);
  } else {
    deckProps.onLoad = () => {
      if (MAPLIBRE_DECK_STATES.get(map) === state) {
        startWatchingMove(map, state);
        onMapLibreMove(deck, map);
      }
      onLoad?.();
    };
  }

  deck.setProps(deckProps);
  map.on('render', state.renderListener);
  return deck;
}

export function getMapLibreDeckInstance(map: MapLibreMap): Deck | undefined {
  return MAPLIBRE_DECK_STATES.get(map)?.deck;
}

export function removeMapLibreDeckInstance(map: MapLibreMap): void {
  const state = MAPLIBRE_DECK_STATES.get(map);
  if (!state) {
    return;
  }

  stopWatchingMove(map, state);
  map.off('render', state.renderListener);
  state.deck.finalize();
  MAPLIBRE_DECK_STATES.delete(map);
}

export function drawMapLibreLayerGroup(
  deck: Deck,
  map: MapLibreMap,
  group: MapLibreLayerGroup,
  renderParameters: MapLibreRenderParameters
): void {
  if (!deck.isInitialized) {
    return;
  }

  let {currentViewport} = deck.userData as UserData;
  let clearStack = false;
  if (!currentViewport) {
    currentViewport = getMapLibreViewport(deck, map, renderParameters);
    (deck.userData as UserData).currentViewport = currentViewport;
    clearStack = true;
  }

  if (!currentViewport) {
    return;
  }

  try {
    deck._drawLayers('maplibre-repaint', {
      viewports: [currentViewport],
      layerFilter: params => {
        if (deck.props.layerFilter && !deck.props.layerFilter(params)) {
          return false;
        }

        const layer = params.layer as Layer<MapLibreLayerProps>;
        return layer.props.beforeId === group.beforeId;
      },
      clearStack,
      clearCanvas: false,
      // Widgets redraw once per frame in afterMapLibreRender, with every layer group
      deferWidgetRedraw: true
    });
  } catch (error) {
    // The map aborts this frame and never fires `render`
    resetFrameState(deck);
    throw error;
  }
}

/**
 * Ends the current map frame: the next layer group starts from a new viewport, and widgets never
 * receive screen passes left in the batch by a frame that threw
 */
function resetFrameState(deck: Deck): void {
  (deck.userData as UserData).currentViewport = null;
  deck._clearWidgetRedraw();
}

function startWatchingMove(map: MapLibreMap, state: MapLibreDeckState): void {
  if (!state.watchingMove) {
    state.watchingMove = true;
    map.on('move', state.moveListener);
  }
}

function stopWatchingMove(map: MapLibreMap, state: MapLibreDeckState): void {
  if (state.watchingMove) {
    state.watchingMove = false;
    map.off('move', state.moveListener);
  }
}

function getMapLibreViewport(
  deck: Deck,
  map: MapLibreMap,
  renderParameters?: MapLibreRenderParameters
): Viewport | null {
  const viewState = getMapLibreViewState(map);
  const view = (deck.getView(MAPLIBRE_VIEW_ID) || getMapLibreDefaultView(map)) as
    | MapView
    | GlobeView;

  if (renderParameters) {
    view.props.nearZMultiplier = 0.2;
    const height = map.getCanvas().clientHeight;
    if (
      height > 0 &&
      Number.isFinite(renderParameters.nearZ) &&
      Number.isFinite(renderParameters.farZ)
    ) {
      viewState.nearZ = renderParameters.nearZ / height;
      viewState.farZ = renderParameters.farZ / height;
    }
  }

  return view.makeViewport({
    width: deck.width,
    height: deck.height,
    viewState
  });
}

function afterMapLibreRender(deck: Deck, map: MapLibreMap): void {
  try {
    drawNonMapLibreLayers(deck, map);
  } finally {
    // End of render cycle, also when the pass for other layers and views throws
    resetFrameState(deck);
  }
}

/** Draws layers and views without a MapLibre layer group, and redraws widgets once for the frame */
function drawNonMapLibreLayers(deck: Deck, map: MapLibreMap): void {
  const deckLayers = flatten(deck.props.layers, Boolean) as Layer<MapLibreLayerProps>[];
  const hasNonMapLibreLayers = deckLayers.some(
    layer => layer && !map.getLayer(getMapLibreLayerGroupId(layer))
  );
  let viewports = deck.getViewports();
  const mapLibreViewportIndex = viewports.findIndex(viewport => viewport.id === MAPLIBRE_VIEW_ID);
  const hasNonMapLibreViews = viewports.length > 1 || mapLibreViewportIndex < 0;

  if (hasNonMapLibreLayers || hasNonMapLibreViews) {
    if (mapLibreViewportIndex >= 0) {
      viewports = viewports.slice();
      const mapLibreViewport = getMapLibreViewport(deck, map);
      if (mapLibreViewport) {
        viewports[mapLibreViewportIndex] = mapLibreViewport;
      } else {
        viewports.splice(mapLibreViewportIndex, 1);
      }
    }

    deck._drawLayers('maplibre-repaint', {
      viewports,
      layerFilter: params =>
        (!deck.props.layerFilter || deck.props.layerFilter(params)) &&
        (params.viewport.id !== MAPLIBRE_VIEW_ID ||
          !map.getLayer(getMapLibreLayerGroupId(params.layer as Layer<MapLibreLayerProps>))),
      clearCanvas: false
    });
  } else {
    const device = (deck as any).device;
    deck.props.onBeforeRender?.({device});

    if ((deck.userData as UserData).currentViewport) {
      deck._redrawWidgets();
    } else {
      // Without layers no pass draws, but widgets still need the empty frame
      const mapLibreViewport = getMapLibreViewport(deck, map);
      deck._redrawWidgets(mapLibreViewport ? [mapLibreViewport] : []);
    }
    deck.props.onAfterRender?.({device});
  }
}

/**
 * Picking uses the stored view state, so it has to follow the center elevation that MapLibre
 * changes without a move event while terrain loads.
 */
function syncMapLibreElevation(deck: Deck, map: MapLibreMap): void {
  const elevation = getMapLibreCameraElevation(map, map.getZoom());
  const viewState = deck.props.viewState as MapViewState | null;
  if (viewState?.position?.[2] !== elevation) {
    onMapLibreMove(deck, map);
  }
}

function onMapLibreMove(deck: Deck, map: MapLibreMap): void {
  deck.setProps({viewState: getMapLibreViewState(map)});
  deck.needsRedraw({clearRedrawFlags: true});
}
