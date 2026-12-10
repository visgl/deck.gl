// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Tracks sublayer creation across all render passes for one layer in an animation frame. */
export class TileFrameBudget {
  /** Total number of tiles admitted this frame, including visible tiles. */
  private created = 0;
  /** Whether the guaranteed first hidden tile has already been admitted. */
  private createdHidden = false;
  /** Whether the latest render left hidden tiles waiting. */
  private deferred = false;
  /** Browser callback that resets this frame's budget. */
  private frame?: number;

  /** Admits visible tiles immediately and defers hidden tiles in request priority order. */
  getDeferredTiles<T>(
    limit: number,
    visibleCount: number,
    hiddenTiles: T[],
    getPriority: (tile: T) => number,
    requestUpdate: () => void
  ): Set<T> | null {
    this.created += visibleCount;
    const allowance = Math.max(Math.floor(limit) - this.created, this.createdHidden ? 0 : 1);
    const admitted = Math.min(hiddenTiles.length, allowance);
    this.created += admitted;
    this.createdHidden ||= admitted > 0;
    this.deferred = admitted < hiddenTiles.length;

    // Even a batch that fits can be followed by more tile loads within the same frame.
    if (this.created && this.frame === undefined) {
      this.frame = requestAnimationFrame(() => {
        this.frame = undefined;
        this.created = 0;
        this.createdHidden = false;
        if (this.deferred) {
          this.deferred = false;
          requestUpdate();
        }
      });
    }
    if (!this.deferred) return null;
    if (admitted > 0) {
      const priorities = new Map<T, number>();
      for (const tile of hiddenTiles) {
        const priority = getPriority(tile);
        priorities.set(tile, priority < 0 ? Number.MAX_SAFE_INTEGER : priority);
      }
      hiddenTiles.sort((a, b) => priorities.get(a)! - priorities.get(b)!);
    }
    return new Set(hiddenTiles.slice(admitted));
  }

  /** Cancels the pending callback when the layer is finalized. */
  finalize(): void {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
  }
}
