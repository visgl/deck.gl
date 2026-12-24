// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import Link from '@docusaurus/Link';
import {PageMetadata} from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Layout from '@theme/Layout';
import HeroMap from '../components/home/hero-map';
import styles from './index.module.css';

const description =
  'Build interactive maps, globes, and 3D visualizations with deck.gl, an open-source GPU framework for large datasets.';

/** Introduces deck.gl over the interactive taxi map. */
function Hero() {
  const previewUrl = useBaseUrl('/examples-v10');
  const quickstartUrl = useBaseUrl('/docs/get-started/getting-started');
  const examplesUrl = useBaseUrl('/examples');

  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.heroCopy}>
        <a className={styles.previewLink} href={previewUrl}>
          deck.gl v10 preview <span aria-hidden="true">→</span>
        </a>
        <h1 id="home-title">
          Make big data <span>explorable.</span>
        </h1>
        <p>{description}</p>
        <div className={styles.actions}>
          <a className={styles.primaryButton} href={quickstartUrl}>
            Get started <span aria-hidden="true">→</span>
          </a>
          <a className={styles.secondaryButton} href={examplesUrl}>
            Explore examples
          </a>
        </div>
      </div>
      <HeroMap />
    </section>
  );
}

/** Summarizes the framework's core capabilities using the site's standard columns. */
function Features() {
  return (
    <section className={`container ${styles.features}`} aria-labelledby="features-title">
      <h2 id="features-title">Built for exploratory analysis</h2>
      <div className="row">
        <div className="col col--6">
          <h3>Composable layers</h3>
          <p>
            Build visualizations from a{' '}
            <Link to="/docs/api-reference/layers">catalog of layers</Link>, or package and share
            your own layers.
          </p>
        </div>
        <div className="col col--6">
          <h3>High-precision GPU rendering</h3>
          <p>
            Emulated 64-bit floating-point calculations keep large geospatial datasets accurate,
            even at street-level zoom.
          </p>
        </div>
        <div className="col col--6">
          <h3>JavaScript and React</h3>
          <p>
            Use deck.gl from vanilla JavaScript or{' '}
            <Link to="/docs/get-started/using-with-react">React</Link>, with rendering on WebGL2 or
            WebGPU.
          </p>
        </div>
        <div className="col col--6">
          <h3>Basemap integration</h3>
          <p>
            Run deck.gl on its own or{' '}
            <Link to="/docs/get-started/using-with-map">pair it with a basemap</Link> from Google
            Maps, Mapbox, ArcGIS, or MapLibre.
          </p>
        </div>
      </div>
    </section>
  );
}

/** Renders the landing map and framework overview. */
export default function IndexPage() {
  return (
    <Layout title="GPU-powered maps and data visualization" description={description}>
      <PageMetadata image="/images/header-bg.jpg" />
      <main>
        <Hero />
        <Features />
      </main>
    </Layout>
  );
}
