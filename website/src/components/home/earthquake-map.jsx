// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import {useColorMode} from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './earthquake-map.module.css';

/**
 * Draws a live globe over the still picture in `children`. The scene loads when it is near the screen.
 * `onReadyChange` tells whether the globe or the picture shows.
 */
export default function EarthquakeMap({query, isReady, onReadyChange, onCount, children}) {
  const {colorMode} = useColorMode();
  const dataUrl = useBaseUrl('/data/home');
  const mapRef = useRef(null);
  const sceneRef = useRef(null);
  const queryRef = useRef(query);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setIsNear(true),
      {rootMargin: '400px'}
    );
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    queryRef.current = query;
    sceneRef.current?.setQuery(query);
  }, [query]);

  useEffect(() => {
    if (!isNear) {
      return undefined;
    }
    let isCurrent = true;
    /** Loads the scene and draws the current query. */
    async function start() {
      const {createEarthquakeScene} = await import(
        /* webpackChunkName: "home-earthquake-scene" */ './earthquake-scene'
      );
      const scene = await createEarthquakeScene({
        container: mapRef.current,
        dataUrl,
        dark: colorMode === 'dark',
        query: queryRef.current,
        onReady: () => onReadyChange(true),
        onCount
      });
      if (isCurrent) {
        sceneRef.current = scene;
        scene.setQuery(queryRef.current);
      } else {
        scene.finalize();
      }
    }
    // Without the scene the page keeps the picture.
    start().catch(() => {});
    return () => {
      isCurrent = false;
      onReadyChange(false);
      sceneRef.current?.finalize();
      sceneRef.current = null;
    };
  }, [isNear, dataUrl, colorMode, onReadyChange, onCount]);

  return (
    <div className={styles.scene} data-ready={isReady ? '' : undefined}>
      <div className={styles.picture}>{children}</div>
      <div className={styles.map} ref={mapRef} aria-hidden="true" />
    </div>
  );
}
