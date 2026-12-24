// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {useColorMode} from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './introduction.module.css';

/** The layers in the picture, from top to bottom. */
const LAYERS = [
  {name: 'PathLayer', to: 'layers/path-layer', data: 'Trails'},
  {name: 'GeoJsonLayer', to: 'layers/geojson-layer', data: 'Glaciers'},
  {name: 'TerrainLayer', to: 'geo-layers/terrain-layer', data: 'Ground'},
  {name: 'ScatterplotLayer', to: 'layers/scatterplot-layer', data: 'Earthquakes'}
];

/** Folder of the still pictures. */
const IMAGE_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/images/docs/introduction';
/** Smallest distance between two names, in pixels. */
const NAME_SPACING = 52;
/** Length of the opening animation, in milliseconds. */
const OPENING_DURATION = 3200;

/** Shows the four layers of a Mount Rainier map. Readers can turn it and pull the layers apart. */
export default function LayerStack() {
  const {colorMode} = useColorMode();
  const dataUrl = useBaseUrl('/data/introduction');
  const figureRef = useRef(null);
  const sceneRef = useRef(null);
  const mapRef = useRef(null);
  const namesRef = useRef(null);
  const linesRef = useRef(null);
  const animationRef = useRef(0);
  const hasOpenedRef = useRef(false);
  const [spread, setSpread] = useState(1);
  const [isNear, setIsNear] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isReady, setIsReady] = useState(false);

  // The scene loads when the figure is close to the screen. Until then the page shows a picture.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsNear(isNear => isNear || entry.isIntersecting);
        setIsVisible(isVisible => isVisible || entry.intersectionRatio > 0.5);
      },
      {rootMargin: '200px', threshold: [0, 0.5, 0.75]}
    );
    observer.observe(figureRef.current);
    return () => observer.disconnect();
  }, []);

  /** Moves the layers and the slider: 0 is the finished map and 1 is fully apart. */
  function changeSpread(value) {
    setSpread(value);
    sceneRef.current?.setSpread(value);
  }

  /** Stops the opening animation where it is. */
  function stopOpening() {
    cancelAnimationFrame(animationRef.current);
  }

  // Once, the layers close into the finished map, and open again after a quarter turn.
  useEffect(() => {
    const isStill =
      hasOpenedRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isReady || !isVisible || isStill) {
      return undefined;
    }
    hasOpenedRef.current = true;
    const start = performance.now();
    /** Draws one frame of the opening, then asks for the next one. */
    const step = now => {
      const progress = Math.max(0, Math.min(1, (now - start) / OPENING_DURATION));
      const eased = (1 - Math.cos(progress * Math.PI)) / 2;
      changeSpread(Math.min(1, Math.abs(1 - 2 * eased) * 1.15));
      sceneRef.current?.setTurn(90 * eased);
      if (progress < 1) {
        animationRef.current = requestAnimationFrame(step);
      }
    };
    animationRef.current = requestAnimationFrame(step);
    return stopOpening;
  }, [isReady, isVisible]);

  /** Moves each name and its line beside its layer, without drawing the component again. */
  function moveNames(points) {
    const names = namesRef.current?.children;
    const lines = linesRef.current?.children;
    if (!names || !lines) {
      return;
    }
    let previousY = -Infinity;
    points.forEach(([x, y], index) => {
      const nameX = x + 28;
      const nameY = Math.max(y, previousY + NAME_SPACING);
      previousY = nameY;
      names[index].style.left = `${nameX}px`;
      names[index].style.top = `${nameY}px`;
      lines[index].setAttribute('points', `${x},${y} ${nameX - 6},${nameY}`);
    });
  }

  /** Puts the names back beside the layers of the still picture, where the style sheet has them. */
  function resetNames() {
    for (const name of namesRef.current?.children || []) {
      name.removeAttribute('style');
    }
  }

  useEffect(() => {
    if (!isNear) {
      return undefined;
    }
    let isCurrent = true;
    /** Loads the scene and draws it in the current theme. */
    async function start() {
      const [{createMountainScene}, response] = await Promise.all([
        import(/* webpackChunkName: "introduction-mountain" */ './mountain-scene'),
        fetch(`${dataUrl}/mount-rainier.json`)
      ]);
      const data = await response.json();
      if (isCurrent) {
        sceneRef.current = createMountainScene({
          container: mapRef.current,
          data,
          dataUrl,
          dark: colorMode === 'dark',
          onMove: moveNames,
          onTurn: stopOpening,
          onReady: () => setIsReady(true)
        });
      }
    }
    // Without the scene the page keeps the picture.
    start().catch(() => {});
    return () => {
      isCurrent = false;
      // Now, because one more frame would move the slider after its reset below.
      stopOpening();
      setIsReady(false);
      setSpread(1);
      sceneRef.current?.finalize();
      sceneRef.current = null;
      resetNames();
    };
  }, [isNear, dataUrl, colorMode]);

  return (
    <figure className={styles.stack} ref={figureRef} data-ready={isReady ? '' : undefined}>
      <div className={styles.scene}>
        {['light', 'dark'].map(theme => (
          <img
            key={theme}
            className={styles[theme]}
            src={`${IMAGE_URL}/layers-${theme}.webp`}
            alt="The layers of a Mount Rainier map, from top to bottom: trails, glaciers, the mountain with a satellite image, and earthquakes below the summit"
            // Skips the picture of the other theme, which is hidden.
            loading="lazy"
          />
        ))}
        <div className={styles.map} ref={mapRef} aria-hidden="true" />
        <svg className={styles.lines} ref={linesRef} aria-hidden="true">
          {LAYERS.map(({name}) => (
            <polyline key={name} />
          ))}
        </svg>
        <ol ref={namesRef}>
          {LAYERS.map(({name, to, data}) => (
            <li key={name}>
              <Link to={`/docs/api-reference/${to}`}>
                <code>{name}</code>
              </Link>
              <br />
              {data}
            </li>
          ))}
        </ol>
      </div>
      <label className={styles.spread}>
        Pull the layers apart
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={spread}
          disabled={!isReady}
          onChange={event => {
            stopOpening();
            changeSpread(Number(event.target.value));
          }}
        />
      </label>
      <figcaption>
        The four layers of the Mount Rainier map. Drag to turn it. USGS, Mapterhorn, VersaTiles.
      </figcaption>
    </figure>
  );
}
