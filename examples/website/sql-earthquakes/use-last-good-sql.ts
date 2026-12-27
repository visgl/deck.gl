// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useCallback, useState} from 'react';
import {flushSync} from 'react-dom';

/** The layer props that the reader edits. */
export type SQLProps = {query: string; getRadius: string; getFillColor: string};

/** One edit: the prop that changed and its new SQL. */
type Edit = {changed: keyof SQLProps; value: string};

/** The SQL to draw: `base` with the newest edit of each prop on top. */
type History = {base: SQLProps; edits: Edit[]};

/** Number of edits that can still be dropped. deck.gl reports an error long before 20 more edits. */
const MAX_EDITS = 20;

/** Adds an edit. The oldest one becomes part of `base` when the list is full. */
function addEdit({base, edits}: History, edit: Edit): History {
  const [oldest, ...rest] = [...edits, edit];
  return edits.length < MAX_EDITS
    ? {base, edits: [...edits, edit]}
    : {base: {...base, [oldest.changed]: oldest.value}, edits: rest};
}

/**
 * Keeps the last SQL that worked, so that a typing error leaves the picture on screen.
 *
 * Workaround: when a SQL accessor fails, deck.gl calls the layer's `onError` and draws the layer
 * empty from the next frame on. The error does not name the accessor, and no callback says that an
 * accessor worked, so this hook keeps the latest edits and drops the one that can have caused the
 * error, until it is back at SQL that draws. That must happen before the next frame, which takes
 * `flushSync` here and the `layers` prop, not JSX layers, on `DeckGL`.
 */
export function useLastGoodSQL(initialSQL: SQLProps) {
  /** What the reader typed, valid or not. */
  const [text, setText] = useState(initialSQL);
  const [history, setHistory] = useState<History>({base: initialSQL, edits: []});
  /** The error in the text of each prop. */
  const [errors, setErrors] = useState<Partial<SQLProps>>({});

  const sql = {...history.base};
  for (const {changed, value} of history.edits) {
    sql[changed] = value;
  }

  /** Draws new SQL for one prop. */
  const editSQL = useCallback((changed: keyof SQLProps, value: string) => {
    setText(previous => ({...previous, [changed]: value}));
    setErrors(previous => ({...previous, [changed]: undefined}));
    setHistory(previous => addEdit(previous, {changed, value}));
  }, []);

  /**
   * Drops the edit that caused an error of the layer, and shows the error at its prop.
   * An error of `query` comes from the newest edit of `query`. An error of an accessor comes from
   * the newest edit of any prop, because `query` can leave out a column that an accessor reads.
   * Returns `true`, which tells deck.gl that the error is handled.
   */
  const onError = (error: Error) => {
    const isAccessorError = error.message.startsWith('evaluating SQL accessors');
    const failed = history.edits
      .filter(({changed}) => isAccessorError || changed === 'query')
      .pop();
    const {changed, value} = failed || {changed: 'query' as const, value: sql.query};
    // `cause` is the SQL error, without deck.gl's description of the layer
    const {message} = (error.cause as Error) || error;
    flushSync(() => {
      // The reader may have typed something else since
      if (value === text[changed]) {
        setErrors(previous => ({...previous, [changed]: message}));
      }
      setHistory(({base, edits}) => ({base, edits: edits.filter(edit => edit !== failed)}));
    });
    return true;
  };

  return {text, sql, errors, editSQL, onError};
}
