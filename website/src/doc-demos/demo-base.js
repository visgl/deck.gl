// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {DeckGL} from '@deck.gl/react';
import {DeckGL as MapDeckGL} from '@deck.gl/react/maplibre';
import {Map} from 'react-map-gl/maplibre';
import styled from 'styled-components';
import {useColorMode} from '@docusaurus/theme-common';
import {cloneMapStyle, MAPBOX_STYLES} from '../constants/defaults';
import OpenFreeMapAttribution from '../components/openfreemap-attribution';
import {gotoLayerSource} from './codepen-automation';

const INITIAL_VIEW_STATE = {
  longitude: -122.4,
  latitude: 37.74,
  zoom: 11,
  maxZoom: 20,
  pitch: 30,
  bearing: 0
};

const TOOLTIP_STYLE = {
  padding: '4px',
  background: 'rgba(0, 0, 0, 0.8)',
  color: '#fff',
  maxWidth: '300px',
  fontSize: '10px',
  zIndex: 9
};

const DemoPlaceholder = styled.div`
  height: 50vh;
  min-height: 200px;
  position: relative;
  margin-bottom: 24px;

  @media screen and (max-width: 768px) {
    height: 60vh;
  }
`;

const DemoContainer = styled.div`
  height: 50vh;
  min-height: 200px;
  position: absolute;
  width: 100%;
  left: 0;
  top: 0;
  overflow: hidden;
  /* Keeps the overlay canvas and map controls, which set z-index, under the source link */
  isolation: isolate;

  @media screen and (max-width: 768px) {
    height: 60vh;
  }
`;

const DemoSourceLink = styled.div`
  position: absolute;
  top: 0;
  right: 0;
  padding: 8px;
  background: var(--ifm-background-surface-color);
  margin: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  font-weight: bold;
  font-size: 12px;

  &:hover {
    color: var(--ifm-color-primary);
  }

  svg {
    width: 20px;
    vertical-align: middle;
    margin-right: 4px;
  }
`;

/* eslint-disable no-eval */
function evalObject(source, globals, output) {
  return eval(`(function evalObject(globals){
    Object.assign(globalThis, globals);
    ${
      output
        ? `${source}
      return {${output.join(',')}};`
        : `return ${source};`
    }
  })`)(globals);
}

/** Creates an inline layer demo; sourceLink replaces Codepen for repository-only examples. */
export function makeLayerDemo(config) {
  const {
    Layer,
    getTooltip,
    props,
    mapStyle = true,
    attribution = false,
    initialViewState = INITIAL_VIEW_STATE,
    imports,
    sourceLink
  } = config;
  config.initialViewState = initialViewState;

  const _getTooltip = getTooltip && eval(getTooltip);
  const styledGetTooltip = pickingInfo => {
    const text = _getTooltip && _getTooltip(pickingInfo);
    return (
      text && {
        text,
        style: TOOLTIP_STYLE
      }
    );
  };

  const layerProps = evalObject(props, imports);

  // The map owns the camera. A reused map keeps its last camera, so pitch and bearing are set.
  const {maxZoom, minZoom, ...mapViewState} = {pitch: 0, bearing: 0, ...initialViewState};

  function Demo() {
    const {colorMode} = useColorMode();
    const [map, setMap] = React.useState(null);

    const layer = new Layer(layerProps);

    const mapStyleSheet = React.useMemo(
      () => cloneMapStyle(colorMode === 'dark' ? MAPBOX_STYLES.DARK : MAPBOX_STYLES.LIGHT),
      [colorMode]
    );

    return (
      <DemoPlaceholder>
        <DemoContainer>
          {mapStyle ? (
            <Map
              ref={setMap}
              reuseMaps
              mapStyle={mapStyleSheet}
              initialViewState={mapViewState}
              maxZoom={maxZoom}
              minZoom={minZoom}
            >
              <MapDeckGL map={map} pickingRadius={5} getTooltip={styledGetTooltip}>
                <deckLayer layer={layer} />
              </MapDeckGL>
            </Map>
          ) : (
            <DeckGL
              pickingRadius={5}
              initialViewState={initialViewState}
              getTooltip={styledGetTooltip}
              controller={true}
            >
              <deckLayer layer={layer} />
            </DeckGL>
          )}
          {attribution && <OpenFreeMapAttribution />}
        </DemoContainer>
        <DemoSourceLink
          as={sourceLink ? 'a' : 'div'}
          href={sourceLink}
          target={sourceLink ? '_blank' : undefined}
          rel={sourceLink ? 'noreferrer' : undefined}
          onClick={sourceLink ? undefined : () => gotoLayerSource(config, layer)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path d="M0 0h24v24H0V0z" fill="none" />
            <path
              fill="currentcolor"
              d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"
            />
          </svg>
          {sourceLink ? 'View source' : 'Edit on Codepen'}
        </DemoSourceLink>
      </DemoPlaceholder>
    );
  }
  return React.memo(Demo);
}
