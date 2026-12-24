// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {useColorMode} from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {loadTaxiData, taxiDataPath} from './taxi-data';
import styles from './hero-map.module.css';

const mobileViewport = '(max-width: 900px)';
/** Sizes of the captured stills in CSS pixels. */
const mobileCapture = {width: 420, height: 380};
const wideCapture = {width: 1440, height: 600};

/** Shows a still of lower Manhattan, then the live map once it has drawn. Follows the site's theme. */
export default function HeroMap() {
  const mapRef = useRef(null);
  const {colorMode} = useColorMode();
  const sceneRef = useRef(null);
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const baseUrl = useBaseUrl('/');
  const posterUrl = useBaseUrl('/images/home');

  // Loaded apart from the scene, which starts again when the theme changes.
  useEffect(() => {
    const controller = new AbortController();
    // Without the data the page keeps the still.
    loadTaxiData(baseUrl, controller.signal).then(setData, () => {});
    return () => controller.abort();
  }, [baseUrl]);

  useEffect(() => {
    if (!data) {
      return undefined;
    }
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
      const {createTaxiScene} = await import(
        /* webpackChunkName: "home-taxi-scene" */ './taxi-scene'
      );
      signal.throwIfAborted();
      sceneRef.current = createTaxiScene({
        container: mapRef.current,
        data,
        dark: colorMode === 'dark',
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
    }

    start().catch(reportFailure);
    return () => {
      controller.abort();
      setReady(false);
      dispose();
    };
  }, [data, colorMode]);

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
        <div className={styles.map} ref={mapRef} aria-hidden="true" />
        {['light', 'dark'].map(theme => (
          <picture key={theme} className={`${styles.preview} ${styles[theme]}`}>
            <source
              srcSet={`${posterUrl}/city-${theme}-mobile.webp`}
              media={mobileViewport}
              {...mobileCapture}
            />
            <img
              alt="Taxis driving among the towers of lower Manhattan"
              src={`${posterUrl}/city-${theme}-wide.webp`}
              // Skips the still of the other theme, which is hidden.
              loading="lazy"
              {...wideCapture}
            />
          </picture>
        ))}
      </div>
      <figcaption className={styles.caption}>
        <p>
          <Link to="/examples/trips-layer">New York City taxi trips</Link>. <code>TripsLayer</code>.{' '}
          <a href="https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page">NYC TLC</a>,{' '}
          <a href="https://openfreemap.org">OpenFreeMap</a>,{' '}
          <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>,{' '}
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
