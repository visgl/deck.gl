// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {OrthographicView} from '@deck.gl/react/core';
import {BitmapLayer} from '@deck.gl/react/layers';

/** The video to play. */
const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/ascii/Felix_BoldKingCole.mp4';

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  target: [0, 0, 0],
  zoom: 0
};

/** Style of the hidden `<video>` element that the layer reads frames from. */
const VIDEO_STYLE = {
  visibility: 'hidden',
  width: '400px',
  height: '300px'
};

/** Plays a video in a `BitmapLayer`. Click the canvas to play or pause. */
export function App() {
  /** The `<video>` element, once it has mounted. */
  const [video, setVideo] = useState(null);

  /** Plays the video when it is paused or ended, and pauses it otherwise. */
  const togglePlay = useCallback(() => {
    if (!video) {
      return;
    }
    if (video.paused || video.ended) {
      video.play();
    } else {
      video.pause();
    }
  }, [video]);

  return (
    <div>
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
        onClick={togglePlay}
        _animate={true}
      >
        <OrthographicView />
        <BitmapLayer
          id="video"
          coordinateSystem="cartesian"
          image={video}
          bounds={[-300, -400, 400, 300]}
        />
      </DeckGL>
      <video
        ref={setVideo}
        style={VIDEO_STYLE}
        id="video"
        loop={true}
        controls
        crossOrigin="anonymous"
      >
        <source src={DATA_URL} />
      </video>
    </div>
  );
}

/* global document */
const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<App />);
