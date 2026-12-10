import React from 'react';
import {ZoomWidget, useWidget} from '@deck.gl/react';
import type {DeckGLRef} from '@deck.gl/react';

export type Props = {deckRef: React.RefObject<DeckGLRef>};

export function Controls() {
  return <ZoomWidget placement="top-left" />;
}
