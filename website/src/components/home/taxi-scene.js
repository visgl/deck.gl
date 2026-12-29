// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {AmbientLight, DirectionalLight, LightingEffect, MapView} from '@deck.gl/core';
import {TripsLayer} from '@deck.gl/geo-layers';
import {PolygonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {Map as MapLibreMap} from 'maplibre-gl';
import {createCityStyle, CITY_THEMES} from './city-theme';
import {TRIP_LOOP_LENGTH, TRIP_TRAIL_LENGTH} from './taxi-data';

/** Camera of the captured stills, looking north at lower Manhattan from the harbor. */
const CAMERA = {center: [-74.0177, 40.706], zoom: 14.7, pitch: 50, bearing: 8};
/** The same, for the narrow still. */
const MOBILE_CAMERA = {center: [-74.0112, 40.7065], zoom: 13.75, pitch: 50, bearing: 8};
/** The point that the city turns around, near Wall Street. */
const PIVOT = [-74.0095, 40.7075];
/** Degrees that the camera turns when the pointer reaches a side of the scene. */
const LEAN_BEARING = 7;
/** Degrees that the camera tilts when the pointer reaches the top or bottom. */
const LEAN_PITCH = 4;
/** Degrees of turn for each pixel dragged. */
const TURN_SPEED = 0.2;
/** Milliseconds in which the camera covers about two thirds of the way to its target. */
const FOLLOW_EASING = 220;
/** The same, for the turn back after a drag. */
const RETURN_EASING = 600;

/** Trip timestamp units advanced per second of playback. */
const PLAYBACK_SPEED = 60;
/** Point in the trip loop used for the paused captures. */
const PREVIEW_START_TIME = 840;

/** Turns the camera around the pivot, so that the city stays in the same part of the scene. */
function turnAroundPivot([longitude, latitude], degrees) {
  const angle = (-degrees * Math.PI) / 180;
  const longitudeScale = Math.cos((PIVOT[1] * Math.PI) / 180);
  const x = (longitude - PIVOT[0]) * longitudeScale;
  const y = latitude - PIVOT[1];
  return [
    PIVOT[0] + (x * Math.cos(angle) - y * Math.sin(angle)) / longitudeScale,
    PIVOT[1] + x * Math.sin(angle) + y * Math.cos(angle)
  ];
}

/** Locates each active trip head by interpolating between its adjacent timed positions. */
function getTripHeads(trips, time) {
  const heads = [];
  for (const {path, timestamps, vendor} of trips) {
    let start = 0;
    let end = timestamps.length - 1;
    if (time < timestamps[start] || time > timestamps[end]) {
      continue;
    }
    while (end - start > 1) {
      const middle = (start + end) >> 1;
      if (timestamps[middle] <= time) {
        start = middle;
      } else {
        end = middle;
      }
    }
    const duration = timestamps[end] - timestamps[start];
    const fraction = duration > 0 ? (time - timestamps[start]) / duration : 1;
    const from = path[start];
    const to = path[end];
    heads.push({
      position: [
        from[0] + (to[0] - from[0]) * fraction,
        from[1] + (to[1] - from[1]) * fraction,
        from[2] + (to[2] - from[2]) * fraction
      ],
      vendor
    });
  }
  return heads;
}

/** Checks that a decoded trip has timed positions inside the scene bounds. */
function isNewYorkTrip({path, timestamps}) {
  return (
    path.length > 1 &&
    path.length === timestamps.length &&
    timestamps.every(Number.isFinite) &&
    path.every(
      ([longitude, latitude]) =>
        longitude >= -74.35 && longitude <= -73.55 && latitude >= 40.45 && latitude <= 41
    )
  );
}

/**
 * Creates the live city and returns its playback and cleanup controls.
 * Without `initialPlaying` it plays, unless the reader prefers reduced motion.
 */
export function createTaxiScene({
  container,
  data,
  dark,
  initialPlaying,
  signal,
  getCaptureSize,
  onReady,
  onPlaybackChange,
  onError
}) {
  const [trips, buildings] = data;
  const animatedTrips = trips.filter(isNewYorkTrip);
  if (!animatedTrips.length) {
    throw new Error('No taxi trips to display');
  }
  const theme = CITY_THEMES[dark ? 'dark' : 'light'];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // MapLibre throws here if the browser has no WebGL, so the still stays.
  const map = new MapLibreMap({
    container,
    style: createCityStyle(theme),
    // The page owns scrolling and touch. Dragging is handled below.
    interactive: false,
    // The caption has the credits.
    attributionControl: false,
    fadeDuration: 0,
    maxPitch: 70
  });

  // Only buildings write depth, so the ground, trails and heads do not cut into each other.
  const groundParameters = {depthWriteEnabled: false};
  const groundLayer = new PolygonLayer({
    id: 'city-ground',
    data: [theme.ground],
    getPolygon: polygon => polygon,
    getFillColor: [0, 0, 0, 0],
    stroked: false,
    // Receives shadows without casting one on itself.
    shadowEnabled: false,
    parameters: groundParameters
  });
  const buildingLayer = new PolygonLayer({
    id: 'city-buildings',
    data: buildings,
    getPolygon: building => building.polygon,
    getElevation: building => building.height,
    getFillColor: theme.building,
    material: theme.material,
    extruded: true,
    stroked: false,
    // Solid, so the GPU can skip the walls behind other buildings
    parameters: {blend: false}
  });
  const tripsLayer = new TripsLayer({
    id: 'city-trips',
    data: animatedTrips,
    getPath: trip => trip.path,
    getColor: ({vendor}) => theme.trails[vendor],
    trailLength: TRIP_TRAIL_LENGTH,
    widthMinPixels: 4,
    capRounded: true,
    jointRounded: true,
    shadowEnabled: false,
    parameters: groundParameters
  });
  const headLayer = new ScatterplotLayer({
    id: 'city-trip-heads',
    billboard: true,
    radiusUnits: 'pixels',
    getRadius: 5,
    stroked: true,
    lineWidthUnits: 'pixels',
    getLineWidth: 1.25,
    getFillColor: ({vendor}) => theme.heads[vendor],
    getLineColor: ({vendor}) => theme.headStrokes[vendor],
    shadowEnabled: false,
    parameters: groundParameters
  });

  let playing = initialPlaying ?? !reducedMotion.matches;
  let currentTime = PREVIEW_START_TIME;
  let animationFrame = 0;
  let lastFrameTime;
  let inView = false;
  let ready = false;
  /** Where the pointer sits in the scene, from -1 to 1 on each axis. */
  let lean = [0, 0];
  let dragStart = null;
  let turn = 0;
  let easing = FOLLOW_EASING;
  /** The part of the lean and turn that the camera has reached. */
  let reached = {bearing: 0, pitch: 0};

  /** Updates the animated layers. */
  function getLayers() {
    return [
      groundLayer,
      buildingLayer,
      // The taxis are a little above the street. Drawn last, only the buildings in front of them hide them.
      tripsLayer.clone({currentTime}),
      headLayer.clone({data: getTripHeads(animatedTrips, currentTime)})
    ];
  }

  /** Frames the scene like the captured still, which covers the same box. */
  function getView() {
    const {width: captureWidth, height: captureHeight} = getCaptureSize();
    const width = container.clientWidth || captureWidth;
    const height = container.clientHeight || captureHeight;
    const scale = Math.max(width / captureWidth, height / captureHeight);
    const view = captureWidth < 600 ? MOBILE_CAMERA : CAMERA;
    return {
      ...view,
      zoom: view.zoom + Math.log2(scale),
      // Keeps the still's perspective when the scene has another shape. MapLibre's camera is 1.5 heights away.
      fieldOfView: (Math.atan(height / (3 * scale * captureHeight)) * 360) / Math.PI
    };
  }

  /** Gives the map and the overlay the same field of view, which the overlay does not read from the map. */
  function updateFieldOfView() {
    const {fieldOfView} = getView();
    map.setVerticalFieldOfView(fieldOfView);
    overlay.setProps({views: new MapView({id: 'maplibre', fovy: fieldOfView})});
  }

  /** Moves the camera to the view, plus the lean and turn it has reached. */
  function updateCamera() {
    const view = getView();
    map.jumpTo({
      zoom: view.zoom,
      center: turnAroundPivot(view.center, reached.bearing),
      bearing: view.bearing + reached.bearing,
      pitch: view.pitch + reached.pitch
    });
  }

  /** Eases the camera toward the pointer. Returns whether it is still moving. */
  function easeCamera(elapsed) {
    const share = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / easing);
    const remaining = {
      bearing: turn + lean[0] * LEAN_BEARING - reached.bearing,
      pitch: lean[1] * LEAN_PITCH - reached.pitch
    };
    if (Math.abs(remaining.bearing) + Math.abs(remaining.pitch) < 0.01) {
      easing = FOLLOW_EASING;
      return false;
    }
    reached = {
      bearing: reached.bearing + remaining.bearing * share,
      pitch: reached.pitch + remaining.pitch * share
    };
    updateCamera();
    return true;
  }

  /** Fits the scene to its box. */
  function handleResize() {
    updateFieldOfView();
    updateCamera();
  }

  let cameraMoving = false;

  /** Draws one frame, then asks for the next one. */
  function animate(frameTime) {
    animationFrame = 0;
    const elapsed = lastFrameTime === undefined ? 16 : Math.min(frameTime - lastFrameTime, 100);
    lastFrameTime = frameTime;
    cameraMoving = easeCamera(elapsed);
    if (playing) {
      currentTime = (currentTime + (elapsed / 1000) * PLAYBACK_SPEED) % TRIP_LOOP_LENGTH;
      overlay.setProps({layers: getLayers()});
    }
    scheduleAnimation();
  }

  /** Runs while the scene is visible and something moves. */
  function scheduleAnimation() {
    if ((playing || cameraMoving) && ready && inView && !document.hidden) {
      animationFrame ||= requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrameTime = undefined;
    }
  }

  /** Plays or pauses the taxis. */
  function setPlaying(value) {
    playing = value;
    onPlaybackChange(playing);
    scheduleAnimation();
  }

  /** Pauses and straightens the camera when the reader turns on reduced motion. */
  function handleReducedMotion(event) {
    if (event.matches) {
      setPlaying(false);
      resetLean();
    }
  }

  const lighting = new LightingEffect({
    ambient: new AmbientLight({intensity: theme.ambient}),
    sun: new DirectionalLight({
      intensity: theme.sun,
      direction: theme.sunDirection,
      castShadows: true
    })
  });
  lighting.shadowColor = theme.shadow;

  const overlay = new MapLibreOverlay({
    layers: getLayers(),
    effects: [lighting],
    getCursor: () => 'inherit',
    onError
  });
  map.addControl(overlay);
  handleResize();
  map.on('resize', handleResize);
  // Without the base map the page keeps the still. The city can do without a single tile.
  map.on('error', ({error, tile}) => {
    if (!ready && !tile) {
      onError(error);
    }
  });
  /** Goes live once each map tile has drawn or failed. */
  function handleIdle() {
    // After a failed tile the map is also idle while the other tiles load.
    if (!map.areTilesLoaded()) {
      return;
    }
    map.off('idle', handleIdle);
    if (!map.queryRenderedFeatures().length) {
      onError(new Error('No map tiles to display'));
    } else if (!signal.aborted) {
      ready = true;
      onPlaybackChange(playing);
      onReady();
      scheduleAnimation();
    }
  }
  map.on('idle', handleIdle);

  /** Lets the camera move toward its target. */
  function startCamera() {
    cameraMoving = true;
    scheduleAnimation();
  }

  /** Leans the camera toward the pointer, and turns it during a drag. */
  function handleMove(event) {
    if (dragStart && event.isPrimary) {
      turn = dragStart.turn - (event.clientX - dragStart.x) * TURN_SPEED;
      easing = FOLLOW_EASING;
    }
    if (event.pointerType !== 'touch' && !reducedMotion.matches) {
      const {left, top, width, height} = container.getBoundingClientRect();
      lean = [
        ((event.clientX - left) / width) * 2 - 1,
        1 - ((event.clientY - top) / height) * 2
      ];
    }
    startCamera();
  }

  /** Remembers where a drag starts. A pinch must not shake the city, so only one finger turns it. */
  function startDrag(event) {
    if (event.button === 0 && event.isPrimary) {
      dragStart = {x: event.clientX, turn};
      container.setPointerCapture(event.pointerId);
    }
  }

  /** Lets the city turn back the short way, so that it does not stay behind the headline. */
  function endDrag(event) {
    if (dragStart && event.isPrimary) {
      dragStart = null;
      reached.bearing -= 360 * Math.round(reached.bearing / 360);
      turn = 0;
      easing = RETURN_EASING;
      startCamera();
    }
  }

  /** Straightens the camera when the pointer leaves. */
  function resetLean() {
    lean = [0, 0];
    startCamera();
  }

  container.addEventListener('pointermove', handleMove);
  container.addEventListener('pointerdown', startDrag);
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  container.addEventListener('pointerleave', resetLean);
  document.addEventListener('visibilitychange', scheduleAnimation);
  reducedMotion.addEventListener('change', handleReducedMotion);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    scheduleAnimation();
  });
  observer.observe(container);

  return {
    setPlaying,
    /** Removes the scene and its listeners. */
    finalize() {
      ready = false;
      container.removeEventListener('pointermove', handleMove);
      container.removeEventListener('pointerdown', startDrag);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      container.removeEventListener('pointerleave', resetLean);
      document.removeEventListener('visibilitychange', scheduleAnimation);
      reducedMotion.removeEventListener('change', handleReducedMotion);
      observer.disconnect();
      cancelAnimationFrame(animationFrame);
      map.remove();
    }
  };
}
