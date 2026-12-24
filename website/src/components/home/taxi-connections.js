// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ArcLayer} from '@deck.gl/layers';
import {tripLoopLength} from './taxi-data';

/** Local degree-to-meter scales used to group nearby points around New York City. */
const metersPerLongitude = 84_300;
const metersPerLatitude = 111_190;
const connectionCellSize = 660;
const originColor = [205, 154, 255, 245];
const destinationColor = [138, 255, 230, 245];

/** Limits the featured overlays to the area around the homepage camera. */
function inFeaturedArea([longitude, latitude]) {
  return longitude >= -74.035 && longitude <= -73.94 && latitude >= 40.688 && latitude <= 40.783;
}

/** Groups close endpoints while retaining approximate sample positions. */
function getCell([longitude, latitude], size) {
  return [
    Math.floor((longitude * metersPerLongitude) / size),
    Math.floor((latitude * metersPerLatitude) / size)
  ];
}

/** Aggregates completed paths by origin and destination and selects a readable sample. */
function getConnections(routes) {
  const cells = new Map();
  for (const {path, endTime, timestamps} of routes) {
    // The trip decoder truncates some routes when it slices them to the animation window.
    if (endTime > tripLoopLength || timestamps.at(-1) < endTime - 1e-6) continue;
    const sourcePosition = path[0].slice(0, 2);
    const targetPosition = path.at(-1).slice(0, 2);
    if (!inFeaturedArea(sourcePosition) && !inFeaturedArea(targetPosition)) continue;

    const [sourceLongitude, sourceLatitude] = sourcePosition;
    const [targetLongitude, targetLatitude] = targetPosition;
    const distance = Math.hypot(
      (targetLongitude - sourceLongitude) * metersPerLongitude,
      (targetLatitude - sourceLatitude) * metersPerLatitude
    );
    if (distance < 700 || distance > 7500) continue;

    const key = `${getCell(sourcePosition, connectionCellSize)}:${getCell(targetPosition, connectionCellSize)}`;
    const existing = cells.get(key);
    if (existing) {
      existing.count++;
    } else {
      cells.set(key, {sourcePosition, targetPosition, count: 1, distance});
    }
  }
  return [...cells.values()]
    .sort((a, b) => b.count - a.count || Math.abs(a.distance - 3650) - Math.abs(b.distance - 3650))
    .slice(0, 36);
}

/** Renders a representative sample of completed trips as pickup-to-drop-off arcs. */
export function createTaxiConnections(routes) {
  return new ArcLayer({
    id: 'taxi-map-connections',
    data: getConnections(routes),
    getSourcePosition: connection => connection.sourcePosition,
    getTargetPosition: connection => connection.targetPosition,
    getSourceColor: originColor,
    getTargetColor: destinationColor,
    getWidth: ({count}) => 1.4 + Math.sqrt(count) * 0.9,
    getHeight: 0.44,
    antialiasing: true,
    parameters: {depthWriteEnabled: false}
  });
}
