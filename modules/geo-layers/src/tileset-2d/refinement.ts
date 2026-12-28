// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Tile2D} from '@loaders.gl/tiles/tileset-2d';
import type {Tile2DHeader} from './tile-2d-header';
import type {LODStrategy} from './tileset-2d';

/** Selection and visibility flags for the default consumer or a view-local record. */
export type TileRefinementState = {
  /** Whether traversal selected this tile directly. */
  isSelected: boolean;
  /** Whether refinement includes this tile in the rendered result. */
  isVisible: boolean;
  /** Temporary ancestor/descendant traversal flags. */
  state?: number;
};

/** Shared tree shape for local TileLayer and loaders.gl Tile2DLayer entries. */
type Tile = Tile2DHeader | Tile2D;

/** Failed and empty requests are settled for placeholder refinement. */
function isSettled(tile: Tile): boolean {
  return 'isSettled' in tile ? tile.isSettled : tile.isLoaded;
}

/** Resolves mutable flags without coupling refinement to their owner. */
type GetTileState = (tile: Tile) => TileRefinementState;

/** Marks a tile as visited while hiding its descendants. */
const VISITED = 1;
/** Marks a loaded tile as contributing visible content. */
const VISIBLE = 2;

/** Applies one shared implementation of built-in refinement to any consumer. */
export function refineTileStates<T extends Tile>(
  tiles: readonly T[],
  strategy: 'best-available' | 'no-overlap' | 'never',
  resolveState: (tile: T) => TileRefinementState,
  lodStrategy: LODStrategy = 'none'
): void {
  const getState = resolveState as GetTileState;
  if (strategy === 'never') return;
  for (const tile of tiles) getState(tile).state = 0;
  for (const tile of tiles) {
    if (!getState(tile).isSelected) continue;
    const isCovered = showLoadedAncestor(tile, getState);
    // Coverage ancestors are nearly always loaded, so also show the sharper tiles they would hide
    const keepChildren = lodStrategy === 'coverage' && !isSettled(tile) && !tile.content;
    if (strategy === 'best-available' && (!isCovered || keepChildren)) {
      showLoadedChildren(tile, getState);
    }
  }
  const ordered = strategy === 'no-overlap' ? [...tiles].sort((a, b) => a.zoom - b.zoom) : tiles;
  for (const tile of ordered) {
    const flags = getState(tile);
    flags.isVisible = Boolean(flags.state! & VISIBLE);
    if (strategy === 'no-overlap') {
      if (flags.isVisible || flags.state! & VISITED) {
        for (const child of tile.children || []) getState(child).state = VISITED;
      } else if (flags.isSelected) {
        showLoadedChildren(tile, getState);
      }
    }
  }
}

/** Selects only the closest loaded tile or ancestor as a fallback. */
function showLoadedAncestor(start: Tile, getState: GetTileState): boolean {
  for (let tile: Tile | null = start; tile; tile = tile.parent) {
    if (isSettled(tile) || tile.content) {
      getState(tile).state! |= VISIBLE;
      return true;
    }
  }
  return false;
}

/** Selects loaded descendants without hiding usable grandchildren. */
function showLoadedChildren(tile: Tile, getState: GetTileState): void {
  for (const child of tile.children || []) {
    if (isSettled(child) || child.content) getState(child).state! |= VISIBLE;
    else showLoadedChildren(child, getState);
  }
}
