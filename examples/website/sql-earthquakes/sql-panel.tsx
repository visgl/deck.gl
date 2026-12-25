// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import './sql-panel.css';

import type {SQLProps} from './use-last-good-sql';

/**
 * Color scales for depth. The named palettes run backwards, so that shallow is bright, and end at
 * 1000, so that the deepest earthquakes, at 700 km, stay clear of the dark end.
 */
const PALETTES = {
  Sunset: "DOMAIN(0, 70, 300, 650), PALETTE('#ffb357', '#ff5f6d', '#9a6bff', '#46ded6')",
  Viridis: "DOMAIN(1000, 0), PALETTE('viridis')",
  Plasma: "DOMAIN(1000, 0), PALETTE('plasma')"
};

/** The SQL that the example opens with. */
export const DEFAULT_SQL: SQLProps = {
  query: 'SELECT * WHERE magnitude >= 5',
  getRadius: 'POWER(2, magnitude)',
  getFillColor: `SCALE_COLOR(depth_km, ${PALETTES.Sunset})`
};

/** The part of each SQL string that its control reads and replaces. */
const TOKENS: Record<keyof SQLProps, RegExp> = {
  query: /(?<=magnitude >= )[\d.]+/,
  getRadius: /(?<=POWER\()[\d.]+/,
  getFillColor: /DOMAIN\([^)]*\), PALETTE\([^)]*\)/
};

/** Editable SQL for each layer prop, with a slider or menu that rewrites one part of the text. */
export default function SQLPanel({
  text,
  errors,
  count,
  legendRef,
  onChange
}: {
  /** The SQL as typed. */
  text: SQLProps;
  /** Messages for the SQL that does not run. */
  errors: Partial<SQLProps>;
  /** Number of rows that `query` returned. */
  count?: number;
  /** Receives the element that holds the legend. */
  legendRef: React.Ref<HTMLDivElement>;
  /** Called with the new SQL when the reader types or uses a control. */
  onChange: (name: keyof SQLProps, sql: string) => void;
}) {
  // Until the table is there, an error could come from any of several edits
  const isLoading = count === undefined;

  /** Props that make a control read and replace its token in the SQL. */
  const bindControl = (name: keyof SQLProps) => ({
    value: text[name].match(TOKENS[name])?.[0] ?? '',
    disabled: isLoading || !TOKENS[name].test(text[name]),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      onChange(name, text[name].replace(TOKENS[name], event.target.value))
  });

  const palette = bindControl('getFillColor');

  /** Renders one prop: its name, its control or the SQL's error, and its SQL. */
  const renderField = (name: keyof SQLProps, control: React.ReactElement) => (
    <section>
      <div className="sql-control">
        <code>{name}</code>
        {errors[name] ? (
          <span id={`${name}-error`} role="alert">
            {errors[name]}
          </span>
        ) : (
          control
        )}
      </div>
      <textarea
        aria-label={`SQL for ${name}`}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] && `${name}-error`}
        // Browsers with `field-sizing` fit the text exactly
        rows={Math.ceil(text[name].length / 38)}
        spellCheck={false}
        disabled={isLoading}
        autoCapitalize="off"
        value={text[name]}
        onChange={event => onChange(name, event.target.value)}
      />
    </section>
  );

  return (
    <div className="sql-panel">
      <header>
        <b>Edit the SQL</b>
        <output>{isLoading ? 'Loading' : `${count.toLocaleString()} earthquakes`}</output>
      </header>
      <div ref={legendRef} />
      {renderField(
        'query',
        <input
          type="range"
          aria-label="Smallest magnitude"
          min={4.5}
          max={8}
          step={0.1}
          {...bindControl('query')}
        />
      )}
      {renderField(
        'getRadius',
        <input
          type="range"
          aria-label="Growth per magnitude"
          min={1.5}
          max={2.5}
          step={0.02}
          {...bindControl('getRadius')}
        />
      )}
      {renderField(
        'getFillColor',
        <select aria-label="Palette" {...palette}>
          {Object.entries(PALETTES).map(([name, sql]) => (
            <option key={name} value={sql}>
              {name}
            </option>
          ))}
          {!Object.values(PALETTES).includes(palette.value) && (
            <option value={palette.value}>Custom</option>
          )}
        </select>
      )}
    </div>
  );
}
