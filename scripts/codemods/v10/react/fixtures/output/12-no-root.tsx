import React from 'react';
import {useWidget} from '@deck.gl/react';
import {ZoomWidget} from '@deck.gl/react/widgets';
import type {Deck} from '@deck.gl/core';

export type Props = {deckRef: React.RefObject<Deck>};

export function Controls() {
  return <ZoomWidget placement="top-left" />;
}
