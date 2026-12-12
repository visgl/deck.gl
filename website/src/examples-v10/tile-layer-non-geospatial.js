// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global requestAnimationFrame */
import React, {Component} from 'react';
import styled from 'styled-components';
import {GITHUB_TREE} from '../constants/defaults';
import {readableInteger} from '../utils/format-utils';
import App from 'v10-website-examples/image-tile/app';

import {makeExample} from '../components';

/** Provides image tile demo container for the example. */
const ImageTileDemoContainer = styled.div`
  position: absolute;
  width: 100%;
  height: 100%;
  background: #000;
`;

/** Connects the Arrow image tile example to the website controls. */
class ImageTileDemo extends Component {
  /** Title shown above the example controls. */
  static title = 'LROC WAC Mosaic of the Lunar Nearside';

  /** Source directory for this Arrow example. */
  static code = `${GITHUB_TREE}/test/apps/examples-v10/website/image-tile`;

  /** Interactive controls and their initial values. */
  static parameters = {
    autoHighlight: {displayName: 'Highlight tile on hover', type: 'checkbox', value: false}
  };

  /** Renders the description, legend, and data summary. */
  static renderInfo(meta) {
    return (
      <div>
        <p>
          Data source:
          <a href="http://lroc.sese.asu.edu/posts/293">NASA/GSFC/Arizona State University</a>
        </p>
        <div className="layout">
          <div className="stat col-1-2">
            No. of Tiles Loaded
            <b>{readableInteger(meta.tileCount || 0)}</b>
          </div>
        </div>
      </div>
    );
  }

  /** Manages on tiles load for the example. */
  _onTilesLoad = tiles => {
    // onViewportLoad is called during tileLayer.updateState
    // Updating React state here may trigger another round of layer updates and create a racing condition
    // TODO - Fix this in Tile2DLayer
    requestAnimationFrame(() => this.props.onStateChange({tileCount: tiles.length}));
  };

  /** Renders the Arrow demo with the current controls and data. */
  render() {
    /** Provides params, ...other props for the example. */
    const {params, ...otherProps} = this.props;

    return (
      <ImageTileDemoContainer>
        <App
          {...otherProps}
          autoHighlight={params.autoHighlight.value}
          onTilesLoad={this._onTilesLoad}
        />
      </ImageTileDemoContainer>
    );
  }
}

export default makeExample(ImageTileDemo);
