// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useCallback, useState} from 'react';
import {flushSync} from 'react-dom';

/** The layer props that the reader edits. */
export type SQLProps = {query: string; getRadius: string; getFillColor: string};

/** One edit: the SQL to draw, and the prop that changed. */
type Edit = {sql: SQLProps; changed: keyof SQLProps};

/**
 * Keeps the last SQL that worked, so that a typing error leaves the picture on screen.
 *
 * Workaround: when a SQL accessor fails, deck.gl calls the layer's `onError` and draws the layer
 * empty from the next frame on. No callback says that an accessor worked, so this hook keeps the
 * edits in a list and drops the newest one at each error, until it is back at SQL that draws.
 * That must happen before the next frame, which takes `flushSync` here and the `layers` prop, not
 * JSX layers, on `DeckGL`.
 */
export function useLastGoodSQL(initialSQL: SQLProps) {
  /** What the reader typed, valid or not. */
  const [text, setText] = useState(initialSQL);
  /** Edits passed to the layer, newest last. */
  const [edits, setEdits] = useState<Edit[]>([{sql: initialSQL, changed: 'query'}]);
  /** Error messages, by the SQL that caused them. */
  const [messages, setMessages] = useState<Record<string, string | undefined>>({});
  const current = edits[edits.length - 1];

  const editSQL = useCallback((changed: keyof SQLProps, value: string) => {
    setText(previous => ({...previous, [changed]: value}));
    setMessages(previous => ({...previous, [value]: undefined}));
    setEdits(previous => [
      ...previous,
      {sql: {...previous[previous.length - 1].sql, [changed]: value}, changed}
    ]);
  }, []);

  const onError = (error: Error) => {
    // `cause` is the SQL error, without deck.gl's description of the layer
    const {message} = (error.cause as Error) || error;
    flushSync(() => {
      setMessages(previous => ({...previous, [current.sql[current.changed]]: message}));
      setEdits(previous =>
        previous.length > 1 ? previous.filter(edit => edit !== current) : previous
      );
    });
    return true;
  };

  /** Messages about the text on screen; those about earlier typing stay hidden. */
  const errors = {
    query: messages[text.query],
    getRadius: messages[text.getRadius],
    getFillColor: messages[text.getFillColor]
  };
  return {text, sql: current.sql, errors, editSQL, onError};
}
