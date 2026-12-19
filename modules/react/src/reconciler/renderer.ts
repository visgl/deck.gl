// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import type {View} from '@deck.gl/core';
import {Deck, _deepEqual, assert, log} from '@deck.gl/core';
import {createRenderer, type ReconcilerRoot as FiberRoot} from '@vis.gl/react-fiber';
import type {ReactNode} from 'react';
import {createStore} from '../shared/index';
import {deckAdapter} from './config';
import {prepareRootUpdate} from './utils';
import type {
  Container,
  DeckGLConfiguration,
  DeckNode,
  JsxDescriptors,
  ReconcilerRoot,
  RootElement,
  RootOptions
} from './types';

const renderer = createRenderer<DeckNode, Container, ReconcilerRoot>({
  ...deckAdapter,
  createRoot: createDeckRoot
});

/** Roots shared by the imperative API and React components. */
export const roots = renderer.roots;

/** Descriptors for a tree with no JSX layers, views, widgets or effects. */
const EMPTY_JSX_DESCRIPTORS: JsxDescriptors = {effects: [], layers: [], views: [], widgets: []};

/** Props the root merges with JSX children. `combineRootDescriptors` handles their removal. */
const DESCRIPTOR_PROPS = new Set(['effects', 'layers', 'views', 'widgets']);

/**
 * Props the root manages itself. The `DeckGL` component sets `canvas` and `parent`, a new canvas
 * gets a new root, and a provider root makes a new overlay when `interleaved` changes. deck.gl
 * reads `id` only to name a canvas it creates, and the root always passes its own canvas.
 */
const ROOT_MANAGED_PROPS = new Set(['canvas', 'id', 'interleaved', 'parent']);

/**
 * Props whose default a live Deck can't take, so the root keeps them when they are removed.
 * `Deck.setProps` only swaps in a new `device`, so a `null` one would leave Deck rendering with its
 * device while its props said otherwise. `_canvases` chose single- or multi-canvas mode, and
 * `Deck.setProps` asserts that the mode never changes.
 */
const KEPT_ON_REMOVAL_PROPS = new Set(['_canvases', 'device']);

/**
 * Props that deck.gl reads only when it creates its device, canvas or event manager. Changing
 * them later has no effect, so the root leaves them alone and warns in development builds. See
 * the "Props that only apply at creation" section of the `DeckGL` docs.
 */
const CREATION_ONLY_PROPS: ReadonlySet<string> = new Set([
  '_typedArrayManagerProps',
  'debug',
  'deviceProps',
  'eventRecognizerOptions',
  'gl',
  'touchAction'
]);

/**
 * Creation-only props compared by reference. A WebGL context keeps its state behind prototype
 * getters and has no own enumerable keys, so a deep compare would see any two contexts as equal.
 */
const COMPARED_BY_REFERENCE: ReadonlySet<string> = new Set(['gl']);

const CREATION_ONLY_DOCS =
  'https://deck.gl/docs/api-reference/react/deckgl#props-that-only-apply-at-creation';

function isResetOnRemoval(key: string): boolean {
  return (
    !DESCRIPTOR_PROPS.has(key) &&
    !ROOT_MANAGED_PROPS.has(key) &&
    !CREATION_ONLY_PROPS.has(key) &&
    !KEPT_ON_REMOVAL_PROPS.has(key)
  );
}

/**
 * Warns, in development builds, about each creation-only prop that changed since the last
 * configure, once per prop per root. Values are compared deeply, so a new object literal with the
 * same contents, such as `deviceProps={{type: 'webgl'}}`, is not a change. `gl` is compared by
 * reference instead.
 */
function warnOnCreationOnlyChanges(
  previous: DeckGLConfiguration,
  next: DeckGLConfiguration,
  warned: Set<string>
): void {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  const previousRecord = previous as Record<string, unknown>;
  const nextRecord = next as Record<string, unknown>;
  for (const key of CREATION_ONLY_PROPS) {
    const previousValue = previousRecord[key];
    const nextValue = nextRecord[key];
    const unchanged = COMPARED_BY_REFERENCE.has(key)
      ? previousValue === nextValue
      : _deepEqual(previousValue, nextValue, 3);
    if (!warned.has(key) && !unchanged) {
      warned.add(key);
      log.warn(
        `DeckGL: \`${key}\` only applies when deck.gl is created, so this change has no effect. ` +
          `Remount the root with a new React \`key\` to apply it. See ${CREATION_ONLY_DOCS}`
      )();
    }
  }
}

/**
 * Returns the props to forward to `Deck.setProps`, which resets an explicit `undefined` to its
 * default (#10906). Leaves out the props that the root sends as merged descriptors, so a
 * `views={undefined}` can't clear views that a widget such as `SplitterWidget` set. Also leaves
 * out a kept prop passed as `undefined`, which is the same as removing it.
 */
function getForwardedProps(props: DeckGLConfiguration): DeckGLConfiguration {
  const rest: Record<string, unknown> = {...props};
  for (const key of DESCRIPTOR_PROPS) {
    delete rest[key];
  }
  for (const key of KEPT_ON_REMOVAL_PROPS) {
    if (rest[key] === undefined) {
      delete rest[key];
    }
  }
  return rest as DeckGLConfiguration;
}

/**
 * Returns the props that `previous` had and `next` no longer has, each set to its deck.gl
 * default. `Deck.setProps` merges into the props it already holds, so a prop that a React
 * render stops passing would otherwise keep its old value. A prop passed as `undefined` is not
 * removed: it reaches deck.gl, which falls back to the default itself (#10906).
 */
function getRemovedProps(
  previous: DeckGLConfiguration,
  next: DeckGLConfiguration
): Record<string, unknown> {
  const defaults = Deck.defaultProps as Record<string, unknown>;
  const removed: Record<string, unknown> = {};
  for (const key of Object.keys(previous)) {
    // Not `Object.hasOwn`, which Safari 15.0-15.3 lack
    if (isResetOnRemoval(key) && !Object.prototype.hasOwnProperty.call(next, key)) {
      removed[key] = defaults[key];
    }
  }
  return removed;
}

/**
 * Unmounts and cleans up a reconciler root
 *
 * Performs complete cleanup including:
 * - Unmounting React tree from the container
 * - Finalizing deck.gl instance (releases WebGL resources)
 * - Clearing internal state
 * - Removing root from registry
 *
 * Safe to call multiple times or on non-existent nodes (no-op if not found).
 *
 * Cleanup (state clearing and root removal) always completes even if finalize
 * throws, but the error is re-thrown to allow proper error handling by callers.
 *
 * @param node - Root element container to unmount
 * @throws {Error} When deck.gl finalize() fails (e.g., WebGL context errors)
 *
 * @example
 * ```typescript
 * const root = createRoot(container);
 * root.render(<MyApp />);
 *
 * // Later: cleanup with error handling
 * try {
 *   unmountAtNode(container);
 * } catch (error) {
 *   console.error('WebGL cleanup failed:', error);
 *   // Root is still removed from registry despite error
 * }
 * ```
 */
export function unmountAtNode(node: RootElement) {
  roots.get(node)?.unmount();
}

/**
 * Creates a reconciler root for deck.gl rendering
 *
 * Returns a ReconcilerRoot with methods to configure deck.gl and render React
 * elements. Calling createRoot multiple times with the same node returns the
 * existing root (idempotent).
 *
 * The returned root provides:
 * - `configure(props)` - Initialize deck.gl instance with props
 * - `render(children)` - Render React elements into deck.gl
 * - `unmount()` - Release the React tree and Deck resources
 * - `store` - Shared state store
 *
 * @param node - Root element to attach the reconciler to
 * @returns ReconcilerRoot instance with configure/render methods
 *
 * @example
 * ```typescript
 * import { createRoot } from '@deck.gl/react/reconciler';
 * import { ScatterplotLayer } from '@deck.gl/layers';
 *
 * const root = createRoot(container);
 *
 * // Configure deck.gl
 * root.configure({
 *   views: [new MapView()],
 *   initialViewState: { longitude: 0, latitude: 0, zoom: 1 }
 * });
 *
 * // Render layers
 * root.render(
 *   <deckLayer layer={new ScatterplotLayer({ id: 'points', data })} />
 * );
 * ```
 */
export function createRoot(node: RootElement, options: RootOptions = {}): ReconcilerRoot {
  const {createExternalOverlay, forwardViews} = options;
  const existing = roots.get(node);
  if (existing) {
    // Reuse must keep the same provider and cancel any pending Activity cleanup.
    assert(existing.containerInfo.createExternalOverlay === createExternalOverlay);
    return renderer.createRoot(existing.containerInfo);
  }
  return renderer.createRoot({
    element: node,
    createExternalOverlay,
    store: createStore(Boolean(createExternalOverlay), Boolean(forwardViews))
  });
}

function createDeckRoot(container: FiberRoot<Container>): ReconcilerRoot {
  log.log(3, 'DeckGL root created')();
  const {containerInfo} = container;
  const {store, createExternalOverlay} = containerInfo;

  let configured = false;
  let unmounted = false;
  // The props of the last configure, to find the ones a later configure removes.
  let previousProps: DeckGLConfiguration = {};
  // Creation-only props this root has already warned about.
  const warnedCreationOnlyProps = new Set<string>();

  /**
   * Creates the deck.gl instance on the first call, then forwards new props to it. A prop passed
   * as `undefined` goes to deck.gl as is, and deck.gl falls back to its default (#10906),
   * the same as for a prop that is left out.
   */
  function configure(props: DeckGLConfiguration) {
    log.log(4, 'DeckGL configure', props)();

    // NOTE: we want to support a "mix-mode" of sorts where a user can pass an explicit `layers` prop alongside
    // traditional usage of creating layers as JSX children.
    store.setState({
      _passedLayers: props.layers ?? [],
      _passedViews: props.views,
      _passedWidgets: props.widgets,
      _passedEffects: props.effects
    });

    if (configured) {
      const deckgl = store.getState().deckgl;
      if (deckgl) {
        // A prop-only update need not commit the JSX tree again, so reapply its last
        // committed layers, views, widgets and effects in the same order that a commit uses.
        const descriptors = prepareRootUpdate(
          containerInfo,
          containerInfo.jsxDescriptors ?? EMPTY_JSX_DESCRIPTORS
        );
        warnOnCreationOnlyChanges(previousProps, props, warnedCreationOnlyProps);
        deckgl.setProps({
          ...getRemovedProps(previousProps, props),
          ...getForwardedProps(props),
          ...descriptors
        });
      }
      previousProps = props;
      return;
    }

    previousProps = props;

    // Start deck.gl with the first committed JSX tree, as a commit would send it. A view that
    // arrived after creation would leave deck.gl drawing its default view until then, and a
    // resize in between would fail on a view state that the default view can't use.
    const {jsxDescriptors} = containerInfo;
    const initialProps = jsxDescriptors
      ? {...props, ...prepareRootUpdate(containerInfo, jsxDescriptors)}
      : props;

    const state = store.getState();
    const deckgl = createExternalOverlay
      ? createExternalOverlay(initialProps)
      : new Deck<View | View[] | null>(initialProps);

    state.setDeckGL(deckgl);
    if (!jsxDescriptors) {
      // The instance starts with the `views` prop, so removing it later must send `null`.
      containerInfo.sentViews = Boolean(props.views);
    }

    configured = true;
  }

  /**
   * Renders `children` into the root. Before the first `configure`, the render commits
   * synchronously, so `configure` can create deck.gl with its layers, views, widgets and effects.
   */
  function render(children: ReactNode) {
    if (configured) {
      container.render(children);
    } else {
      container.renderSync(children);
    }
  }

  function unmount() {
    if (unmounted) {
      return;
    }
    // The adapter owns finalization and may be called again through a stale root handle.
    unmounted = true;
    log.log(3, 'DeckGL root unmounted')();
    try {
      // React effects and overlay detach callbacks need a live Deck.
      container.unmount();
    } finally {
      // The shared renderer skips the empty commit during root teardown.
      containerInfo.htmlRoots?.forEach(root => root.unmount());
      containerInfo.htmlRoots = undefined;
      const state = store.getState();
      try {
        state.deckgl?.finalize();
      } finally {
        state.setDeckGL(null);
      }
    }
  }

  return {
    ...container,
    configure,
    isExternalOverlay: Boolean(createExternalOverlay),
    render,
    store,
    unmount
  };
}
