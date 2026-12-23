// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import 'client-only';
import {assert, type Deck, type View} from '@deck.gl/core';
import {createRoot, roots, _useReactTooltip as useReactTooltip} from '../reconciler/index';
import type {
  DeckGLConfiguration,
  ReconcilerRoot,
  RootElement,
  RootOptions
} from '../reconciler/types';
import type {DeckGLRenderer} from '../shared/store';
import {hasSameConfigProperties} from '../shared/has-same-config-properties';
import {useEffectEvent} from '../shared/use-effect-event';
import {useInstanceRef} from './use-instance-ref';
import type {DeckGLRootProps, DeckGLProps, OnDeckChange} from '../types/index';
import {FiberProvider, useRethrowContentError, useRootBridge} from '@vis.gl/react-fiber';
import {useMapView} from '@vis.gl/react-fiber/context';
import {createHtmlRoot} from './html';
import {useDeckConnection} from './viewport-hooks';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, RefObject} from 'react';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {createDeckConnection, DeckConnectionContext} from './deck-connection';
import {checkDeck9Usage} from './migration-checks';

type CanvasSource = string | HTMLCanvasElement;

interface ResolvedCanvas {
  source: CanvasSource;
  element: HTMLCanvasElement;
}

function findCanvasById(id: string): HTMLCanvasElement {
  const element = document.getElementById(id);
  // Like Deck, a string `canvas` is an element id that must name a mounted <canvas>.
  assert(element instanceof HTMLCanvasElement);
  return element;
}

// Call only from effects. The resolved element is cached per source so the root
// is configured and unmounted with the same registry key.
function getCanvasRoot(
  source: CanvasSource | null | undefined,
  ownCanvas: RefObject<HTMLCanvasElement | null>,
  resolvedCanvas: RefObject<ResolvedCanvas | null>
): HTMLCanvasElement | null {
  if (!source) {
    return ownCanvas.current;
  }
  if (resolvedCanvas.current?.source === source) {
    return resolvedCanvas.current.element;
  }

  const element = typeof source === 'string' ? findCanvasById(source) : source;
  resolvedCanvas.current = {source, element};
  return element;
}

/** Deck props for a canvas that the root renders; the wrapper owns its size and style. */
const OWNED_CANVAS_PROPS = {height: '100%', style: null, width: '100%'} as const;

/** Styles that apply to the canvas rather than to the wrapper, as in `@deck.gl/react`. */
const CANVAS_ONLY_STYLES = new Set(['mixBlendMode']);

/**
 * Splits the root's `width`, `height`, and `style` between its wrapper and its canvas the
 * way `@deck.gl/react` does: the wrapper is absolutely positioned at the top left of its
 * containing block and has the root's size, and the canvas fills the wrapper.
 */
function getRootStyles(
  width: string | number | null,
  height: string | number | null,
  style: Partial<CSSStyleDeclaration> | null | undefined
): {containerStyle: CSSProperties; canvasStyle: CSSProperties} {
  const containerStyle: Record<string, unknown> = {
    position: 'absolute',
    zIndex: 0,
    left: 0,
    top: 0,
    width,
    height
  };
  const canvasStyle: Record<string, unknown> = {left: 0, top: 0};

  if (style) {
    for (const [key, value] of Object.entries(style)) {
      (CANVAS_ONLY_STYLES.has(key) ? canvasStyle : containerStyle)[key] = value;
    }
  }

  return {containerStyle, canvasStyle};
}

/** Configuration for an externally owned deck.gl overlay root. */
export interface CreateDeckGLOptions<Props, Instance extends DeckGLRenderer, MapT = never> {
  /** Creates the one external-overlay instance bound to the returned component. */
  createExternalOverlay: (props: Props) => Instance;
  /**
   * Props that the overlay reads only when it is constructed or attached, so a later
   * `setProps` cannot apply them. List a prop here when the upstream overlay ignores or
   * mishandles changes to it after construction, such as a rendering mode that is
   * wired up when the overlay attaches to its map.
   *
   * When any listed prop changes (compared with `Object.is`), the component finalizes the
   * current overlay and creates a new one with the full props. `onDeckChange` receives
   * `null` for the old instance and then the new instance. With `attach`, the component attaches
   * the new instance itself; without it, the app attaches it.
   */
  recreateOverlayOnChange?: readonly (keyof Props & string)[];
  /**
   * Sends `<deckView>` children, merged with the `views` prop, to the overlay. Set it for an
   * overlay that supports deck.gl views alongside its host map, such as `MapboxOverlay`
   * and `MapLibreOverlay`. Without it the overlay receives only its `views` prop.
   */
  forwardViews?: boolean;
  /**
   * Attaches the overlay to the host map given in the root's `map` prop, and returns a function
   * that detaches it. With this option the returned component accepts `map`; without it, the
   * application attaches the instance it receives through `onDeckChange`.
   *
   * The component calls it after each overlay is created, while `map` is set, and calls the
   * returned function before the overlay is replaced or finalized, when `map` changes or becomes
   * `null`, and on unmount. A Strict Mode effect replay can call the pair twice for one overlay,
   * so both steps must be safe to repeat. `map` itself is never passed to the overlay; without
   * `attach`, a `map` prop is an ordinary prop that reaches the overlay like any other.
   */
  attach?: (map: MapT, overlay: Instance) => () => void;
  /**
   * `MapView` host types whose host the root attaches to when it has no `map` prop, such as
   * `'maplibre'` for a root inside React Map GL's `<Map>`. Requires `attach`.
   */
  hostTypes?: readonly string[];
}

type ComponentProps<Props, Instance extends DeckGLRenderer, MapT = never> = DeckGLRootProps<
  Instance,
  Props,
  MapT
>;

/**
 * Gives the root's commit a layout effect whenever `DeckGL`'s props change. React runs
 * `prepareForCommit`, which applies the props before the children reach deck.gl, only for a commit
 * with effects, and the children alone may not have any. The effect also applies the props, in
 * case the commit had run without them.
 */
function CommitConfig({config, apply}: {config: DeckGLConfiguration; apply: () => void}): null {
  useIsomorphicLayoutEffect(apply, [config]);
  return null;
}

function createDeckGLComponent<Props, Instance extends DeckGLRenderer, MapT = never>(
  options?: CreateDeckGLOptions<Props, Instance, MapT>
) {
  const attach = options?.attach;
  const overlayFactory = options?.createExternalOverlay;
  const isExternalOverlay = Boolean(overlayFactory);

  // Call only from effects: roots must server-render without touching `document`.
  // Factory scope keeps this non-reactive; the element is a stable registry key held in a ref.
  function getDetachedRoot(
    detachedRoot: RefObject<HTMLDivElement | null>,
    rootOptions: RefObject<RootOptions | undefined>
  ): HTMLDivElement {
    if (!detachedRoot.current) {
      detachedRoot.current = document.createElement('div');
      rootOptions.current = {
        createExternalOverlay: config => overlayFactory?.(config as Props) as DeckGLRenderer,
        forwardViews: Boolean(options?.forwardViews)
      };
    }
    return detachedRoot.current;
  }

  function DeckGLComponent(props: ComponentProps<Props, Instance, MapT>) {
    const {children, onDeckChange, ref, ...rootProps} = props as ComponentProps<
      Props,
      Instance,
      MapT
    > & {map?: MapT | null};
    checkDeck9Usage(rootProps, children);
    // With `attach`, `map` is the host map and never reaches deck.gl. Without it, `map` is an
    // ordinary prop that the overlay may declare and read itself.
    let map: MapT | null | undefined;
    let deckglProps: object = rootProps;
    // The nearest map that shares itself in `MapViewContext`, such as React Map GL's `<Map>`
    const enclosingView = useMapView();
    if (attach) {
      const {map: hostMap, ...overlayProps} = rootProps;
      map = hostMap;
      deckglProps = overlayProps;
      // Without a `map` prop, attach to an enclosing map of a type this root supports
      if (
        map === undefined &&
        enclosingView &&
        options?.hostTypes?.includes(enclosingView.hostType)
      ) {
        map = enclosingView.host as MapT;
      }
    }
    // `getTooltip` can return React content, which the default tooltip shows. Changing `canvas`
    // creates a new root and tooltip, and taking the overlay off its map removes the overlay's
    // tooltip, so any content still showing is unmounted.
    /**
     * Whether this root has been given a map. An app can also attach the overlay itself, from
     * `onDeckChange`, and never pass `map`, so only a root that had a map is detached without one.
     */
    const [hasManagedMap, setHasManagedMap] = useState(Boolean(map));
    if (map && !hasManagedMap) {
      setHasManagedMap(true);
    }
    /** Whether `DeckGL` took this root off its map, so nothing can be hovered. */
    const isDetached = hasManagedMap && !map;
    const {getTooltip: appGetTooltip, canvas: canvasProp} = deckglProps as {
      getTooltip?: (info: {object?: unknown}) => unknown;
      canvas?: unknown;
    };
    /**
     * How many times the overlay has been taken off a map. The effect that detaches it counts,
     * so the content is released after the detach. Released before it, in the render that
     * changes `map`, a new `getTooltip` from that render would show the last hover again.
     */
    const [detachCount, setDetachCount] = useState(0);
    /** A new object whenever the tooltip that shows the content is replaced or removed. */
    const tooltipOwner = useMemo(() => ({}), [canvasProp, detachCount]);
    /** The app's `getTooltip`, wrapped so that it can return React content. */
    // A detached root gets no callback. An overlay that keeps its `Deck` then hides the tooltip,
    // and a new callback from this render can't show the last hover again before the detach.
    const getTooltip = useReactTooltip(isDetached ? undefined : appGetTooltip, tooltipOwner);
    if (getTooltip) {
      deckglProps = {...deckglProps, getTooltip};
    } else if (isDetached && appGetTooltip) {
      deckglProps = {...deckglProps, getTooltip: null};
    }
    const setInstanceRef = useInstanceRef(ref);
    const notifyDeckChange = useEffectEvent<Parameters<OnDeckChange<Instance>>, void>(deckgl => {
      setInstanceRef(deckgl);
      onDeckChange?.(deckgl);
    });

    const {Bridge, contextValues} = useRootBridge();
    // An error from props applied in the root's commit, rethrown here so the application's error
    // boundaries handle it, as they do errors from the root's children.
    const handleRootError = useRethrowContentError();
    const connection = useDeckConnection('DeckGL');
    const wrapper = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const detachedRoot = useRef<HTMLDivElement | null>(null);
    const rootOptions = useRef<RootOptions | undefined>(undefined);
    const resolvedCanvas = useRef<ResolvedCanvas | null>(null);
    // The root and config last sent to `configure`, so a children-only commit skips it.
    const configured = useRef<{root: ReconcilerRoot; config: DeckGLConfiguration} | null>(null);
    // The overlay the root created, for `attach`. A replay or a recreate gives a new one.
    const overlay = useRef<Instance | null>(null);
    // The map and overlay that `attach` last joined, and the function it returned. Cleared once
    // the overlay is detached, so it is detached exactly once, and always before it is finalized.
    const attached = useRef<{map: MapT; overlay: Instance; detach: () => void} | null>(null);
    function detachOverlay() {
      const current = attached.current;
      attached.current = null;
      current?.detach();
    }
    // Object-rest creates a new config object each render. Preserve the committed
    // config while its values are unchanged so a lifecycle callback replacement is non-reactive.
    const configCache = useRef(deckglProps as DeckGLConfiguration);
    const configCandidate = deckglProps as DeckGLConfiguration;
    const config = hasSameConfigProperties(configCache.current, configCandidate)
      ? configCache.current
      : configCandidate;

    useIsomorphicLayoutEffect(() => {
      configCache.current = config;
    });

    useIsomorphicLayoutEffect(() => {
      let rootElement: RootElement;
      let rootConfig: DeckGLConfiguration = config;
      if (isExternalOverlay) {
        rootElement = getDetachedRoot(detachedRoot, rootOptions);
      } else {
        const canvasElement = getCanvasRoot(config.canvas, canvas, resolvedCanvas);
        if (!canvasElement) {
          return;
        }
        rootElement = canvasElement;
        rootConfig = {
          ...config,
          canvas: canvasElement,
          parent:
            config.parent ||
            (config.canvas ? (canvasElement.parentElement as HTMLDivElement) : wrapper.current),
          // The wrapper takes the size and style of an owned canvas, which fills it.
          ...(config.canvas
            ? null
            : {
                ...OWNED_CANVAS_PROPS,
                deviceProps: {ownsHandle: true, ...config.deviceProps}
              })
        };
      }
      const root = rootOptions.current
        ? createRoot(rootElement, rootOptions.current)
        : createRoot(rootElement);
      connection.setRoot(root);
      // The DOM entry owns the connection and view contexts, including in CommonJS builds.
      root.containerInfo.createHtmlRoot = () => createHtmlRoot(connection);
      rootConfig = {...rootConfig, onAfterRender: connection.wrapAfterRender(config.onAfterRender)};

      /**
       * Passes the props to deck.gl with `configure`, unless this root already has them. Only a
       * new root or a changed config calls deck.gl `setProps`.
       */
      const applyConfig = () => {
        if (configured.current?.root === root && configured.current.config === config) {
          return;
        }
        configured.current = {config, root};
        root.configure(rootConfig);
        overlay.current = root.store.getState().deckgl as Instance | null;
        notifyDeckChange(overlay.current);
        // `useDeck` returns the new instance before its first frame
        connection.notify();
      };
      /**
       * Applies the props when the root commits, just before the children reach deck.gl. An
       * error goes to the same handler as one thrown while the children render.
       */
      const applyConfigOnCommit = () => {
        // A new root is configured below, after its first commit.
        if (configured.current?.root !== root) {
          return;
        }
        try {
          applyConfig();
        } catch (error) {
          handleRootError(error as Error);
        }
      };

      const tree = (
        <>
          <Bridge>{children}</Bridge>
          {/* Beside the bridge, so it adds nothing to the ids of the children's elements. */}
          <CommitConfig config={config} apply={applyConfigOnCommit} />
        </>
      );
      if (configured.current?.root !== root) {
        // A new root commits its first tree before `configure`, which creates deck.gl with it.
        root.render(tree);
        applyConfig();
      } else if (children != null) {
        // JSX children reach deck.gl in a later task, when the root commits. The props wait for that
        // commit, so deck.gl never draws them with layers from an earlier render.
        root.configureOnCommit(applyConfigOnCommit);
        root.render(tree);
      } else {
        applyConfig();
        root.render(tree);
      }
    }, [children, config, Bridge, contextValues, handleRootError, connection]);

    // A layout cleanup releases the old root before a replacement root's layout effect
    // configures it, so `onDeckChange` reports `null` before the new instance. An owned canvas
    // waits until the commit ends: if an `Activity` hid it, its
    // root and Deck are kept, and showing it again reuses them.
    useIsomorphicLayoutEffect(() => {
      const ownedCanvas = !isExternalOverlay && !config.canvas;
      const rootElement = isExternalOverlay
        ? getDetachedRoot(detachedRoot, rootOptions)
        : getCanvasRoot(config.canvas, canvas, resolvedCanvas);
      if (rootElement) {
        const owner = ownedCanvas ? (wrapper.current ?? undefined) : undefined;
        return () => {
          roots.release(
            rootElement,
            () => {
              try {
                // Detach first: unmounting the root finalizes the overlay, and an overlay may need
                // its resources to leave its host map.
                detachOverlay();
                notifyDeckChange(null);
              } finally {
                // An app callback that throws (`onDeckChange`, a ref cleanup or a custom detach)
                // must not leave the root mounted and Deck running.
                overlay.current = null;
                connection.setRoot(null);
              }
            },
            owner
          );
        };
      }
    }, [config.canvas, connection]);

    // Runs after every commit's layout effects, so it follows the overlay's lifetime as well as
    // `map`: any new overlay, whether from a new root, a replay or a recreate, is attached, and
    // an overlay is moved when `map` changes. The layout cleanup above detaches an overlay
    // before it is finalized, so here only a `map` change or a `null` map detaches.
    useEffect(() => {
      const instance = overlay.current;
      const current = attached.current;
      if (current && current.map === map && current.overlay === instance) {
        return;
      }
      detachOverlay();
      if (current) {
        // The overlay left a map, and its tooltip with it: release the tooltip's React content
        setDetachCount(count => count + 1);
      }
      if (attach && map && instance) {
        attached.current = {map, overlay: instance, detach: attach(map, instance)};
      }
    });
    // Detaches on unmount, and on a Strict Mode replay, before the effect above runs again.
    useEffect(() => detachOverlay, []);

    if (isExternalOverlay || config.canvas) {
      return null;
    }

    const {id, width = '100%', height = '100%', style} = config;
    const {containerStyle, canvasStyle} = getRootStyles(width, height, style);

    return (
      <div ref={wrapper} id={`${id || 'deckgl'}-wrapper`} style={containerStyle}>
        <canvas ref={canvas} id={id || 'deckgl-overlay'} style={canvasStyle} />
      </div>
    );
  }

  const recreateOverlayOnChange: readonly PropertyKey[] = options?.recreateOverlayOnChange ?? [];

  // Bridge these providers from the host so they never add segments to generated element ids.
  function ConnectedDeckGL(props: ComponentProps<Props, Instance, MapT>) {
    const [connection] = useState(createDeckConnection);
    return (
      <FiberProvider>
        <DeckConnectionContext.Provider value={connection}>
          <DeckGLComponent {...props} />
        </DeckConnectionContext.Provider>
      </FiberProvider>
    );
  }

  return function DeckGL(props: ComponentProps<Props, Instance, MapT>) {
    const generation = useRecreateGeneration(props, recreateOverlayOnChange);
    return <ConnectedDeckGL key={generation} {...props} />;
  };
}

// Counts changes to the listed props. Uses the store-previous-render-state pattern
// so StrictMode's repeated renders compute the same generation.
function useRecreateGeneration(props: object, keys: readonly PropertyKey[]): number {
  const values = keys.map(key => (props as Record<PropertyKey, unknown>)[key]);
  const [committed, setCommitted] = useState({generation: 0, values});
  if (values.some((value, index) => !Object.is(value, committed.values[index]))) {
    const next = {generation: committed.generation + 1, values};
    setCommitted(next);
    return next.generation;
  }
  return committed.generation;
}

const PlainDeckGLComponent = createDeckGLComponent<DeckGLProps, Deck>();

/** Creates a native React Fiber component bound to a compatible external overlay factory. */
export function createDeckGL<Props, Instance extends DeckGLRenderer, MapT = never>(
  options: CreateDeckGLOptions<Props, Instance, MapT>
) {
  return createDeckGLComponent(options);
}

/**
 * The standalone Deck root exported from the package root and `/dom`.
 *
 * As in `@deck.gl/react`, the view state props are typed from the `views` prop. Without it,
 * they take one map view state. For views from `<deckView>` children or a widget, name their
 * type: `<DeckGL<MapView[]> initialViewState={{left: ..., right: ...}}>`.
 */
export function DeckGL<ViewsT extends View | View[] | null = null>(props: DeckGLProps<ViewsT>) {
  return <PlainDeckGLComponent {...(props as DeckGLProps)} />;
}
