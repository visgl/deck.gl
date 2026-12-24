// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  getMapLibreCameraElevation,
  getMapLibreElevation,
  getMapLibreProjection,
  getMapLibreRenderParameters
} from '../../../modules/maplibre/src/compatibility';

import type {Map as MapLibreMap} from 'maplibre-gl';
import {expect, test} from 'vitest';

test('MapLibre compatibility normalizes public APIs', () => {
  const renderParameters = {nearZ: 1, farZ: 100};
  const v4Map = {
    getCameraTargetElevation: () => 40
  } as unknown as MapLibreMap;
  const v5Map = {
    getCenterElevation: () => 50,
    getProjection: () => ({type: 'globe'})
  } as unknown as MapLibreMap;

  expect(getMapLibreElevation(v4Map)).toBe(40);
  expect(getMapLibreElevation(v5Map)).toBe(50);
  expect(getMapLibreProjection(v4Map)).toBe('mercator');
  expect(getMapLibreProjection(v5Map)).toBe('globe');
  expect(getMapLibreRenderParameters(renderParameters)).toBe(renderParameters);
  expect(getMapLibreRenderParameters([], renderParameters)).toBe(renderParameters);
  expect(() => getMapLibreRenderParameters([])).toThrow('MapLibre GL JS 4.5.1 or later');
});

test('MapLibre globe camera targets the terrain from 6.22', () => {
  const getGlobeMap = (version?: string) =>
    ({
      version,
      getCenterElevation: () => 1000,
      getProjection: () => ({type: 'globe'})
    }) as unknown as MapLibreMap;

  // Before 6.22, sea level below zoom 11, the terrain from zoom 12, and a blend in between
  for (const version of ['5.24.1', '6.21.0', undefined]) {
    expect(getMapLibreCameraElevation(getGlobeMap(version), 10), version).toBe(0);
    expect(getMapLibreCameraElevation(getGlobeMap(version), 11.5), version).toBe(500);
    expect(getMapLibreCameraElevation(getGlobeMap(version), 12), version).toBe(1000);
  }
  for (const version of ['6.22.0', '6.23.0-pre.1', '7.0.0']) {
    expect(getMapLibreCameraElevation(getGlobeMap(version), 10), version).toBe(1000);
  }
});
