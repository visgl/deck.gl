// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';

import type {YearRange} from './ship-logs';

/** First year in the data. */
const FIRST_YEAR = 1750;
/** Last year in the data. */
const LAST_YEAR = 1859;
/** Every year in the data. */
const YEARS = Array.from({length: LAST_YEAR - FIRST_YEAR + 1}, (_, i) => FIRST_YEAR + i);
/** Years that the play button starts with when none are selected. */
const FIRST_RANGE: YearRange = [FIRST_YEAR, FIRST_YEAR + 14];
/** Time between two steps of the animation, in milliseconds. */
const STEP_INTERVAL = 120;

/** Moves a range by a number of years, and stops it at the ends of the chart. */
function moveRange([first, last]: YearRange, offset: number): YearRange {
  const step = Math.max(FIRST_YEAR - first, Math.min(offset, LAST_YEAR - last));
  return [first + step, last + step];
}

/** The range one year later, or the first years again after the last year. */
function getNextRange(range: YearRange | null): YearRange {
  if (!range) return FIRST_RANGE;
  return range[1] < LAST_YEAR
    ? moveRange(range, 1)
    : [FIRST_YEAR, FIRST_YEAR + range[1] - range[0]];
}

/**
 * A bar for each year. Drag across the bars to select years, drag the selection to move it, and
 * click it to clear it. The arrow keys move the selection and Escape clears it.
 */
export default function YearChart({
  totals,
  range,
  onChange
}: {
  totals: Map<number, number>;
  range: YearRange | null;
  onChange: (range: YearRange | null) => void;
}) {
  const [isPlaying, setPlaying] = useState(false);
  /** The current drag: its first year, and the selection if it started inside one. */
  const drag = useRef<{start: number; selection: YearRange | null; hasMoved: boolean} | null>(null);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setTimeout(() => onChange(getNextRange(range)), STEP_INTERVAL);
    return () => clearTimeout(timer);
  }, [isPlaying, range, onChange]);

  /** Whether the selection includes a year. */
  const isSelected = (year: number) => range !== null && year >= range[0] && year <= range[1];

  /** Finds the year under the pointer, or the nearest one when the pointer leaves the chart. */
  const getYear = ({clientX, currentTarget}: React.PointerEvent) => {
    const {left, width} = currentTarget.getBoundingClientRect();
    const index = Math.floor(((clientX - left) / width) * YEARS.length);
    return YEARS[Math.max(0, Math.min(index, YEARS.length - 1))];
  };

  /** Starts a drag, and pauses the animation. */
  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    setPlaying(false);
    // Keep receiving events when the pointer leaves the chart
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = getYear(event);
    drag.current = {start, selection: isSelected(start) ? range : null, hasMoved: false};
  };
  /** Moves the selection, or selects the years from the start of the drag to the pointer. */
  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return;
    const {start, selection, hasMoved} = drag.current;
    const year = getYear(event);
    if (year === start && !hasMoved) return;
    drag.current.hasMoved = true;
    onChange(
      selection
        ? moveRange(selection, year - start)
        : [Math.min(start, year), Math.max(start, year)]
    );
  };
  /** Ends a drag. A click without a drag selects one year, or clears the selection. */
  const onPointerUp = () => {
    if (drag.current && !drag.current.hasMoved) {
      const {start, selection} = drag.current;
      onChange(selection ? null : [start, start]);
    }
    drag.current = null;
  };
  /** Moves the selection with the arrow keys, and clears it with Escape. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    const offset = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
    if (offset) {
      onChange(range ? moveRange(range, offset) : FIRST_RANGE);
    } else if (event.key === 'Escape') {
      onChange(null);
    } else {
      return;
    }
    setPlaying(false);
    event.preventDefault();
  };

  const highest = Math.max(...totals.values(), 1);
  return (
    <div className="year-chart">
      <button onClick={() => setPlaying(!isPlaying)} aria-label={isPlaying ? 'Pause' : 'Play'}>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d={isPlaying ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M4 2l10 6-10 6z'} />
        </svg>
      </button>
      <div className="year-chart-body">
        <div
          className="year-bars"
          role="slider"
          tabIndex={0}
          aria-label="Years"
          aria-valuemin={FIRST_YEAR}
          aria-valuemax={LAST_YEAR}
          aria-valuenow={range ? range[0] : FIRST_YEAR}
          aria-valuetext={range ? range.join(' to ') : 'All years'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
        >
          {YEARS.map(year => (
            <div
              key={year}
              className={isSelected(year) ? 'selected' : range ? 'dimmed' : ''}
              title={`${year}: ${(totals.get(year) ?? 0).toLocaleString()}`}
            >
              <div style={{height: `${(100 * (totals.get(year) ?? 0)) / highest}%`}} />
            </div>
          ))}
        </div>
        <div className="year-labels" aria-hidden="true">
          <span>{FIRST_YEAR}</span>
          <span>1800</span>
          <span>{LAST_YEAR}</span>
        </div>
      </div>
    </div>
  );
}
