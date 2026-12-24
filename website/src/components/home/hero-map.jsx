// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {loadTaxiData, taxiDataPath} from './taxi-data';
import styles from './hero-map.module.css';

const mobileViewport = '(max-width: 760px)';
/** Sizes of the captured stills in CSS pixels. */
const mobileCapture = {width: 420, height: 330};
const wideCapture = {width: 1040, height: 620};

/** Shows a still of the taxi trips, then the live deck.gl scene once it has drawn. */
export default function HeroMap() {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const baseUrl = useBaseUrl('/');
  const widePoster = useBaseUrl('/images/home/taxi-wide.webp');
  const mobilePoster = useBaseUrl('/images/home/taxi-mobile.webp');

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;

    function dispose() {
      sceneRef.current?.finalize();
      sceneRef.current = null;
    }

    /** Goes back to the still. */
    function reportFailure() {
      if (!signal.aborted) {
        controller.abort();
        setReady(false);
        // Deck may report an error during a draw.
        queueMicrotask(dispose);
      }
    }

    async function start() {
      const [{createTaxiScene}, data] = await Promise.all([
        import(/* webpackChunkName: "home-taxi-scene" */ './taxi-scene'),
        loadTaxiData(baseUrl, signal)
      ]);
      signal.throwIfAborted();
      const scene = await createTaxiScene({
        canvas: canvasRef.current,
        data,
        signal,
        getCaptureSize: () =>
          window.matchMedia(mobileViewport).matches ? mobileCapture : wideCapture,
        onReady: () => {
          if (!signal.aborted) {
            setReady(true);
          }
        },
        onPlaybackChange: setPlaying,
        onError: reportFailure
      });
      if (signal.aborted) {
        scene.finalize();
      } else {
        sceneRef.current = scene;
      }
    }

    start().catch(reportFailure);
    return () => {
      controller.abort();
      dispose();
    };
  }, [baseUrl]);

  return (
    <figure className={styles.figure} data-ready={ready ? '' : undefined}>
      <link
        rel="preload"
        as="fetch"
        href={`${baseUrl}${taxiDataPath}`}
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      <div className={styles.scene}>
        <canvas className={styles.canvas} ref={canvasRef} aria-hidden="true" />
        <picture className={styles.preview}>
          <source srcSet={mobilePoster} media={mobileViewport} {...mobileCapture} />
          <img
            alt="Taxi trips across New York City as glowing trails"
            src={widePoster}
            fetchPriority="high"
            {...wideCapture}
          />
        </picture>
      </div>
      <figcaption className={styles.caption}>
        <p>
          <Link to="/examples/trips-layer">New York City taxi trips</Link>. <code>TripsLayer</code>.{' '}
          <a href="https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page">NYC TLC</a>,{' '}
          <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>.
        </p>
        <button
          type="button"
          className={styles.playback}
          disabled={!ready}
          onClick={() => sceneRef.current?.setPlaying(!playing)}
        >
          {playing || !ready ? 'Pause' : 'Play'}
        </button>
      </figcaption>
    </figure>
  );
}
