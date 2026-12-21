// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {MjolnirGestureEvent} from 'mjolnir.js';
import type {DeckProps} from './deck';

/** A map whose canvas may be shared by multiple Deck instances. */
type Host = NonNullable<DeckProps['_overlayInput']>;

/** Only the latest gesture on each map may move its camera. */
const gestures = new WeakMap<Host, OverlayDrag>();

/** Coordinate drag claims and deferred movement across all overlays on a map. */
export default class OverlayDrag {
  /** Join the gesture started by the first overlay on this canvas. */
  static start(host: Host, event: MjolnirGestureEvent): OverlayDrag {
    return gestures.get(host) ?? new OverlayDrag(host, event);
  }

  /** A fresh press supersedes any unresolved gesture, even after pointerup. */
  static reset(host: Host): void {
    gestures.get(host)?.cancel();
  }

  /** Number of overlays still waiting for the pointer-down pick. */
  private pending = 0;
  /** Any layer can veto camera movement for the entire gesture. */
  private claimed = false;
  /** Only replay movement when this gesture disabled native panning. */
  private deferred = false;
  /** Restore the host's original panning configuration once. */
  private resume?: () => void;
  /** A released gesture can still be waiting for a pick. */
  private ended = false;
  /** Cumulative displacement already applied to the map. */
  private applied = {x: 0, y: 0};

  /** Keep the latest displacement until all overlays have decided. */
  private constructor(
    private host: Host,
    private latest: MjolnirGestureEvent
  ) {
    gestures.set(host, this);
    host.getCanvas().ownerDocument.defaultView?.addEventListener('blur', this.cancel);
  }

  /** Stop native panning before the map handles the corresponding mouse move. */
  private suspend(): void {
    const {dragPan} = this.host;
    if (gestures.get(this.host) === this && dragPan?.isEnabled()) {
      const options = '_inertiaOptions' in dragPan ? dragPan._inertiaOptions : undefined;
      dragPan.disable();
      this.resume = () => dragPan.enable(options);
    }
  }

  /** Reserve the gesture while one overlay waits for its GPU read. */
  defer(): void {
    this.pending++;
    this.suspend();
    this.deferred = Boolean(this.resume);
  }

  /** A synchronous layer claim also blocks pending overlays from panning. */
  claim(): void {
    this.claimed = true;
    this.suspend();
  }

  /** Apply queued movement only after the last outstanding decision. */
  resolve(handled: boolean): void {
    this.pending--;
    this.claimed ||= handled;
    this.move(this.latest);
    if (this.ended && !this.pending && gestures.get(this.host) === this) {
      gestures.delete(this.host);
    }
  }

  /** Each overlay sees the same cumulative offsets. Apply each delta once. */
  move(event: MjolnirGestureEvent): void {
    this.latest = event;
    if (gestures.get(this.host) !== this || !this.deferred || this.claimed || this.pending) {
      return;
    }
    const {deltaX: x = 0, deltaY: y = 0} = event;
    const dx = this.applied.x - x;
    const dy = this.applied.y - y;
    if (dx || dy) {
      this.applied = {x, y};
      this.host.panBy([dx, dy], {duration: 0});
    }
  }

  /** Restore native panning on release but allow a short drag to finish picking. */
  end(): void {
    if (this.ended) {
      return;
    }
    this.ended = true;
    if (!this.pending && gestures.get(this.host) === this) {
      gestures.delete(this.host);
    }
    this.resume?.();
    this.resume = undefined;
    this.host.getCanvas().ownerDocument.defaultView?.removeEventListener('blur', this.cancel);
  }

  /** Discard queued movement on cancellation, blur or a new press. */
  cancel = (): void => {
    if (gestures.get(this.host) === this) {
      gestures.delete(this.host);
      this.end();
    }
  };
}
