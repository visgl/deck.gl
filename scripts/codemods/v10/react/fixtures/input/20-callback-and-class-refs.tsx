import React from 'react';
import DeckGL from '@deck.gl/react';
import {Wrapper} from './wrapper';

export function App({layers}) {
  const deckRef = React.useRef<any>(null);
  const redraw = () => deckRef.current.deck.redraw();
  return (
    <DeckGL
      ref={instance => {
        deckRef.current = instance;
      }}
      layers={layers}
      onClick={redraw}
    />
  );
}

export class Map extends React.Component {
  deckRef = React.createRef<any>();

  redraw() {
    this.deckRef.current.deck.redraw();
  }

  render() {
    return <DeckGL ref={this.deckRef} layers={[]} />;
  }
}

// A wrapper of the app's own, whose ref still has a `deck` field
export class Panel extends React.Component {
  deckRef = React.createRef<any>();

  redraw() {
    this.deckRef.current.deck.redraw();
  }

  render() {
    return <Wrapper ref={this.deckRef} />;
  }
}
