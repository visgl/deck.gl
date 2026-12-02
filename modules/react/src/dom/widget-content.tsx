// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {isValidElement, useEffect, useRef, type ReactElement, type ReactNode} from 'react';
import type {ContextBridge} from 'its-fine';
import type {Widget, _WidgetContent as WidgetContent} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {
  mountReactContent,
  useOptionalContextBridge,
  useRethrowContentError,
  type MountedReactContent
} from './mount-react-content';

/** A mount function that takes a container, as `_WidgetContent` does. */
type MountFunction = Extract<WidgetContent, (container: HTMLElement) => unknown>;

/**
 * The props of a widget component: a prop that accepts a mount function also accepts a React
 * element, which the component renders into the widget's container.
 */
export type WidgetComponentProps<PropsT> = {
  [K in keyof PropsT]:
    | PropsT[K]
    | ([Extract<PropsT[K], MountFunction>] extends [never] ? never : ReactElement);
};

/** One React content slot: the latest content and the containers it is mounted in. */
type Slot = {
  /** The latest content the component passed. */
  node: ReactNode;
  /** The React roots this slot's content is mounted in, one per container. */
  mounted: Set<MountedReactContent>;
  /** The stable mount function the widget receives in place of the React element. */
  mount: (container: HTMLElement) => () => void;
};

/**
 * Creates a slot whose mount function stays the same across renders, so a widget doesn't remount
 * its content on every React render.
 */
function createSlot(
  getBridge: () => ContextBridge,
  node: ReactNode,
  onError: (error: unknown) => void
): Slot {
  const slot: Slot = {
    node,
    mounted: new Set(),
    mount: container => {
      const content = mountReactContent(container, slot.node, getBridge(), onError);
      slot.mounted.add(content);
      return () => {
        slot.mounted.delete(content);
        content.unmount();
      };
    }
  };
  return slot;
}

/**
 * Replaces React elements in a widget's props with stable mount functions. Content updates go to
 * the mounted roots after each render.
 *
 * @param props The widget component's props.
 * @returns Props for the widget class.
 */
export function useWidgetContentProps<PropsT extends object>(props: PropsT): PropsT {
  const Bridge = useOptionalContextBridge();
  const onError = useRethrowContentError();
  const bridge = useRef(Bridge);
  bridge.current = Bridge;
  const slots = useRef(new Map<string, Slot>());

  const result: Record<string, unknown> = {...(props as Record<string, unknown>)};
  for (const [key, value] of Object.entries(props)) {
    if (isValidElement(value)) {
      let slot = slots.current.get(key);
      if (!slot) {
        slot = createSlot(() => bridge.current, value, onError);
        slots.current.set(key, slot);
      }
      slot.node = value;
      result[key] = slot.mount;
    }
  }

  useIsomorphicLayoutEffect(() => {
    for (const slot of slots.current.values()) {
      for (const mounted of slot.mounted) {
        mounted.update(slot.node);
      }
    }
  });

  // Content still mounted when the component goes away, such as an open tooltip, is unmounted
  useEffect(
    () => () => {
      for (const slot of slots.current.values()) {
        for (const mounted of slot.mounted) {
          mounted.unmount();
        }
        slot.mounted.clear();
      }
    },
    []
  );

  return result as PropsT;
}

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
 * type and id, it receives the renderer of the component that rendered last.
 */
export const WIDGET_RENDERER: unique symbol = Symbol('deck.gl React widget renderer');

/** The renderer each widget's React UI is mounted with. */
const mountedWith = new WeakMap<Widget<any, any>, WidgetRenderer>();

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
  /** `WidgetClass` with its UI rendered by React from the renderer in its props. */
  abstract class ReactRenderedWidget extends Base {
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
      const node = renderer.render({widget: this, props: this.props});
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
      content.update(renderer.current!.render({widget, props: widget.props}));
    }
  });

  return renderer.current;
}
