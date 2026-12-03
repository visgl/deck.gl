// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {isValidElement, useEffect, useMemo, useRef, type ReactNode} from 'react';
import type {ContextBridge} from 'its-fine';
import type {Widget} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {
  mountReactContent,
  useOptionalContextBridge,
  useRethrowContentError,
  type MountedReactContent
} from './mount-react-content';

/** Renders a custom widget's UI from the widget deck.gl keeps. */
export type WidgetRenderFunction<WidgetT extends Widget<any, any>> = (args: {
  /** The widget instance deck.gl keeps, whose methods the UI can call. */
  widget: WidgetT;
  /** The widget's props, with defaults filled in. */
  props: WidgetT['props'];
}) => ReactNode;

/** The React side of one widget component: how to render, and the widgets it has mounted. */
export type WidgetRenderer = {
  /** The component's `render` option. */
  render: WidgetRenderFunction<Widget<any, any>>;
  /** Returns the context bridge of the component's current render. */
  getBridge: () => ContextBridge;
  /** Rethrows a render error from the component, so the app's error boundary gets it. */
  onError: (error: unknown) => void;
  /** The React root mounted in each widget's root element. */
  mounted: Map<Widget<any, any>, MountedReactContent>;
  /** Unique per component, so a widget that another component takes over gets a fresh tree. */
  key: string;
};

/** Counts renderers, to give each a unique key. */
let rendererCount = 0;

/**
 * The prop key that carries a widget's renderer. A symbol, so it is not one of the widget's
 * documented props, but `setProps` copies it: when deck.gl keeps an earlier widget of the same
 * type and id, it receives the renderer of the component that rendered last. Registered with
 * `Symbol.for`, so it stays the same key even if this module is loaded more than once.
 */
export const WIDGET_RENDERER: unique symbol = Symbol.for('deck.gl React widget renderer');

/** The renderer each widget's React UI is mounted with. */
const mountedWith = new WeakMap<Widget<any, any>, WidgetRenderer>();

/**
 * Renders a widget's UI, passing an error to the component that rendered the widget, so the
 * app's error boundary gets it instead of the deck.gl code that called `onRenderHTML`.
 * @returns The UI, or `undefined` after an error.
 */
function renderWidgetUI(renderer: WidgetRenderer, widget: Widget<any, any>): ReactNode | undefined {
  try {
    return renderer.render({widget, props: widget.props});
  } catch (error) {
    renderer.onError(error);
    return undefined;
  }
}

/**
 * The widget type of a class's React-rendered subclasses. `WidgetManager` reuses an earlier
 * widget only when the new one has the same type, the class default id, so a different type
 * makes it replace the widget when an app switches between a plain component and one with
 * `render`, instead of keeping the instance that renders the other way.
 * @param defaultId The class default id.
 * @returns The type of its React-rendered subclasses.
 */
function getRenderedWidgetType(defaultId: string | undefined): string {
  return `${defaultId ?? 'widget'}-react-rendered`;
}

/** Unmounts a widget's React UI, if it has one. */
function unmountWidgetUI(widget: Widget<any, any>): void {
  const renderer = mountedWith.get(widget);
  renderer?.mounted.get(widget)?.unmount();
  renderer?.mounted.delete(widget);
  mountedWith.delete(widget);
}

/**
 * Makes a subclass of a custom widget class whose UI React renders into the widget's root
 * element. No change to the class or to core is needed: `onRenderHTML` mounts the React root on
 * its first call and re-renders it after every `setProps`, and `onRemove` unmounts it.
 *
 * @param WidgetClass The custom widget class.
 * @returns The subclass. Make it once per component, so deck.gl keeps reusing its instances.
 */
export function createReactRenderedWidgetClass<WidgetClassT>(
  WidgetClass: WidgetClassT
): WidgetClassT {
  const Base = WidgetClass as unknown as abstract new (...args: any[]) => Widget<any, any>;
  // Abstract only for TypeScript: `WidgetClass` is concrete, and implements `placement`,
  // `className` and `onRenderHTML`
  const baseDefaults = (Base as unknown as {defaultProps?: {id?: string}}).defaultProps;
  /** `WidgetClass` with its UI rendered by React from the renderer in its props. */
  abstract class ReactRenderedWidget extends Base {
    /** The class defaults, with a default id that gives these widgets their own type. */
    static defaultProps = {...baseDefaults, id: getRenderedWidgetType(baseDefaults?.id)};

    /**
     * Without an `id` prop, gives the widget the class's default id, not the type's. It stays a
     * default, on the props' prototype, so `@deck.gl/react` still builds a unique id for each
     * widget from its place in the tree.
     * @param props The widget's props.
     */
    constructor(...args: any[]) {
      super(...args);
      const defaultId = baseDefaults?.id;
      if (defaultId && !Object.prototype.hasOwnProperty.call(this.props, 'id')) {
        this.props = Object.assign(Object.create({id: defaultId}), this.props);
        this.id = defaultId;
      }
    }

    /**
     * Renders the widget's UI with React in place of the class's own `onRenderHTML`: mounts a
     * React root in `rootElement` on the first call and re-renders it on later ones, which follow
     * every `setProps`. Without a renderer, as when the class is used outside a component, the
     * class renders itself.
     * @param rootElement The root element the base class created for this widget.
     */
    onRenderHTML(rootElement: HTMLElement): void {
      const renderer = (this.props as {[WIDGET_RENDERER]?: WidgetRenderer})[WIDGET_RENDERER];
      if (!renderer) {
        // Built outside a component: the class renders itself
        (Base.prototype as Widget<any, any>).onRenderHTML.call(this, rootElement);
        return;
      }
      if (mountedWith.get(this) !== renderer) {
        // Another component now renders this widget, with its own UI and context
        unmountWidgetUI(this);
      }
      const node = renderWidgetUI(renderer, this);
      const mounted = renderer.mounted.get(this);
      if (mounted) {
        mounted.update(node);
      } else {
        renderer.mounted.set(
          this,
          mountReactContent(rootElement, node, renderer.getBridge(), renderer.onError, renderer.key)
        );
        mountedWith.set(this, renderer);
      }
    }

    /** Unmounts the widget's React UI, then runs the class's own `onRemove`. */
    onRemove(): void {
      unmountWidgetUI(this);
      super.onRemove();
    }
  }
  Object.defineProperty(ReactRenderedWidget, 'name', {value: Base.name});
  return ReactRenderedWidget as unknown as WidgetClassT;
}

/**
 * Returns the renderer of a widget component, to pass to its widgets as the `WIDGET_RENDERER`
 * prop. Mounted UI re-renders after every component render, so context changes reach it even
 * when no widget prop changed.
 *
 * @param render Renders the widget's UI.
 * @returns The component's renderer.
 */
export function useWidgetRenderer(render: WidgetRenderFunction<Widget<any, any>>): WidgetRenderer {
  const Bridge = useOptionalContextBridge();
  const onError = useRethrowContentError();
  const bridge = useRef(Bridge);
  bridge.current = Bridge;
  const renderer = useRef<WidgetRenderer | null>(null);
  if (!renderer.current) {
    renderer.current = {
      render,
      getBridge: () => bridge.current,
      onError,
      mounted: new Map(),
      key: `renderer-${++rendererCount}`
    };
  }
  renderer.current.render = render;

  useIsomorphicLayoutEffect(() => {
    const {mounted} = renderer.current!;
    for (const [widget, content] of mounted) {
      content.update(renderWidgetUI(renderer.current!, widget));
    }
  });

  return renderer.current;
}

/** A widget component's props, where each slot prop also takes React content. */
export type WidgetComponentProps<PropsT, SlotT extends keyof PropsT> = Omit<PropsT, SlotT> & {
  [K in SlotT]?: PropsT[K] | ReactNode;
};

/** The `$$typeof` of a portal from `createPortal`, which `isValidElement` doesn't accept. */
const REACT_PORTAL = Symbol.for('react.portal');

/**
 * Whether a value is React content: an element, a portal, a number or an iterable such as an
 * array. Strings, DOM elements and plain objects such as `{text, html}` are content the widget
 * renders itself.
 */
function isReactContent(value: unknown): value is ReactNode {
  return (
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    isValidElement(value) ||
    (value as {$$typeof?: unknown} | null)?.$$typeof === REACT_PORTAL ||
    (typeof value === 'object' &&
      value !== null &&
      typeof (value as Iterable<unknown>)[Symbol.iterator] === 'function' &&
      // Some DOM elements, such as forms and selects, are iterable too
      !(typeof Node !== 'undefined' && value instanceof Node))
  );
}

/** A named element, the React content shown in it, and its root once mounted. */
type HostEntry = {
  element: HTMLElement;
  node: ReactNode | undefined;
  root: MountedReactContent | null;
};

/** Renders React content into elements that widgets show, one React root per name. */
export type ReactElementHost = {
  /** The element for `name`, which keeps its identity until the name is released. */
  element: (name: string) => HTMLElement;
  /** Renders `node` into the element for `name`, updating its content in place. */
  render: (name: string, node: ReactNode) => HTMLElement;
  /** Unmounts the content for `name`; its next use gets a new element. */
  release: (name: string) => void;
};

/**
 * Renders React content into elements that widgets show, with the app's context. Content under the
 * same name updates in place, so its state follows React's rules: it is kept while the component
 * type is the same, and a `key` resets it. Shown content re-renders after every commit, for
 * context changes, and unmounts with the component.
 *
 * @param resetKey A value whose change releases every name, such as when the widget is replaced.
 * @returns A host that keeps its identity across renders.
 */
export function useReactElementHost(resetKey?: unknown): ReactElementHost {
  const Bridge = useOptionalContextBridge();
  const onError = useRethrowContentError();
  const bridge = useRef(Bridge);
  const lastResetKey = useRef(resetKey);
  const entries = useRef(new Map<string, HostEntry>());

  const host = useMemo<ReactElementHost>(() => {
    const getEntry = (name: string): HostEntry => {
      let entry = entries.current.get(name);
      if (!entry) {
        entry = {element: document.createElement('div'), node: undefined, root: null};
        entries.current.set(name, entry);
      }
      return entry;
    };
    const release = (name: string) => {
      entries.current.get(name)?.root?.unmount();
      entries.current.delete(name);
    };
    return {
      element: name => getEntry(name).element,
      render: (name, node) => {
        const entry = getEntry(name);
        entry.node = node;
        if (entry.root) {
          entry.root.update(node);
        } else {
          entry.root = mountReactContent(entry.element, node, bridge.current, onError);
        }
        return entry.element;
      },
      release
    };
  }, [onError]);

  useIsomorphicLayoutEffect(() => {
    bridge.current = Bridge;
    if (!Object.is(lastResetKey.current, resetKey)) {
      lastResetKey.current = resetKey;
      for (const name of [...entries.current.keys()]) {
        host.release(name);
      }
      return;
    }
    // Re-renders shown content with this commit's context, and mounts it again after an effect
    // replay, as in Strict Mode
    for (const [name, entry] of entries.current) {
      if (entry.node !== undefined) {
        host.render(name, entry.node);
      }
    }
  });

  // Keeps the entries, so an effect replay mounts their content again
  useEffect(
    () => () => {
      for (const entry of entries.current.values()) {
        entry.root?.unmount();
        entry.root = null;
      }
    },
    []
  );

  return host;
}

/**
 * Replaces React content in a widget component's slot props with an element that the content
 * renders into, one per slot. Content is rendered on commit, so a render that doesn't commit never
 * reaches a widget. A slot whose content stops being React content unmounts it.
 *
 * @param props The component's props.
 * @param slotProps The props that take content.
 * @param toProp Turns a slot's element into the prop value, such as `{element}`. The element
 *   itself by default.
 * @returns Props for the widget class.
 */
export function useWidgetContentProps<PropsT extends object>(
  props: PropsT,
  slotProps: readonly string[],
  toProp: (element: HTMLElement) => unknown = element => element
): PropsT {
  const host = useReactElementHost();
  const result = {...props} as Record<string, unknown>;
  /** This render's content per slot, rendered on commit. */
  const rendered = new Map<string, ReactNode>();
  for (const key of slotProps) {
    const node = result[key];
    if (isReactContent(node)) {
      rendered.set(key, node);
      result[key] = toProp(host.element(key));
    }
  }

  useIsomorphicLayoutEffect(() => {
    for (const key of slotProps) {
      const node = rendered.get(key);
      if (node === undefined) {
        host.release(key);
      } else {
        host.render(key, node);
      }
    }
  });

  return result as PropsT;
}

/**
 * Wraps a `getTooltip` callback whose result may be React content, or hold it as its `element`,
 * and returns one that renders the content into an element and passes that instead. The same
 * picked object keeps its element and React tree, so its content updates in place across hovers;
 * another object gets a fresh tree. Without an object, as with binary data, the layer and index
 * identify the pick. A result without React content unmounts it. Shown content re-renders after
 * every commit, for context changes. A new wrapper per `getTooltip` lets the widget refresh a shown
 * tooltip.
 *
 * @param getTooltip The component's `getTooltip` prop.
 * @param resetKey A value whose change unmounts the shown content, such as when the widget that
 *   shows it is replaced.
 * @returns A `getTooltip` for the widget or `Deck`.
 */
export function useReactTooltip<ArgsT extends [TooltipPick, ...unknown[]]>(
  getTooltip: ((...args: ArgsT) => unknown) | undefined,
  resetKey?: unknown
): ((...args: ArgsT) => unknown) | undefined {
  const Bridge = useOptionalContextBridge();
  const onError = useRethrowContentError();
  const bridge = useRef(Bridge);
  const lastResetKey = useRef(resetKey);
  /** The shown pick, the element its content renders into, and the root there. */
  const current = useRef<{
    pick: TooltipPick;
    element: HTMLElement;
    node: ReactNode;
    root: MountedReactContent;
  } | null>(null);

  useIsomorphicLayoutEffect(() => {
    bridge.current = Bridge;
    const reset = !Object.is(lastResetKey.current, resetKey);
    lastResetKey.current = resetKey;
    const entry = current.current;
    if (!entry) {
      return;
    }
    if (!getTooltip || reset) {
      // Without a callback, or with a new widget, the shown content is done
      entry.root.unmount();
      current.current = null;
      return;
    }
    entry.root.update(entry.node);
  });

  useEffect(
    () => () => {
      current.current?.root.unmount();
      current.current = null;
    },
    []
  );

  return useMemo(() => {
    if (!getTooltip) {
      return undefined;
    }
    const unmount = () => {
      current.current?.root.unmount();
      current.current = null;
    };
    return (...args: ArgsT) => {
      const result = getTooltip(...args);
      // `object && <Card />` gives `false` without a pick, which hides the tooltip as `null` does
      if (typeof result === 'boolean') {
        unmount();
        return null;
      }
      const node = getReactContent(result);
      if (node === undefined) {
        unmount();
        // `{element: show && <Card />}` hides the element, which the widget takes as `null`
        return (result as {element?: unknown} | null)?.element === false
          ? {...(result as object), element: null}
          : result;
      }
      const {object, layer, sourceLayer, index} = args[0];
      const pick = {object, layer, sourceLayer, index};
      let entry = current.current;
      if (entry && isSamePick(entry.pick, pick)) {
        entry.node = node;
        entry.root.update(node);
      } else {
        unmount();
        const element = document.createElement('div');
        entry = {
          pick,
          element,
          node,
          root: mountReactContent(element, node, bridge.current, onError)
        };
        current.current = entry;
      }
      return {...(isReactContent(result) ? null : (result as object)), element: entry.element};
    };
  }, [getTooltip, onError]);
}

/** A pick's object, layers and index. */
type TooltipPick = {
  object?: unknown;
  layer?: {id?: string} | null;
  sourceLayer?: {id?: string} | null;
  index?: number;
};

/**
 * Whether two picks are the same object, or without one, as with binary data or primitive rows,
 * the same value at the same index of the same picked layer. That is the sublayer, such as a
 * tile's, when there is one. Layers compare by id, since React apps create new layer instances on
 * every render.
 */
function isSamePick(a: TooltipPick, b: TooltipPick): boolean {
  const {object} = a;
  const byIdentity =
    (typeof object === 'object' && object !== null) || typeof object === 'function';
  const layerId = (pick: TooltipPick) => (pick.sourceLayer ?? pick.layer)?.id;
  return object === b.object && (byIdentity || (layerId(a) === layerId(b) && a.index === b.index));
}

/**
 * The React content of a `getTooltip` result: the result itself, or its `element` field. Anything
 * in `element` other than a DOM element, strings included, renders through React.
 */
function getReactContent(result: unknown): ReactNode | undefined {
  if (isReactContent(result)) {
    return result;
  }
  if (!result || typeof result !== 'object') {
    return undefined;
  }
  const element = (result as {element?: unknown}).element;
  const isDomElement = typeof Node !== 'undefined' && element instanceof Node;
  return element === null || element === undefined || element === false || isDomElement
    ? undefined
    : (element as ReactNode);
}
