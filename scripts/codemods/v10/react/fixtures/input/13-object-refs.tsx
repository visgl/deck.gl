import React from 'react';
import DeckGL from '@deck.gl/react';

export class App extends React.Component<{deckRef: React.RefObject<any>}> {
  deckRef = React.createRef<any>();

  pick(x: number, y: number) {
    this.deckRef.current.deck.redraw();
    this.props.deckRef.current?.deck.redraw();
    return this.deckRef.current?.deck.pickObject({x, y});
  }

  render() {
    return (
      <>
        <DeckGL ref={this.deckRef} layers={[]} />
        <DeckGL ref={this.props.deckRef} layers={[]} />
      </>
    );
  }
}
