// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global console, window */
/* eslint-disable no-console */
import {CSVLoader} from '@loaders.gl/tables/csv';
import {registerLoaders} from '@loaders.gl/core';

// Avoid calling it GL - would be removed by babel-plugin-inline-webgl-constants

import makeTooltip from './widget-tooltip';

import mapboxgl, {modifyMapboxElements} from './utils/mapbox-utils';
import {loadModule, loadScript} from './utils/script-utils';
import {installSharedModuleImportMap} from './shared-modules';
import {createGoogleMapsDeckOverlay} from './utils/google-maps-utils';
import {createMapLibreDeckOverlay} from './utils/maplibre-utils';

import {addSupportComponents} from '../lib/components/index';
import {JSONPostProcessEffect} from './post-process-effect';

/* eslint-disable import/namespace */
import * as deckExports from '../deck-bundle';
import {log, WebMercatorViewport} from '@deck.gl/core';
import {JSONConverter} from '@deck.gl/json';
import DeckGL from '@deck.gl/core/scripting/deckgl';

const classesFilter = (x: string) => x.charAt(0) === x.charAt(0).toUpperCase();
const functionsFilter = (x: string) =>
  x.charAt(0) === x.charAt(0).toLowerCase() && x.charAt(0) !== '_';

function extractElements(library: Record<string, unknown>, filter: (name: string) => boolean) {
  // Extracts exported elements as a dictionary from a library
  const dict = {};
  const elements = Object.keys(library).filter(filter);
  for (const el of elements) {
    dict[el] = library[el];
  }
  return dict;
}

// Handle JSONConverter and loaders configuration
const JSON_CONVERTER_CONFIGURATION = {
  classes: {
    ...extractElements(deckExports, classesFilter),
    // PostProcessEffect requires an effect definition as its first constructor argument
    PostProcessEffect: JSONPostProcessEffect,
    // Register lights exported with _ prefix under their canonical names
    SunLight: deckExports._SunLight,
    CameraLight: deckExports._CameraLight,
    // Register widgets exported with _ prefix under their canonical names
    StatsWidget: deckExports._StatsWidget,
    ScaleWidget: deckExports._ScaleWidget,
    GeocoderWidget: deckExports._GeocoderWidget,
    SplitterWidget: deckExports._SplitterWidget,
    TimelineWidget: deckExports._TimelineWidget,
    // Register the extension exported with _ prefix under its canonical name
    TerrainExtension: deckExports._TerrainExtension
  },
  // Will be resolved as `<enum-name>.<enum-value>`
  enumerations: {
    GL: globalThis.WebGL2RenderingContext ?? {}
  }
};

registerLoaders([
  {
    ...CSVLoader,
    options: {...CSVLoader.options, csv: {...CSVLoader.options.csv, shape: 'object-row-table'}}
  }
]);

const jsonConverter = new JSONConverter({
  configuration: JSON_CONVERTER_CONFIGURATION
});

function addModuleToConverter(module: Record<string, unknown>, converter: JSONConverter) {
  const newConfiguration = {
    classes: extractElements(module, classesFilter),
    functions: extractElements(module, functionsFilter)
  };
  converter.mergeConfiguration(newConfiguration);
}

/** A classic script or ES module registered by a notebook. */
type CustomLibrary = {
  /** Library name used to look up a classic script's exports on window. */
  libraryName: string;
  /** URL from which to load the library. */
  resourceUri: string;
  /** Load the library as an ES module when true. */
  module?: boolean;
};

/** Options passed by a Jupyter view or standalone pydeck HTML document. */
type CreateDeckOptions = {
  /** Element that hosts the visualization. */
  container: HTMLElement;
  /** Serialized deck configuration to convert into props. */
  jsonInput: Record<string, unknown>;
  /** Access token for a Mapbox basemap. */
  mapboxApiKey?: string;
  /** API key for a Google Maps basemap. */
  googleMapsKey?: string;
  /** Tooltip setting or template supplied by pydeck. */
  tooltip?: Parameters<typeof makeTooltip>[0];
  /** Receives named deck interaction events and their payloads. */
  handleEvent?: (name: string, payload: unknown) => void;
  /** Additional libraries that supply classes and functions to the JSON converter. */
  customLibraries?: CustomLibrary[];
  /** Additional JSON converter configuration to merge before parsing the input. */
  configuration?: Parameters<JSONConverter['mergeConfiguration']>[0];
  /** Display errors in the visualization container when true. */
  showError?: boolean;
};

/** Loads notebook libraries and registers their exports with the JSON converter. */
export function addCustomLibraries(customLibraries?: CustomLibrary[], onComplete?: () => void) {
  if (!customLibraries) {
    return;
  }

  // Every entry settles exactly once (loaded or failed), including entries that share a name
  let remaining = customLibraries.length;

  function onEachFinish() {
    remaining -= 1;
    if (remaining === 0) {
      // when all libraries loaded (or failed to load)
      if (typeof onComplete === 'function') onComplete();
    }
  }

  function onModuleLoaded(libraryName: string, module: Record<string, unknown>) {
    addModuleToConverter(module, jsonConverter);
    onEachFinish();
  }

  function onModuleFailed(libraryName: string, error: unknown) {
    // eslint-disable-next-line
    console.error(`Could not load custom library ${libraryName}`, error);
    // Settle the registration so initialization completes; the library's classes stay unregistered
    onEachFinish();
  }

  customLibraries.forEach(({libraryName, resourceUri, module}) => {
    if (module) {
      // Lets the module import the widget's deck.gl and luma.gl by bare specifier
      installSharedModuleImportMap();
      // Each registration receives the namespace of the module it asked for (loads are cached per
      // name and URL), so two registrations sharing a name but not a URL both get registered.
      loadModule(resourceUri, libraryName).then(
        namespace => onModuleLoaded(libraryName, namespace as Record<string, unknown>),
        error => onModuleFailed(libraryName, error)
      );
      return;
    }

    const existing = window[libraryName];
    if (existing) {
      // already loaded, by a script global or an earlier call
      onModuleLoaded(libraryName, existing);
      return;
    }

    // A classic script's load event fires right after it has executed, so window[libraryName] holds
    // what this script assigned (another script registered under the same name cannot have run in
    // between). Loads are cached per URL.
    loadScript(resourceUri).then(
      () => {
        const library = window[libraryName];
        if (library) {
          onModuleLoaded(libraryName, library);
        } else {
          onModuleFailed(
            libraryName,
            new Error(`${resourceUri} did not define window.${libraryName}`)
          );
        }
      },
      error => onModuleFailed(libraryName, error)
    );
  });
}

/** Deck props produced from the open-ended JSONConverter configuration. */
type ConvertedProps = Record<string, any>;

/** Receives converted props, including the optional binary data transform used by Jupyter. */
type TransformProps = (props: ConvertedProps) => ConvertedProps;

/** Latest update to retry for each deck while its custom libraries are loading. */
const pendingUpdates = new WeakMap<
  object,
  {inputJson: Record<string, unknown>; transformProps: TransformProps} | null
>();

const identity = <T>(props: T): T => props;

function hasUnconverted(props: ConvertedProps) {
  return (props.layers || []).includes(null) || (props.widgets || []).includes(null);
}

function dropUnconverted(props: ConvertedProps) {
  const result = {...props};
  if (props.layers) {
    result.layers = props.layers.filter(l => l);
  }
  if (props.widgets) {
    result.widgets = props.widgets.filter(w => w);
  }
  return result;
}

/**
 * Applies new JSON props to an existing deck.
 * While the deck's custom libraries are still loading, layers and widgets that cannot be
 * converted yet are left out and added once the libraries have loaded.
 * `transformProps` adjusts the converted props before they are applied, e.g. to attach binary data.
 */
function updateDeck(
  inputJson: string | Record<string, unknown>,
  deckgl: {setProps(props: ConvertedProps): void},
  transformProps: TransformProps = identity
) {
  // The widget's binary messages carry the JSON as a string
  const json = typeof inputJson === 'string' ? JSON.parse(inputJson) : inputJson;
  const librariesLoading = pendingUpdates.has(deckgl);
  const props = convertJson(json, librariesLoading);
  if (librariesLoading) {
    // A newer update replaces the one waiting to be retried
    pendingUpdates.set(deckgl, hasUnconverted(props) ? {inputJson: json, transformProps} : null);
  }
  deckgl.setProps(transformProps(dropUnconverted(props)));
}

/**
 * Converts the JSON props used for the first render.
 * Custom libraries load asynchronously, after this conversion. A layer that references an
 * unloaded class as a nested object (e.g. `extensions: [{'@@type': 'CustomExtension'}]`)
 * throws when constructed, which would otherwise prevent the deck from being created. In that
 * case, render the layers and widgets that can be converted, and add the others once the custom
 * libraries have loaded.
 */
export function convertInitialJson(
  jsonInput: Record<string, unknown>,
  customLibraries?: CustomLibrary[]
) {
  return convertJson(jsonInput, Boolean(customLibraries && customLibraries.length));
}

function convertJson(jsonInput: Record<string, unknown>, canDefer: boolean) {
  try {
    return jsonConverter.convert(jsonInput) as ConvertedProps;
  } catch (err) {
    if (!canDefer) {
      throw err;
    }
    const props = jsonConverter.convert({...jsonInput, layers: [], widgets: []}) as Record<
      string,
      unknown
    >;
    return {
      ...props,
      ...convertLayersAndWidgets(jsonInput, error =>
        log.warn(`Deferring until custom libraries load: ${error.message}`)()
      )
    };
  }
}

/**
 * Converts each layer and widget on its own, so that one that cannot be converted (e.g. because
 * its custom library failed to load) is left out without hiding the others.
 */
export function convertLayersAndWidgets(
  {layers = [], widgets = []}: {layers?: unknown[]; widgets?: unknown[]},
  onError: (error: Error) => void
) {
  const convertEach = (items, key) =>
    items.map(item => {
      try {
        return (jsonConverter.convert({[key]: [item]}) as Record<string, unknown[]>)[key][0];
      } catch (error) {
        onError(error as Error);
        return null;
      }
    });
  return {layers: convertEach(layers, 'layers'), widgets: convertEach(widgets, 'widgets')};
}

function createStandaloneFromProvider({
  props,
  mapboxApiKey,
  googleMapsKey,
  handleEvent,
  getTooltip,
  container,
  onError
}) {
  // Common deck.gl props for all basemaos
  const handlers = handleEvent
    ? {
        onClick: info => handleEvent('deck-click-event', info),
        onHover: info => handleEvent('deck-hover-event', info),
        onResize: size => handleEvent('deck-resize-event', size),
        onViewStateChange: ({viewState, interactionState, oldViewState}) => {
          const viewport = new WebMercatorViewport(viewState);
          viewState.nw = viewport.unproject([0, 0]);
          viewState.se = viewport.unproject([viewport.width, viewport.height]);
          handleEvent('deck-view-state-change-event', viewState);
        },
        onDragStart: info => handleEvent('deck-drag-start-event', info),
        onDrag: info => handleEvent('deck-drag-event', info),
        onDragEnd: info => handleEvent('deck-drag-end-event', info)
      }
    : {};

  const sharedProps = {
    ...handlers,
    onError,
    getTooltip,
    container
  };

  switch (props.mapProvider) {
    case 'mapbox':
      log.info('Using Mapbox base maps')();
      return new DeckGL({
        ...sharedProps,
        ...props,
        map: mapboxgl,
        mapboxApiAccessToken: mapboxApiKey,
        onLoad: modifyMapboxElements
      });
    case 'carto':
      log.info('Using Carto base maps')();
      return new DeckGL({
        map: mapboxgl,
        ...sharedProps,
        ...props
      });
    case 'google_maps':
      log.info('Using Google Maps base maps')();
      return createGoogleMapsDeckOverlay({
        ...sharedProps,
        ...props,
        googleMapsKey
      });
    case 'maplibre':
      log.info('Using MapLibre')();
      return createMapLibreDeckOverlay({
        ...sharedProps,
        ...props
      });
    default:
      log.info('No recognized map provider specified')();
      return new DeckGL({
        ...sharedProps,
        ...props,
        map: null,
        mapboxApiAccessToken: null
      });
  }
}

function createDeck({
  mapboxApiKey,
  googleMapsKey,
  container,
  jsonInput,
  tooltip,
  handleEvent,
  customLibraries,
  configuration,
  showError
}: CreateDeckOptions) {
  let deckgl: ReturnType<typeof createStandaloneFromProvider> | undefined;
  const onError = e => {
    if (showError) {
      const uiErrorText = window.document.createElement('pre');
      uiErrorText.textContent = `Error: ${e.message}\nSource: ${e.source}\nLine: ${e.lineno}:${e.colno}\n${e.error ? e.error.stack : ''}`;
      uiErrorText.className = 'error_text';

      container.appendChild(uiErrorText);
    }

    // This will fail in node tests
    // eslint-disable-next-line
    console.error(e);
  };

  try {
    if (configuration) {
      jsonConverter.mergeConfiguration(configuration);
    }

    const props = convertInitialJson(jsonInput, customLibraries);

    addSupportComponents(container, props);

    const getTooltip = makeTooltip(tooltip);

    deckgl = createStandaloneFromProvider({
      props: dropUnconverted(props),
      mapboxApiKey,
      googleMapsKey,
      handleEvent,
      getTooltip,
      container,
      onError
    });

    // Recorded before the libraries are requested: onComplete runs synchronously when a library
    // global already exists
    if (deckgl && customLibraries && customLibraries.length) {
      pendingUpdates.set(
        deckgl,
        hasUnconverted(props) ? {inputJson: jsonInput, transformProps: identity} : null
      );
    }

    const onComplete = () => {
      if (!deckgl) return;
      const pending = pendingUpdates.get(deckgl);
      pendingUpdates.delete(deckgl);
      if (pending) {
        // Layers and widgets that still cannot be converted are reported and left out
        const newProps = dropUnconverted(convertLayersAndWidgets(pending.inputJson, onError));
        deckgl.setProps(pending.transformProps(newProps));
      }
    };

    addCustomLibraries(customLibraries, onComplete);
  } catch (err) {
    onError(err);
  }
  return deckgl;
}

export {createDeck, updateDeck, jsonConverter};
