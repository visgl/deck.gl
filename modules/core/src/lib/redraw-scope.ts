// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Accumulates all invalidation owners without losing mixed or unknown causes. */
export default class RedrawScope {
  /** All causes since the previous draw, including unowned work. */
  private owners = new Set<string | null>();

  /** Record a cause without overwriting earlier owners. */
  add(viewId: string | null): void {
    this.owners.add(viewId);
  }

  /** Whether any cause has been recorded. */
  get hasPending(): boolean {
    return this.owners.size > 0;
  }

  /** The sole known owner, or null for mixed, absent or unknown ownership. */
  get owner(): string | null {
    return this.owners.size === 1 ? this.owners.values().next().value || null : null;
  }

  /** Begin a new invalidation interval. */
  clear(): void {
    this.owners.clear();
  }
}
