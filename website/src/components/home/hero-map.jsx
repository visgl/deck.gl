// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {loadTaxiData, taxiDataPath} from './taxi-data';
import styles from './hero-map.module.css';

const mobileViewport = '(max-width: 760px)';
const motion = '(prefers-reduced-motion: no-preference)';
const mobileMotion = `${mobileViewport} and ${motion}`;
const wideMotion = `(width > 760px) and ${motion}`;
const mobileCapture = {width: 420, height: 656};
const wideCapture = {width: 1440, height: 648};

/** Opens with responsive artwork and reveals the live map on its first draw. */
export default function HeroMap() {
  const canvasRef = useRef(null);
  const playbackRef = useRef(null);
  const sceneRef = useRef(null);
  const [status, setStatus] = useState('preview');
  const [pausedAtHandoff, setPausedAtHandoff] = useState(false);
  const [connections, setConnections] = useState(false);
  const [loadingView, setLoadingView] = useState(false);
  const [viewError, setViewError] = useState(false);
  const ready = status === 'ready';
  const showingConnections = ready && connections;
  const baseUrl = useBaseUrl('/');
  const demoUrl = useBaseUrl('/examples/trips-layer');
  const widePoster = useBaseUrl('/images/home/taxi-wide.webp');
  const mobilePoster = useBaseUrl('/images/home/taxi-mobile.webp');
  const wideIntro = useBaseUrl('/images/home/taxi-intro-wide.avif');
  const mobileIntro = useBaseUrl('/images/home/taxi-intro-mobile.avif');

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    const canvas = canvasRef.current;
    const playback = playbackRef.current;

    function dispose() {
      sceneRef.current?.finalize();
      sceneRef.current = null;
    }

    function reportFailure() {
      if (!signal.aborted) {
        controller.abort();
        setStatus('unavailable');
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
        canvas,
        data,
        signal,
        getCaptureSize: () =>
          window.matchMedia(mobileViewport).matches ? mobileCapture : wideCapture,
        isPaused: () => !playback.checked,
        onReady: () => {
          if (!signal.aborted) {
            setPausedAtHandoff(!playback.checked);
            setStatus('ready');
          }
        },
        onPlaybackChange: value => {
          playback.checked = value;
        },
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

  /** Keeps the current view available while the connection layer loads. */
  async function toggleConnections() {
    const scene = sceneRef.current;
    if (!scene || loadingView) {
      return;
    }
    setLoadingView(true);
    setViewError(false);
    try {
      await scene.showConnections(!connections);
      if (scene === sceneRef.current) {
        setConnections(!connections);
      }
    } catch {
      if (scene === sceneRef.current) {
        setViewError(true);
      }
    } finally {
      setLoadingView(false);
    }
  }

  const instruction = loadingView
    ? 'Loading connections…'
    : viewError
      ? 'Connections could not load. Try again.'
      : showingConnections
        ? 'Sampled pickup and drop-off links.'
        : null;

  return (
    <figure
      className={styles.scene}
      data-state={status}
      data-connections={showingConnections ? '' : undefined}
      data-preview-paused={ready && pausedAtHandoff ? '' : undefined}
      aria-labelledby="hero-map-title"
      style={{
        '--taxi-still-wide': `url("${widePoster}")`,
        '--taxi-still-mobile': `url("${mobilePoster}")`
      }}
    >
      <link
        rel="preload"
        as="image"
        href={wideIntro}
        media={wideMotion}
        type="image/avif"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href={mobileIntro}
        media={mobileMotion}
        type="image/avif"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="fetch"
        href={`${baseUrl}${taxiDataPath}`}
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      {/* The native toggle can pause the opening before React hydrates. */}
      <input
        ref={playbackRef}
        id="hero-map-playback"
        className={styles.playbackToggle}
        type="checkbox"
        defaultChecked
        onChange={event => sceneRef.current?.setPlaying(event.currentTarget.checked)}
      />
      <picture className={styles.preview}>
        <source srcSet={mobileIntro} media={mobileMotion} type="image/avif" />
        <source srcSet={wideIntro} media={wideMotion} type="image/avif" />
        <source srcSet={mobilePoster} media={mobileViewport} {...mobileCapture} />
        <img alt="" src={widePoster} fetchPriority="high" {...wideCapture} />
      </picture>
      <canvas
        className={styles.canvas}
        ref={canvasRef}
        tabIndex={ready ? 0 : -1}
        aria-label="New York City taxi map"
        aria-describedby="hero-map-instructions"
      />
      <figcaption className={styles.caption}>
        <div>
          <strong id="hero-map-title">New York City taxi trips</strong>
          <div id="hero-map-instructions" className={styles.instructions} aria-live="polite">
            {ready &&
              (instruction || (
                <>
                  <span className={styles.pointerHint}>
                    Move to highlight trails. Drag or use arrow keys to pan.
                  </span>
                  <span className={styles.touchHint}>Swipe sideways to pan. Pinch to zoom.</span>
                </>
              ))}
          </div>
          <div className={styles.attribution}>
            <a href="https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page">NYC TLC</a>
            {' · '}
            <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
            {' via '}
            <a href="https://mapzen.com/">Mapzen</a>
          </div>
        </div>
        <div className={styles.controls}>
          <label className={styles.playbackLabel} htmlFor="hero-map-playback">
            Animate trips
          </label>
          {ready && (
            <>
              <button
                type="button"
                aria-pressed={showingConnections}
                aria-disabled={loadingView}
                onClick={toggleConnections}
              >
                Connections
              </button>
              <button type="button" onClick={() => sceneRef.current?.reset()}>
                Reset view
              </button>
            </>
          )}
          <a href={demoUrl}>
            Full map <span aria-hidden="true">↗</span>
          </a>
        </div>
      </figcaption>
    </figure>
  );
}
