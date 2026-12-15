// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// deck.gl, MIT license
// Attributions:
// Copyright 2022 Foursquare Labs, Inc.

/* eslint-disable camelcase */ // Some WMS parameters are not in camel case
/* global setTimeout, clearTimeout */

import {
  Layer,
  CompositeLayer,
  CompositeLayerProps,
  UpdateParameters,
  DefaultProps,
  Viewport,
  _CustomProjectionViewport as CustomProjectionViewport,
  log,
  _deepEqual as deepEqual
} from '@deck.gl/core';
import {BitmapLayer} from '@deck.gl/layers';
import type {
  GetImageParameters,
  ImageSourceMetadata,
  ImageType
} from '@loaders.gl/core/loader-utils';
import {createDataSourceSync} from '@loaders.gl/core';
import {ImageSource, WMSImageSource, WMSSource} from '@loaders.gl/ogc/wms/bundled';
import {getProjectedViewportBounds, WGS84ToPseudoMercator} from './utils';

/** All props supported by WMSLayer. */
export type WMSLayerProps = CompositeLayerProps & _WMSLayerProps;

/** Props added by WMSLayer. */
type _WMSLayerProps = {
  data: string | ImageSource;
  serviceType?: 'wms' | 'auto';
  layers?: string[];
  /**
   * CRS to request from the image service.
   * If an explicit `srs` matches the custom view CRS, the layer uses native bounds.
   * For a custom view defined without a CRS identifier, set this to the server's identifier
   * for the view CRS to request native bounds. EPSG:3857 requires a matching view identifier.
   * In a custom view, EPSG:4326 uses approximate placement.
   * In a custom view, `'auto'` requests the view CRS only when every requested layer advertises
   * it in the capabilities, directly or through a parent layer. Otherwise it requests EPSG:4326,
   * including while capabilities are unavailable. In MapView, `'auto'` requests EPSG:3857.
   * @default 'auto'
   */
  srs?: 'EPSG:4326' | 'EPSG:3857' | 'auto' | (string & {});
  onMetadataLoad?: (metadata: ImageSourceMetadata) => void;
  onMetadataLoadError?: (error: Error) => void;
  onImageLoadStart?: (requestId: unknown) => void;
  onImageLoad?: (requestId: unknown) => void;
  onImageLoadError?: (requestId: unknown, error: Error) => void;
};

const defaultProps: DefaultProps<WMSLayerProps> = {
  id: 'imagery-layer',
  data: '',
  serviceType: 'auto',
  srs: 'auto',
  layers: {type: 'array', compare: true, value: []},
  onMetadataLoad: {type: 'function', value: () => {}},
  // eslint-disable-next-line
  onMetadataLoadError: {type: 'function', value: console.error},
  onImageLoadStart: {type: 'function', value: () => {}},
  onImageLoad: {type: 'function', value: () => {}},
  onImageLoadError: {
    type: 'function',
    compare: false,
    // eslint-disable-next-line
    value: (requestId: unknown, error: Error) => console.error(error, requestId)
  }
};

/** Requests and displays a map image for the current viewport. */
export class WMSLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<
  ExtraPropsT & Required<_WMSLayerProps>
> {
  static layerName = 'WMSLayer';
  static defaultProps: DefaultProps = defaultProps;

  state!: {
    imageSource: ImageSource;
    /** Capabilities for the current image source. */
    metadata?: ImageSourceMetadata;
    /** Custom viewport that requested geographic imagery while waiting for capabilities. */
    metadataFallbackViewport?: CustomProjectionViewport;
    image: ImageType;
    bounds: [number, number, number, number];
    /** Source CRS signature when the image bounds are in native projection units. */
    boundsCoordinateSystem?: string;
    /** The parameters of the request that produced `image`, reused to query feature info. */
    lastRequestParameters: GetImageParameters;
    lastRequestId: number;
    _nextRequestId: number;
    /** TODO: Change any => setTimeout return type. Different between Node and browser... */
    _timeoutId: any;
    loadCounter: number;
    /** Whether a custom view CRS mismatch has already been reported by this layer. */
    srsMismatchWarned?: boolean;
  };

  /** Returns true if all async resources are loaded */
  get isLoaded(): boolean {
    // Track the explicit loading done by this layer
    return this.state?.loadCounter === 0 && super.isLoaded;
  }

  /** Lets deck.gl know that we want viewport change events */
  override shouldUpdateState(): boolean {
    return true;
  }

  override initializeState(): void {
    // intentionally empty, initialization is done in updateState
    this.state._nextRequestId = 0;
    this.state.lastRequestId = -1;
    this.state.loadCounter = 0;
  }

  override updateState({changeFlags, props, oldProps}: UpdateParameters<this>): void {
    const {viewport} = this.context;

    // Check if data source has changed
    if (changeFlags.dataChanged || props.serviceType !== oldProps.serviceType) {
      this.state.imageSource = this._createImageSource(props);
      this.state.metadata = undefined;
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      this._loadMetadata();
      this.debounce(() => this.loadImage(viewport, 'image source changed'), 0);
    } else if (!deepEqual(props.layers, oldProps.layers, 1)) {
      this.debounce(() => this.loadImage(viewport, 'layers changed'), 0);
    } else if (props.srs !== oldProps.srs && viewport instanceof CustomProjectionViewport) {
      this.debounce(() => this.loadImage(viewport, 'srs changed'), 0);
    } else if (changeFlags.viewportChanged) {
      this.debounce(() => this.loadImage(viewport, 'viewport changed'));
    }
  }

  override finalizeState(): void {
    clearTimeout(this.state._timeoutId);
    this.state.metadataFallbackViewport = undefined;
    // TODO - we could cancel outstanding requests
  }

  override renderLayers(): Layer {
    // TODO - which bitmap layer is rendered should depend on the current viewport
    // Currently Studio only uses one viewport
    const {bounds, image, lastRequestParameters, boundsCoordinateSystem} = this.state;

    return (
      image &&
      new BitmapLayer({
        ...this.getSubLayerProps({id: 'bitmap'}),
        ...(boundsCoordinateSystem && {coordinateSystem: boundsCoordinateSystem}),
        _imageCoordinateSystem: boundsCoordinateSystem
          ? 'default'
          : lastRequestParameters.crs === 'EPSG:4326'
            ? 'lnglat'
            : 'cartesian',
        bounds,
        image
      })
    );
  }

  /**
   * Queries a WMS service for information about the map at a pixel of the last image, as
   * `text/plain`. Resolves to an empty string before the first image has loaded, and to `null`
   * for image sources other than WMS.
   */
  async getFeatureInfoText(x: number, y: number): Promise<string | null> {
    const {imageSource, lastRequestParameters} = this.state;
    if (!lastRequestParameters) {
      return '';
    }
    // Feature info is a WMS request, so other image sources have no equivalent.
    if (!(imageSource instanceof WMSImageSource)) {
      return null;
    }
    const {boundingBox, layers, styles, width, height, crs} = lastRequestParameters;
    const layerList = typeof layers === 'string' ? [layers] : layers;
    // GetFeatureInfo repeats the map request's FORMAT (WMS 1.1.1 §7.3.3.4, 1.3.0 §7.4.3.3).
    // loaders.gl's GetFeatureInfo parameters have no `format`, so send it as an extra parameter.
    const format = lastRequestParameters.format ?? imageSource.wmsParameters.format;
    // The stored parameters use the loaders.gl `boundingBox: [[minX, minY], [maxX, maxY]]` shape
    // that `getImage` accepts. WMS GetFeatureInfo takes a flat `bbox: [minX, minY, maxX, maxY]`.
    return await imageSource.getFeatureInfoText(
      {
        bbox: [...boundingBox[0], ...boundingBox[1]],
        layers: layerList,
        query_layers: layerList,
        // An `undefined` value would replace the source's configured default, which GetMap used.
        ...(styles !== undefined && {styles}),
        ...(crs !== undefined && {crs}),
        width,
        height,
        x,
        y,
        info_format: 'text/plain'
      },
      {format}
    );
  }

  _createImageSource(props: WMSLayerProps): ImageSource {
    if (props.data instanceof ImageSource) {
      return props.data;
    }

    if (typeof props.data === 'string') {
      return createDataSourceSync(props.data, [WMSSource], {
        ...props.loadOptions,
        core: {
          ...props.loadOptions?.core,
          type: props.serviceType
        }
      });
    }

    throw new Error('invalid image source in props.data');
  }

  /** Run a getMetadata on the image service */
  async _loadMetadata(): Promise<void> {
    const {imageSource} = this.state;
    try {
      this.state.loadCounter++;
      const metadata = await imageSource.getMetadata();

      // If a request takes a long time, it may no longer be expected
      if (this.state.imageSource === imageSource) {
        this.state.metadata = metadata;
        const layer = this.getCurrentLayer() as this | null;
        const viewport = this.state.metadataFallbackViewport;
        if (viewport && layer?.props.srs === 'auto' && layer.getRequestSrs(viewport).native) {
          layer.debounce(() => layer.loadImage(viewport, 'metadata loaded'), 0);
        }
        layer?.props.onMetadataLoad(metadata);
      }
    } catch (error) {
      this.getCurrentLayer()?.props.onMetadataLoadError(error as Error);
    } finally {
      this.state.loadCounter--;
    }
  }

  /** Load an image */
  async loadImage(viewport: Viewport, reason: string): Promise<void> {
    const {layers, serviceType} = this.props;

    // TODO - move to ImageSource?
    if (serviceType === 'wms' && layers.length === 0) {
      return;
    }

    let {width, height} = viewport;
    const {srs, native} = this.getRequestSrs(viewport);
    const nativeViewport = native && viewport instanceof CustomProjectionViewport ? viewport : null;
    if (
      viewport instanceof CustomProjectionViewport &&
      this.props.srs === 'auto' &&
      !this.state.metadata
    ) {
      this.state.metadataFallbackViewport = viewport;
    }
    let bounds: [number, number, number, number];
    if (nativeViewport) {
      const projectedBounds = getProjectedViewportBounds(nativeViewport);
      if (!projectedBounds) return;
      bounds = projectedBounds.bounds;
      const {unclampedBounds} = projectedBounds;
      // Preserve the requested pixel density when the CRS clips the visible ground bounds.
      const widthFraction = (bounds[2] - bounds[0]) / (unclampedBounds[2] - unclampedBounds[0]);
      const heightFraction = (bounds[3] - bounds[1]) / (unclampedBounds[3] - unclampedBounds[1]);
      width = Math.max(1, Math.round(width * widthFraction));
      height = Math.max(1, Math.round(height * heightFraction));
    } else {
      bounds = viewport.getBounds();
    }

    const requestId = this.getRequestId();
    const requestParams: GetImageParameters = {
      width,
      height,
      boundingBox: [
        [bounds[0], bounds[1]],
        [bounds[2], bounds[3]]
      ],
      layers,
      crs: srs
    };
    if (!nativeViewport && srs === 'EPSG:3857') {
      const min = WGS84ToPseudoMercator([bounds[0], bounds[1]]);
      const max = WGS84ToPseudoMercator([bounds[2], bounds[3]]);
      requestParams.boundingBox = [min, max];
    }

    try {
      this.state.loadCounter++;
      this.props.onImageLoadStart(requestId);

      const image = await this.state.imageSource.getImage(requestParams);

      // If a request takes a long time, later requests may have already loaded.
      if (this.state.lastRequestId < requestId) {
        this.getCurrentLayer()?.props.onImageLoad(requestId);
        this.setState({
          image,
          bounds,
          boundsCoordinateSystem: nativeViewport?.crs.signature,
          lastRequestParameters: requestParams,
          lastRequestId: requestId
        });
      }
    } catch (error) {
      this.raiseError(error as Error, 'Load image');
      this.getCurrentLayer()?.props.onImageLoadError(requestId, error as Error);
    } finally {
      this.state.loadCounter--;
    }
  }

  // HELPERS

  /** Select the request CRS and whether the request uses native custom view bounds. */
  private getRequestSrs(viewport: Viewport): {srs: string; native: boolean} {
    const {srs, layers} = this.props;
    if (viewport instanceof CustomProjectionViewport) {
      const {signature} = viewport.crs;
      // math.gl preserves a supplied identifier in the signature under default conventions.
      const hasIdentifier = /^[\w.-]+:[\w.-]+$/.test(signature);
      /** Matches the service's CRS identifier to the view CRS. */
      const matchesViewCrs = (crs: string) => crs === signature;
      if (srs === 'auto') {
        const metadataLayers = this.state.metadata?.layers;
        if (
          hasIdentifier &&
          metadataLayers &&
          layers.length > 0 &&
          layers.every(name => layerSupportsCrs(metadataLayers, name, matchesViewCrs))
        ) {
          return {srs: signature, native: true};
        }
        return {srs: 'EPSG:4326', native: false};
      }
      if (srs === 'EPSG:4326') {
        return {srs, native: false};
      }
      if (matchesViewCrs(srs) || (!hasIdentifier && srs !== 'EPSG:3857')) {
        return {srs, native: true};
      }
      if (!this.state.srsMismatchWarned) {
        this.state.srsMismatchWarned = true;
        log.warn(`WMSLayer: srs ${srs} differs from the view CRS. Using EPSG:4326.`)();
      }
      return {srs: 'EPSG:4326', native: false};
    }
    if (srs === 'auto') {
      return {
        srs: viewport.crs?.signature === 'OSMTile512' ? 'EPSG:3857' : 'EPSG:4326',
        native: false
      };
    }
    if (srs === 'EPSG:4326' || srs === 'EPSG:3857') {
      return {srs, native: false};
    }
    // Only a custom projection view has bounds in a projected CRS.
    if (!this.state.srsMismatchWarned) {
      this.state.srsMismatchWarned = true;
      log.warn(`WMSLayer: srs ${srs} needs a CustomProjectionView. Using EPSG:4326.`)();
    }
    return {srs: 'EPSG:4326', native: false};
  }

  /** Global counter for issuing unique request ids */
  private getRequestId(): number {
    return this.state._nextRequestId++;
  }

  /** Runs an action in the future, cancels it if the new action is issued before it executes */
  private debounce(fn: Function, ms = 500): void {
    // The next request will consider any capabilities that arrive before it runs.
    this.state.metadataFallbackViewport = undefined;
    clearTimeout(this.state._timeoutId);
    this.state._timeoutId = setTimeout(() => fn(), ms);
  }
}

/** Checks a named layer's CRS support, including CRS declarations from its ancestors. */
function layerSupportsCrs(
  layers: ImageSourceMetadata['layers'],
  name: string,
  matchesCrs: (crs: string) => boolean,
  inherited = false
): boolean {
  return layers.some(layer => {
    const supportsCrs = inherited || Boolean(layer.crs?.some(matchesCrs));
    return (
      (layer.name === name && supportsCrs) ||
      Boolean(layer.layers && layerSupportsCrs(layer.layers, name, matchesCrs, supportsCrs))
    );
  });
}
