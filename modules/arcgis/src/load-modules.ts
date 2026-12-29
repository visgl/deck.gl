// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import createDeckProps from './deck-props';
import createDeckLayer from './deck-layer';
import createDeckLayerView2D from './deck-layer-view-2d';
import createDeckRenderer from './deck-renderer';
import {loadModules as esriLoaderLoadModules, ILoadScriptOptions} from 'esri-loader';

type LoadedModules = {
  DeckLayer: any;
  DeckRenderer: any;
  modules?: unknown[];
};

let arcGIS: LoadedModules;

/**
 * ArcGIS Maps SDK version to load when the options name no `version` or `url`.
 * esri-loader defaults to 4.25, and `RenderNode` needs 4.29 or later.
 */
export const DEFAULT_ARCGIS_VERSION = '4.34';

/** Adds the default ArcGIS version to options that name no `version` or `url`. */
function getLoadScriptOptions(loadScriptOptions?: ILoadScriptOptions): ILoadScriptOptions {
  if (loadScriptOptions?.version || loadScriptOptions?.url) {
    return loadScriptOptions;
  }
  return {...loadScriptOptions, version: DEFAULT_ARCGIS_VERSION};
}

export async function loadArcGISModules(
  modules: string[],
  options?: ILoadScriptOptions
): Promise<LoadedModules> {
  const loadScriptOptions = getLoadScriptOptions(options);
  const namespace = Array.isArray(modules) ? null : modules;
  await loadArcGISModule(namespace, loadScriptOptions);

  if (Array.isArray(modules)) {
    return esriLoaderLoadModules(modules, loadScriptOptions).then(array => {
      return {...arcGIS, modules: array};
    });
  }
  return arcGIS;
}

async function loadArcGISModule(
  esri,
  loadScriptOptions: ILoadScriptOptions
): Promise<LoadedModules> {
  if (arcGIS) {
    // Already loaded
    return arcGIS;
  }
  if (esri) {
    // Using user-provided dependencies
    // Right now this object has to be manually assembled - let @arcgis/webpack-plugin handle this?
    const Layer = esri.layers.Layer;
    const Accessor = esri.core.Accessor;
    const BaseLayerViewGL2D = esri.views['2d'].layers.BaseLayerViewGL2D;
    const RenderNode = esri.views['3d'].webgl.RenderNode;

    return initialize(Layer, Accessor, BaseLayerViewGL2D, RenderNode);
  }

  const [Layer, Accessor, BaseLayerViewGL2D, RenderNode] = await esriLoaderLoadModules(
    [
      'esri/layers/Layer',
      'esri/core/Accessor',
      'esri/views/2d/layers/BaseLayerViewGL2D',
      'esri/views/3d/webgl/RenderNode'
    ],
    loadScriptOptions
  );
  return initialize(Layer, Accessor, BaseLayerViewGL2D, RenderNode);
}

function initialize(Layer, Accessor, BaseLayerViewGL2D, RenderNode): LoadedModules {
  const DeckProps = createDeckProps(Accessor);
  const DeckLayerView2D = createDeckLayerView2D(BaseLayerViewGL2D);
  const DeckLayer = createDeckLayer(DeckProps, Layer, DeckLayerView2D);
  const DeckRenderer = createDeckRenderer(DeckProps, RenderNode);

  arcGIS = {DeckLayer, DeckRenderer};
  return arcGIS;
}
