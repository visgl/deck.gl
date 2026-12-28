// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Device, QuerySet, RenderPassProps} from '@luma.gl/core';

/** Timings of one deck.gl draw operation, reported by `Deck.props._onFrameTimings` */
export type FrameTimings = {
  /** CPU time, in milliseconds, spent rendering layers, including effects but excluding readback */
  cpuTime: number;
  /**
   * Sum of the GPU durations, in milliseconds, of the draw operation's layers render passes.
   * Omitted when timestamp queries are unavailable, owned by another profiler, exhausted or fail.
   */
  gpuTime?: number;
};

/** Render pass props that make a render pass write its begin and end timestamps */
export type RenderPassTimestamps = Required<
  Pick<RenderPassProps, 'timestampQuerySet' | 'beginTimestampIndex' | 'endTimestampIndex'>
>;

/** Upper bound on timed render passes per draw. Each pass uses two query slots. */
const MAX_TIMED_RENDER_PASSES = 32;
/** Upper bound on draws whose GPU timestamps are awaiting readback */
const MAX_PENDING_QUERY_SETS = 4;

/**
 * Measures the CPU time of a draw operation and, when the device supports `'timestamp-query'`,
 * the summed GPU time of its render passes.
 */
export class FrameTimer {
  /** Device that owns the query sets */
  readonly device: Device;

  /** Receives completed samples. Not called after `destroy`. */
  private onFrameTimings: (timings: FrameTimings, isScreenDraw: boolean) => void;
  /** Query sets whose results have been read, ready for another draw */
  private freeQuerySets: QuerySet[] = [];
  /** Number of live query sets: free, in use by the current draw or awaiting readback */
  private querySetCount = 0;
  /** Query set of the current draw, or null if its GPU time is not measured */
  private frameQuerySet: QuerySet | null = null;
  /** Number of render passes the current draw has requested timestamps for */
  private frameRenderPassCount = 0;
  /** Start of the current draw, from `performance.now()` */
  private frameStartTime = 0;
  /** Set by `destroy`. Suppresses samples and releases query sets as their readbacks settle. */
  private isDestroyed = false;

  /**
   * @param device Device that renders the timed draws
   * @param onFrameTimings Receives each completed sample and whether it timed a screen draw
   */
  constructor(
    device: Device,
    onFrameTimings: (timings: FrameTimings, isScreenDraw: boolean) => void
  ) {
    this.device = device;
    this.onFrameTimings = onFrameTimings;
  }

  /** Starts timing a draw operation. Should be followed by `endFrame` or `abortFrame`. */
  beginFrame(): void {
    // Never reuse an incomplete measurement from an interrupted draw.
    this.abortFrame();
    this.frameStartTime = performance.now();
    this.frameQuerySet = this._getQuerySet();
    this.frameRenderPassCount = 0;
  }

  /**
   * Returns props that time the next render pass of this draw,
   * or null if GPU time is not measured.
   */
  getRenderPassTimestamps(): RenderPassTimestamps | null {
    if (!this.frameQuerySet) {
      return null;
    }
    const beginTimestampIndex = this.frameRenderPassCount * 2;
    this.frameRenderPassCount++;
    if (this.frameRenderPassCount > MAX_TIMED_RENDER_PASSES) {
      // A partial sum would under-report, so this draw is not GPU timed.
      return null;
    }
    return {
      timestampQuerySet: this.frameQuerySet,
      beginTimestampIndex,
      endTimestampIndex: beginTimestampIndex + 1
    };
  }

  /**
   * Finishes timing a draw operation. All timed render passes must have ended.
   * When GPU time is read back, the sample is delivered after readback settles, without `gpuTime`
   * if it failed.
   * @returns The sample if no GPU time is read back, otherwise null. The caller passes it to
   * `reportTimings` once the draw operation has finished, because the callback may finalize Deck.
   */
  endFrame(isScreenDraw = false): FrameTimings | null {
    if (this.isDestroyed) return null;
    const cpuTime = performance.now() - this.frameStartTime;
    const querySet = this.frameQuerySet;
    const renderPassCount = this.frameRenderPassCount;

    if (!querySet || renderPassCount === 0 || renderPassCount > MAX_TIMED_RENDER_PASSES) {
      this.abortFrame();
      return {cpuTime};
    }
    this.frameQuerySet = null;

    const durations: Promise<number>[] = [];
    for (let passIndex = 0; passIndex < renderPassCount; passIndex++) {
      durations.push(querySet.readTimestampDuration(passIndex * 2, passIndex * 2 + 1));
    }
    Promise.all(durations).then(
      passDurations => {
        this._releaseQuerySet(querySet);
        const gpuTime = passDurations.reduce((sum, duration) => sum + Math.max(0, duration), 0);
        this.reportTimings(Number.isFinite(gpuTime) ? {cpuTime, gpuTime} : {cpuTime}, isScreenDraw);
      },
      () => {
        // e.g. a WebGL disjoint event invalidated a query. Unread results may remain queued
        // in the query set, so it is not reused.
        this._destroyQuerySet(querySet);
        this.reportTimings({cpuTime}, isScreenDraw);
      }
    );
    return null;
  }

  /** Delivers a completed sample, unless the timer has been destroyed */
  reportTimings(timings: FrameTimings, isScreenDraw = false): void {
    if (!this.isDestroyed) {
      this.onFrameTimings(timings, isScreenDraw);
    }
  }

  /** Discards an interrupted measurement */
  abortFrame(): void {
    if (this.frameQuerySet) {
      this._destroyQuerySet(this.frameQuerySet);
      this.frameQuerySet = null;
    }
  }

  /** Releases query sets and drops samples that have not been delivered */
  destroy(): void {
    this.isDestroyed = true;
    this.abortFrame();
    for (const querySet of this.freeQuerySets) {
      querySet.destroy();
    }
    this.freeQuerySets = [];
  }

  /** Returns a query set for this draw, or null if GPU time cannot be measured */
  private _getQuerySet(): QuerySet | null {
    if (
      this.isDestroyed ||
      !this.device.features.has('timestamp-query') ||
      // An encoder profiler owns its pass timestamps. WebGL elapsed-time queries cannot nest.
      this.device.commandEncoder.getTimeProfilingQuerySet()
    ) {
      return null;
    }
    const querySet = this.freeQuerySets.pop();
    if (querySet) {
      return querySet;
    }
    if (this.querySetCount >= MAX_PENDING_QUERY_SETS) {
      return null;
    }
    try {
      const newQuerySet = this.device.createQuerySet({
        id: 'deck-frame-timer',
        type: 'timestamp',
        count: MAX_TIMED_RENDER_PASSES * 2
      });
      this.querySetCount++;
      return newQuerySet;
    } catch {
      // Timing is best-effort on devices that cannot allocate a query set.
      return null;
    }
  }

  /** Returns a query set to the pool after its results have been read */
  private _releaseQuerySet(querySet: QuerySet): void {
    if (this.isDestroyed) {
      this._destroyQuerySet(querySet);
    } else {
      this.freeQuerySets.push(querySet);
    }
  }

  /** Destroys a query set and frees its place in the pool */
  private _destroyQuerySet(querySet: QuerySet): void {
    querySet.destroy();
    this.querySetCount--;
  }
}
