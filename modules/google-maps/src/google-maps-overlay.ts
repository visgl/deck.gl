// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global google */
import {WebGLDevice} from '@luma.gl/core/webgl';
import {
  createDeckInstance,
  destroyDeckInstance,
  getViewPropsFromOverlay,
  getViewPropsFromCoordinateTransformer,
  moveMapToViewState,
  POSITIONING_CONTAINER_ID
} from './utils';
import {Deck, _flatten as flatten} from '@deck.gl/core';

import type {DeckProps, Layer, MapViewState, Viewport} from '@deck.gl/core';
import type {Device, Framebuffer} from '@luma.gl/core';
const HIDE_ALL_LAYERS = () => false;

// eslint-disable-next-line @typescript-eslint/no-empty-function
function noop() {}

const defaultProps = {
  interleaved: true
};

export type GoogleMapsOverlayProps = Omit<
  DeckProps,
  | 'width'
  | 'height'
  | 'gl'
  | 'deviceProps'
  | 'parent'
  | 'canvas'
  | '_customRender'
  | 'viewState'
  | 'initialViewState'
  | 'controller'
> & {
  interleaved?: boolean;
  /** Google Maps pane hosting the overlaid canvas. Defaults to overlayLayer. */
  overlayPane?: keyof google.maps.MapPanes;
};

export default class GoogleMapsOverlay {
  private props: GoogleMapsOverlayProps = {};
  private _map: google.maps.Map | null = null;
  /**
   * The Deck that draws the layers. Private on purpose: the overlay owns its props, and keeps
   * them in sync with the map's camera, canvas and lifecycle, so a public Deck would be a second
   * way to set props that bypasses the overlay. Expose what callers need by forwarding read-only
   * Deck methods, as the picking methods, `getCanvas` and `getViewports` do.
   */
  private _deck: Deck | null = null;
  private _overlay: google.maps.WebGLOverlayView | google.maps.OverlayView | null = null;
  private _positioningOverlay: google.maps.OverlayView | null = null;
  private _positioningContainer: HTMLElement | null = null;
  /** Whether the bound vector overlay uses the map context. */
  private _interleaved = false;
  private _renderingType: ReturnType<google.maps.Map['getRenderingType']> | null = null;
  private _renderingTypeListener: google.maps.MapsEventListener | null = null;
  private _externalFramebuffer: {
    handle: WebGLFramebuffer;
    wrapper: import('@luma.gl/core').Framebuffer;
  } | null = null;

  constructor(props: GoogleMapsOverlayProps) {
    this.setProps({...defaultProps, ...props});
  }

  /* Public API */

  /** Add/remove the overlay from a map. */
  setMap(map: google.maps.Map | null): void {
    if (map === this._map) {
      return;
    }

    const {VECTOR} = google.maps.RenderingType;
    if (this._map) {
      if (!map && this._map.getRenderingType() === VECTOR && this.props.interleaved) {
        (this._overlay as google.maps.WebGLOverlayView).requestRedraw();
      }
      this._renderingTypeListener?.remove();
      this._renderingTypeListener = null;
      this._removeOverlay();
      this._map = null;
    }
    if (map) {
      this._map = map;
      // The rendering type may be UNINITIALIZED at first, and Google falls back from a vector map
      // to a raster map when the browser cannot run it
      this._renderingTypeListener = map.addListener('renderingtype_changed', () => {
        this._onRenderingTypeChanged(map);
      });
      this._createOverlay(map);
    }
  }

  /**
   * Update (partial) props.
   */
  setProps(props: Partial<GoogleMapsOverlayProps>): void {
    // Keep the overlay's camera handler on Deck and invoke the app's callback from this.props.
    const {overlayPane, onViewStateChange: _onViewStateChange, ...deckProps} = props;
    const paneChanged = 'overlayPane' in props && overlayPane !== this.props.overlayPane;
    Object.assign(this.props, props);
    if (paneChanged && this._renderingType && !this._interleaved) {
      const overlay = this._overlay;
      const isRasterOverlay = overlay instanceof google.maps.OverlayView;
      const paneOverlay = isRasterOverlay ? overlay : this._positioningOverlay;
      const container = isRasterOverlay ? this._deck?.props.parent : this._positioningContainer;
      const pane = paneOverlay && this._getOverlayPane(paneOverlay);
      if (pane && container && container.parentElement !== pane) {
        pane.appendChild(container);
      }
    }
    if (this._deck) {
      const parent = this._deck.props.parent || this._deck.getCanvas()?.parentElement;
      if (props.style && parent) {
        const parentStyle = parent.style;
        Object.assign(parentStyle, props.style);
        deckProps.style = null;
      }
      this._deck.setProps(deckProps);
    }
  }

  /**
   * Moves the map when deck.gl is asked to change its camera, as navigation widgets do. The map
   * owns the camera, so deck.gl's own view state would be overwritten on the next draw. The app's
   * `onViewStateChange` runs first and can change the view state.
   */
  private _onViewStateChange: NonNullable<DeckProps['onViewStateChange']> = params => {
    const viewState = this.props.onViewStateChange?.(params) || params.viewState;
    if (this._map) {
      moveMapToViewState(this._map, viewState as Parameters<typeof moveMapToViewState>[1]);
    }
    return viewState;
  };

  /** Equivalent of `deck.pickObject`. */
  pickObject(params) {
    return this._deck && this._deck.pickObject(params);
  }

  /** Equivalent of `deck.pickObjects`.  */
  pickMultipleObjects(params) {
    return this._deck && this._deck.pickMultipleObjects(params);
  }

  /** Equivalent of `deck.pickMultipleObjects`. */
  pickObjects(params) {
    return this._deck && this._deck.pickObjects(params);
  }

  /**
   * Forwards `Deck.getViewports`: the viewports of the last render, such as the map's view.
   * @param rect Optional rectangle, to return only the viewports under it.
   * @returns The viewports, or an empty list before the overlay has drawn.
   */
  getViewports(rect?: Parameters<Deck['getViewports']>[0]): Viewport[] {
    return this._deck?.isInitialized ? this._deck.getViewports(rect) : [];
  }

  /**
   * Forwards `Deck.getCanvas`.
   * @returns The canvas the overlay draws to, or `null` before it is created.
   */
  getCanvas(): HTMLCanvasElement | null {
    return this._deck?.getCanvas() ?? null;
  }

  /** Remove the overlay and release all underlying resources. */
  finalize() {
    this.setMap(null);
    if (this._deck) {
      destroyDeckInstance(this._deck);
      this._deck = null;
    }
  }

  /* Private API */
  _createOverlay(map: google.maps.Map) {
    const {VECTOR, UNINITIALIZED} = google.maps.RenderingType;
    const renderingType = map.getRenderingType();
    if (renderingType === UNINITIALIZED) {
      return;
    }
    this._renderingType = renderingType;

    const isVectorMap = renderingType === VECTOR && google.maps.WebGLOverlayView;
    this._interleaved = Boolean(
      isVectorMap && (this.props.interleaved ?? defaultProps.interleaved)
    );
    if (isVectorMap) {
      this._createOverlayVector(map);
    } else {
      this._createOverlayRaster(map);
    }
  }

  _removeOverlay() {
    this._overlay?.setMap(null);
    this._positioningOverlay?.setMap(null);
    this._renderingType = null;
  }

  _onRenderingTypeChanged(map: google.maps.Map) {
    if (map.getRenderingType() === this._renderingType) {
      return;
    }
    if (this._renderingType) {
      // The overlays, and the deck that may share the vector map's context, are for the old type
      this._removeOverlay();
      this._destroyDeck();
    }
    this._createOverlay(map);
  }

  /** Destroys the deck, and removes the layers that it drew from the props of the next deck */
  _destroyDeck() {
    if (!this._deck) {
      return;
    }
    destroyDeckInstance(this._deck);
    this._deck = null;
    // A layer that the destroyed deck finalized cannot be drawn by another deck, and would pass its
    // finalized state to a new layer with the same id. The app supplies new layers in onLoad
    if (this.props.layers) {
      this.props.layers = (flatten(this.props.layers, Boolean) as Layer[]).filter(
        layer => !layer.internalState
      );
    }
  }

  /**
   * Create overlays for vector maps.
   * Uses OverlayView for DOM positioning (correct z-index) and
   * WebGLOverlayView for camera data (smooth animations).
   * In interleaved mode, WebGLOverlayView also provides the shared GL context.
   */
  _createOverlayVector(map: google.maps.Map) {
    const interleaved = this._interleaved;
    // Create positioning overlay for proper DOM placement
    const positioningOverlay = new google.maps.OverlayView();
    positioningOverlay.onAdd = this._onAddVectorOverlay.bind(this, interleaved);
    positioningOverlay.draw = this._updateContainerSize.bind(this);
    positioningOverlay.onRemove = this._onRemoveVectorOverlay.bind(this);
    this._positioningOverlay = positioningOverlay;
    this._positioningOverlay.setMap(map);

    // Create WebGL overlay for camera data (and GL context if interleaved)
    const overlay = new google.maps.WebGLOverlayView();
    // Google may still call an overlay that was replaced, e.g. onContextLost after a fallback to a
    // raster map, and the deck is no longer the one that it was drawing
    const ifCurrent =
      <ArgsT extends unknown[]>(callback: (...args: ArgsT) => void) =>
      (...args: ArgsT) => {
        if (this._overlay === overlay) {
          callback(...args);
        }
      };
    overlay.onAdd = noop;
    overlay.onContextRestored = interleaved ? ifCurrent(this._onContextRestored.bind(this)) : noop;
    overlay.onDraw = ifCurrent(this._onDrawVector.bind(this, interleaved));
    overlay.onContextLost = interleaved ? ifCurrent(this._onContextLost.bind(this)) : noop;
    overlay.onRemove = interleaved ? ifCurrent(this._onRemove.bind(this)) : noop;
    this._overlay = overlay;
    this._overlay.setMap(map);
  }

  _createOverlayRaster(map: google.maps.Map) {
    // Raster maps use standard OverlayView
    const overlay = new google.maps.OverlayView();
    overlay.onAdd = this._onAdd.bind(this);
    overlay.draw = this._onDrawRaster.bind(this);
    overlay.onRemove = this._onRemove.bind(this);
    this._overlay = overlay;
    this._overlay.setMap(map);
  }

  /** Resolve the configured pane once Maps has made its panes available. */
  private _getOverlayPane(overlay: google.maps.OverlayView, interleaved = false) {
    const panes = overlay.getPanes();
    return panes?.[interleaved ? 'overlayLayer' : (this.props.overlayPane ?? 'overlayLayer')];
  }

  _onAdd() {
    this._deck = createDeckInstance(
      // @ts-ignore (TS2345) map is defined at this stage
      this._map,
      this._getOverlayPane(this._overlay as google.maps.OverlayView),
      this._deck,
      {...this.props, onViewStateChange: this._onViewStateChange}
    );
  }

  _onAddVectorOverlay(interleaved: boolean) {
    // For non-interleaved vector maps, create a positioning container
    // that Google Maps will place correctly in the DOM with proper z-index
    const overlay = this._positioningOverlay as google.maps.OverlayView;
    const pane = this._getOverlayPane(overlay, interleaved);
    if (pane) {
      const container = document.createElement('div');
      container.id = POSITIONING_CONTAINER_ID;
      container.style.position = 'absolute';
      if (!interleaved) {
        // Deck listens to the map's events. Interactive panes must let them through.
        container.style.pointerEvents = 'none';
      }
      pane.appendChild(container);
      this._positioningContainer = container;
    }

    if (!interleaved) {
      this._deck = createDeckInstance(
        // @ts-ignore (TS2345) map is defined at this stage
        this._map,
        this._positioningContainer,
        this._deck,
        {...this.props, onViewStateChange: this._onViewStateChange}
      );
    } else if (this._deck?.props.parent && this._positioningContainer) {
      // _onContextRestored creates Deck with Google's context, and may have run first
      this._positioningContainer.appendChild(this._deck.props.parent);
    }
  }

  _onRemoveVectorOverlay() {
    // Google leaves removing the elements to the overlay. The deck container stays inside this
    // one, and moves to the next positioning container if this overlay is bound again.
    this._positioningContainer?.remove();
    this._positioningContainer = null;
    this._onRemove();
  }

  _updateContainerSize() {
    // Update positioning container size and position to match map
    if (!this._map) return;

    const container = this._positioningContainer;
    if (!container) return;

    const mapContainer = this._map.getDiv().firstChild as HTMLElement;
    if (!mapContainer) return;

    const width = mapContainer.offsetWidth;
    const height = mapContainer.offsetHeight;

    container.style.width = `${width}px`;
    container.style.height = `${height}px`;
    // Position at top-left (overlayLayer uses centered coords, so offset by half)
    container.style.left = `${-width / 2}px`;
    container.style.top = `${-height / 2}px`;
  }

  _onContextRestored({gl}) {
    if (!this._map || !this._overlay) {
      return;
    }
    const _customRender = () => {
      if (this._overlay) {
        (this._overlay as google.maps.WebGLOverlayView).requestRedraw();
      }
    };
    const deck = createDeckInstance(this._map, this._positioningContainer, this._deck, {
      gl,
      _customRender,
      ...this.props,
      onViewStateChange: this._onViewStateChange
    });
    this._deck = deck;

    // By default, animationLoop._renderFrame invokes
    // animationLoop.onRender. We override this to wrap
    // in withParameters so we don't modify the GL state
    // @ts-ignore accessing protected member
    const animationLoop = deck.animationLoop!;
    animationLoop._renderFrame = () => {
      // @ts-expect-error accessing protected member
      const device: Device = deck.device;
      const arrayBuffer = device.getParametersWebGL(gl.ARRAY_BUFFER_BINDING);
      device.withParametersWebGL({[gl.ARRAY_BUFFER_BINDING]: arrayBuffer}, () => {
        animationLoop.props.onRender(animationLoop.animationProps!);
      });
    };
  }

  _onContextLost() {
    // TODO this isn't working
    this._destroyDeck();
  }

  _onRemove() {
    this._deck?.setProps({layerFilter: HIDE_ALL_LAYERS});
  }

  _onDrawRaster() {
    if (!this._deck || !this._map) {
      return;
    }
    const deck = this._deck;

    const {width, height, left, top, ...rest} = getViewPropsFromOverlay(
      this._map,
      this._overlay as google.maps.OverlayView
    );

    const canvas = deck.getCanvas();
    const parent = canvas?.parentElement || deck.props.parent;
    if (parent) {
      const parentStyle = parent.style;
      parentStyle.left = `${left}px`;
      parentStyle.top = `${top}px`;
    }

    const altitude = 10000;
    deck.setProps({
      width,
      height,
      // @ts-expect-error altitude is accepted by WebMercatorViewport but not exposed by type
      viewState: {altitude, ...rest} as MapViewState
    });
    // Deck is initialized
    deck.redraw();
  }

  _onDrawVector(interleaved: boolean, {gl, transformer}) {
    if (!this._deck || !this._map) {
      return;
    }

    const deck = this._deck;

    deck.setProps({
      ...getViewPropsFromCoordinateTransformer(this._map, transformer),
      // Using external gl context - do not set css size
      ...(interleaved && {width: null, height: null})
    });

    if (interleaved && deck.isInitialized) {
      // @ts-expect-error
      const device: Device = deck.device;

      // As an optimization, some renders are to an separate framebuffer
      // which we need to pass onto deck. Wrap external handle so luma.gl
      // treats it as a proper Framebuffer resource.
      if (device instanceof WebGLDevice) {
        const externalFbo = device.getParametersWebGL(gl.FRAMEBUFFER_BINDING);
        let _framebuffer: Framebuffer | null = null;
        if (externalFbo) {
          if (this._externalFramebuffer?.handle !== externalFbo) {
            this._externalFramebuffer?.wrapper.destroy();
            const wrapper = device.createFramebuffer({
              handle: externalFbo,
              width: gl.canvas.width,
              height: gl.canvas.height
            });
            this._externalFramebuffer = {handle: externalFbo, wrapper};
          }
          _framebuffer = this._externalFramebuffer!.wrapper;
        }
        deck.setProps({_framebuffer});
      }

      // Camera changed, will trigger a map repaint right after this
      // Clear any change flag triggered by setting viewState so that deck does not request
      // a second repaint
      deck.needsRedraw({clearRedrawFlags: true});

      // Workaround for bug in Google maps where viewport state is wrong
      // TODO remove once fixed
      if (device instanceof WebGLDevice) {
        device.setParametersWebGL({
          viewport: [0, 0, gl.canvas.width, gl.canvas.height],
          scissor: [0, 0, gl.canvas.width, gl.canvas.height],
          stencilFunc: [gl.ALWAYS, 0, 255, gl.ALWAYS, 0, 255]
        });

        device.withParametersWebGL(
          {
            depthMask: true,
            depthTest: true,
            blend: true,
            blendFunc: [gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA],
            blendEquation: gl.FUNC_ADD
          },
          () => {
            deck._drawLayers('google-vector', {clearCanvas: false});
          }
        );
      }
    } else if (!interleaved) {
      deck.redraw();
    }
  }
}
