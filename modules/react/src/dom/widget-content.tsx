// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {isValidElement, useEffect, useMemo, useRef, type ReactNode} from 'react';
import type {Widget} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {
  mountReactContent,
  useOptionalContextBridge,
  useRethrowContentError,
  type MountedReactContent
} from '@vis.gl/react-fiber';

type ContextBridge = ReturnType<typeof useOptionalContextBridge>;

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

/**
 * React content that a widget can show: any React node except a promise. Widgets show content as
 * soon as they get it, so they can't wait for a promise to resolve.
 */
export type ReactContent = Exclude<ReactNode, Promise<unknown>>;

/** A widget component's props, where each slot prop also takes React content. */
export type WidgetComponentProps<PropsT, SlotT extends keyof PropsT> = Omit<PropsT, SlotT> & {
  [K in SlotT]?: PropsT[K] | ReactContent;
};

/** The `$$typeof` of a portal from `createPortal`. `isValidElement` returns false for portals. */
const REACT_PORTAL = Symbol.for('react.portal');

/**
 * Whether a value is React content: an element, a portal, a number, or an iterable such as an
 * array. Strings, DOM elements and plain objects such as `{text, html}` are not, because the widget
 * renders those itself.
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
      // Some DOM elements, such as forms and selects, are also iterable
      !(typeof Node !== 'undefined' && value instanceof Node))
  );
}

/** An element, the React content rendered into it, and the React root once it is mounted. */
type HostEntry = {
  element: HTMLElement;
  node: ReactNode | undefined;
  root: MountedReactContent | null;
  /** Goes up on each reset, so content mounted afterwards starts with fresh state. */
  generation: number;
};

/** Renders React content into elements that widgets show. Each name has its own React root. */
export type ReactElementHost = {
  /** Returns the element for `name`. It stays the same element until the name is released. */
  element: (name: string) => HTMLElement;
  /** Renders `node` into the element for `name`, updating any content already there. */
  render: (name: string, node: ReactNode) => HTMLElement;
  /** Unmounts the content for `name`. The next use of the name gets a new element. */
  release: (name: string) => void;
};

/**
 * Renders React content into elements that widgets show, with the app's context. Content under the
 * same name is updated in place, so React's usual rules apply to its state: the state is kept while
 * the component type stays the same, and a `key` resets it. Content that is showing re-renders
 * after every commit, so it picks up context changes, and it unmounts with the component.
 *
 * @param resetKey When this value changes, all content is unmounted, for example when the widget
 *   is replaced. The elements stay the same, and content rendered afterwards starts fresh.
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
        entry = {
          element: document.createElement('div'),
          node: undefined,
          root: null,
          generation: 0
        };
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
          entry.root = mountReactContent(
            entry.element,
            node,
            bridge.current,
            onError,
            String(entry.generation)
          );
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
      // Widgets may already hold the elements, so keep them and only unmount the content
      for (const entry of entries.current.values()) {
        entry.root?.unmount();
        entry.root = null;
        entry.node = undefined;
        entry.generation++;
      }
      return;
    }
    // Re-render content that is showing, so it gets this commit's context. This also mounts it
    // again after Strict Mode runs the effects twice
    for (const [name, entry] of entries.current) {
      if (entry.node !== undefined) {
        host.render(name, entry.node);
      }
    }
  });

  // Keep the entries, so that if Strict Mode runs the effects again, the content is mounted again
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
 * Replaces React content in a widget component's slot props with an element, one per slot, and
 * renders the content into it. Rendering happens on commit, so a render that React throws away
 * never reaches a widget. When a slot no longer holds React content, its content is unmounted.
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
  /** The React content of each slot in this render, rendered on commit. */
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

/** The name the host uses for tooltip content. */
const TOOLTIP = 'tooltip';

/**
 * Wraps a `getTooltip` callback that can return React content, either as the result or in its
 * `element` field. The wrapper renders that content into an element and returns the element
 * instead. The content is updated in place between hovers, so give it a `key`, such as the
 * object's id, to reset its state. When the callback returns no React content, the old content is
 * unmounted. Each new `getTooltip` gets a new wrapper, so the widget can tell it changed.
 *
 * @param getTooltip The component's `getTooltip` prop.
 * @param resetKey A value whose change unmounts the shown content, such as when the widget that
 *   shows it is replaced.
 * @returns A `getTooltip` for the widget or `Deck`.
 */
export function useReactTooltip<ArgsT extends unknown[]>(
  getTooltip: ((...args: ArgsT) => unknown) | undefined,
  resetKey?: unknown
): ((...args: ArgsT) => unknown) | undefined {
  const host = useReactElementHost(resetKey);

  useIsomorphicLayoutEffect(() => {
    if (!getTooltip) {
      // With no callback, the widget won't ask for content again, so remove what is showing
      host.release(TOOLTIP);
    }
  });

  return useMemo(() => {
    if (!getTooltip) {
      return undefined;
    }
    return (...args: ArgsT) => {
      const result = getTooltip(...args);
      // `object && <Card />` returns `false` when nothing is picked. Treat it like `null`.
      if (typeof result === 'boolean') {
        host.release(TOOLTIP);
        return null;
      }
      const node = getReactContent(result);
      if (node === undefined) {
        host.release(TOOLTIP);
        // `{element: show && <Card />}` can set `element` to `false`. Pass `null` to the widget.
        return (result as {element?: unknown} | null)?.element === false
          ? {...(result as object), element: null}
          : result;
      }
      const element = host.render(TOOLTIP, node);
      return {...(isReactContent(result) ? null : (result as object)), element};
    };
  }, [getTooltip, host]);
}

/**
 * Returns the React content in a `getTooltip` result: either the result itself or its `element`
 * field. Anything in `element` that isn't a DOM element, including a string, is rendered by React.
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
