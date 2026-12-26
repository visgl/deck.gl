// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import Link from '@docusaurus/Link';
import {HtmlClassNameProvider, PageMetadata} from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {usePluginData} from '@docusaurus/useGlobalData';
import CodeBlock from '@theme/CodeBlock';
import Layout from '@theme/Layout';
import EarthquakeMap from '../components/home/earthquake-map';
import HeroMap from '../components/home/hero-map';
import InstallCommand from '../components/home/install-command';
import styles from './index.module.css';

/** Describes deck.gl in the opening and to search engines. */
const DESCRIPTION =
  'Draw a million points at 60 frames per second, on maps, globes and 3D scenes. Open source, for JavaScript and React.';

/** Introduces deck.gl beside the taxi trips. */
function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.words}>
        <h1 id="home-title">Explore big data with the power of the GPU.</h1>
        <p>{DESCRIPTION}</p>
        <div className={styles.actions}>
          <Link className={styles.button} to="/docs/get-started/getting-started">
            Get started
          </Link>
          <Link to="/docs/whats-new">What’s new in v10</Link>
        </div>
      </div>
      <HeroMap />
    </section>
  );
}

// Lines of code stay within 35 characters so that they fit a phone.

/** Returns the code for earthquakes of a magnitude and up. */
const getSqlCode = magnitude => `new ScatterplotLayer({
  data: earthquakes,
  query: \`SELECT *
    WHERE magnitude >= ${magnitude}\`,
  getPosition: {sql: \`FLOAT64x2(
    longitude, latitude)\`},
  radiusUnits: 'pixels',
  getRadius: {sql: \`SCALE_LINEAR(
    magnitude, DOMAIN(5, 9),
    RANGE(1, 40))\`},
  getFillColor: {sql:
    \`SCALE_COLOR(depth,
      DOMAIN(0, 150),
      PALETTE('ylorrd'))\`}
});`;

/** The code beside the San Francisco picture. */
const REACT_CODE = `<DeckGL viewState={viewState}>
  <MapView id="map" />
  <ScatterplotLayer id="trees"
    data={trees}
    getPosition={d => d.position}
    getRadius={d => d.diameter}
  />
  <ArcLayer id="bart"
    data={bartSegments}
    getSourcePosition={d => d.from}
    getTargetPosition={d => d.to}
  />
  <Html position={mission}>
    <Label name="Mission" />
  </Html>
</DeckGL>`;

/** The code beside the lower Manhattan picture. */
const LIGHTING_CODE = `new Deck({
  effects: [new LightingEffect({
    sun: new _SunLight({
      timestamp: Date.UTC(
        2024, 9, 16, 20),
      castShadows: true
    })
  })],
  layers: [new PolygonLayer({
    data: buildings,
    extruded: true,
    getFillColor: getAgeColor
  })]
});`;

/** Shows the picture for the current theme. */
function FeaturePicture({image, alt}) {
  const imageUrl = useBaseUrl('/images/home');

  return ['light', 'dark'].map(theme => (
    <img
      key={theme}
      className={styles[theme]}
      src={`${imageUrl}/${image}-${theme}.webp`}
      alt={alt}
      width="1200"
      height="750"
      // Skips the picture of the other theme, which is hidden.
      loading="lazy"
    />
  ));
}

/** Shows a capability as a sentence, its code, and a picture of what such code draws. */
function Feature({title, module, to, language, code, picture, children}) {
  return (
    <section className={`${styles.section} ${styles.feature}`}>
      <div>
        <h2>
          <Link to={to}>{title}</Link>
        </h2>
        <code>{module}</code>
        <CodeBlock language={language}>{code}</CodeBlock>
      </div>
      <figure>
        {picture}
        <figcaption>{children}</figcaption>
      </figure>
    </section>
  );
}

/** The earthquakes in the still picture. */
const STILL_MAGNITUDE = 6.4;
const STILL_COUNT = 2338;

/** Lets readers change the number in a SQL query, and runs the query on a live map. */
function SqlFeature() {
  const [magnitude, setMagnitude] = useState(STILL_MAGNITUDE);
  const [count, setCount] = useState(STILL_COUNT);
  const [isReady, setIsReady] = useState(false);
  // The words describe what shows: the still, or the live globe with the reader's magnitude.
  const shownMagnitude = isReady ? magnitude : STILL_MAGNITUDE;
  const shownCount = isReady ? count : STILL_COUNT;
  const magnitudeText = shownMagnitude.toFixed(1);

  return (
    <Feature
      title="Write your accessors in SQL."
      module="@deck.gl/core"
      to="/docs/api-reference/core/layer#sql-accessor-inputs"
      language="js"
      code={getSqlCode(magnitudeText)}
      picture={
        <EarthquakeMap
          query={`SELECT * WHERE magnitude >= ${magnitude.toFixed(1)}`}
          isReady={isReady}
          onReadyChange={setIsReady}
          onCount={setCount}
        >
          <FeaturePicture
            image="sql"
            alt="A globe with earthquakes along the western edge of the Pacific, larger for stronger ones and redder for deeper ones"
          />
        </EarthquakeMap>
      }
    >
      <label className={styles.slider}>
        <code>WHERE magnitude &gt;= {magnitudeText}</code>
        <input
          type="range"
          min="5.5"
          max="8.5"
          step="0.1"
          value={shownMagnitude}
          // The still picture shows one magnitude only.
          disabled={!isReady}
          // Stops Firefox from keeping the slider disabled after a reload.
          autoComplete="off"
          onChange={event => setMagnitude(Number(event.target.value))}
        />
      </label>
      {shownCount.toLocaleString('en-US')} earthquakes from 1979 to 2019. Red ones are the deepest.{' '}
      <code>ScatterplotLayer</code>, <code>GlobeView</code>. USGS, Natural Earth.
    </Feature>
  );
}

/** Examples from other vis.gl projects that draw with deck.gl. */
const EXAMPLES = [
  {
    title: '3D basemap',
    text: 'Lower Manhattan at night in tangram.gl',
    url: 'https://vis.gl/tangram.gl/examples/deck-globe',
    image: 'manhattan'
  },
  {
    title: 'HDR night lighting',
    text: 'Point lights on a riverfront, with bloom',
    url: 'https://visgl.github.io/deck.gl-community/examples/layers/hdr-night-lighting',
    image: 'night-lighting'
  },
  {
    title: 'Celestial atlas',
    text: 'The Milky Way from Gaia DR3 stars',
    url: 'https://loaders.gl/examples/celestial',
    image: 'celestial'
  },
  {
    title: 'Bathymetry',
    text: 'The ocean floor, exaggerated 100 times',
    url: 'https://visgl.github.io/math.gl/examples/bathymetry',
    image: 'bathymetry'
  }
];

/** Links to examples across the vis.gl projects. */
function Examples() {
  const imageUrl = useBaseUrl('/images/home/examples');

  return (
    <section className={styles.section} aria-labelledby="examples-title">
      <h2 id="examples-title">See it in other vis.gl projects.</h2>
      <ul className={styles.examples}>
        {EXAMPLES.map(({title, text, url, image}) => (
          <li key={url}>
            <a href={url}>
              <img
                src={`${imageUrl}/${image}.webp`}
                alt=""
                width="800"
                height="533"
                loading="lazy"
              />
              <h3>{title}</h3>
              <p className={styles.fine}>{text}</p>
            </a>
          </li>
        ))}
      </ul>
      <Link to="/examples">Browse the deck.gl examples</Link>
    </section>
  );
}

/** The vis.gl libraries, with deck.gl first in the largest tile. */
const LIBRARIES = [
  {
    name: 'deck.gl',
    text: 'Layers for maps, globes and 3D scenes',
    url: '/docs',
    image: 'migration',
    alt: 'Arcs of people moving between US counties, drawn on a globe'
  },
  {name: 'luma.gl', text: 'WebGPU and WebGL2 toolkit', url: 'https://luma.gl'},
  {name: 'loaders.gl', text: 'Loaders for 3D, map and table formats', url: 'https://loaders.gl'},
  {name: 'math.gl', text: 'Projections and geometry', url: 'https://vis.gl/math.gl/'},
  {
    name: 'react-map-gl',
    text: 'Mapbox and MapLibre in React',
    url: 'https://vis.gl/react-map-gl/'
  },
  {
    name: 'deck.gl-community',
    text: 'Editing, graphs and more layers',
    url: 'https://vis.gl/deck.gl-community/'
  },
  {
    name: 'react-google-maps',
    text: 'Google Maps in React',
    url: 'https://visgl.github.io/react-google-maps/'
  }
];

/** Lists the vis.gl libraries. A version is left out if npm could not be read during the build. */
function Libraries() {
  const versions = usePluginData('library-versions');
  const imageUrl = useBaseUrl('/images/home');

  return (
    <section className={styles.section} aria-labelledby="libraries-title">
      <h2 id="libraries-title">Use it with the other vis.gl libraries.</h2>
      <ul className={styles.libraries}>
        {LIBRARIES.map(({name, text, url, image, alt}) => (
          <li key={name}>
            <Link to={url}>
              <h3>{name}</h3>
              <p>{text}</p>
              {image && (
                <img
                  src={`${imageUrl}/${image}.webp`}
                  alt={alt}
                  width="1200"
                  height="550"
                  loading="lazy"
                />
              )}
              {versions[name] && <p className={styles.fine}>{versions[name]}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Repeats the main action for readers who reach the end of the page. */
function Start() {
  return (
    <section className={`night ${styles.start}`} aria-labelledby="start-title">
      <h2 id="start-title">Put your data on the map.</h2>
      <div className={styles.actions}>
        <Link className={styles.button} to="/docs/get-started/getting-started">
          Get started
        </Link>
        <InstallCommand />
      </div>
    </section>
  );
}

/** Renders the home page. */
export default function IndexPage() {
  return (
    <HtmlClassNameProvider className="home-page">
      <Layout title="GPU-powered maps and data visualization" description={DESCRIPTION}>
        <PageMetadata image="/images/header-bg.jpg" />
        <main className={styles.page}>
          <Hero />
          <SqlFeature />
          <Feature
            title="Write your map in React."
            module="@deck.gl/react"
            to="/docs/api-reference/react/overview"
            language="jsx"
            code={REACT_CODE}
            picture={
              <FeaturePicture
                image="react"
                alt="San Francisco drawn from its street trees, with a BART line crossing it and labels on the Mission and Embarcadero"
              />
            }
          >
            San Francisco’s street trees, sized by trunk, and a BART line.{' '}
            <code>ScatterplotLayer</code>, <code>ArcLayer</code>, <code>Html</code>. DataSF, BART.
          </Feature>
          <Feature
            title="Data can look good too."
            module="@deck.gl/core"
            to="/docs/developer-guide/shadows"
            language="js"
            code={LIGHTING_CODE}
            picture={
              <FeaturePicture
                image="lighting"
                alt="Lower Manhattan with long afternoon shadows, its old buildings in orange and its new ones in blue"
              />
            }
          >
            Lower Manhattan, lit from where the sun is at 4 pm in October. Old buildings are orange
            and new ones are blue. <code>PolygonLayer</code>, <code>LightingEffect</code>. NYC Open
            Data, © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap.
          </Feature>
          <p className={styles.more}>
            <Link to="/docs/whats-new">See everything new in v10</Link>
          </p>
          <Examples />
          <Libraries />
          <Start />
        </main>
      </Layout>
    </HtmlClassNameProvider>
  );
}
