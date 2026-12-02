// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {isValidElement, useRef, type ReactElement, type ReactNode} from 'react';
import type {ContextBridge} from 'its-fine';
import type {Widget, _WidgetContent as WidgetContent} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {
  mountReactContent,
  useOptionalContextBridge,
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
  node: ReactNode;
  mounted: Set<MountedReactContent>;
  mount: (container: HTMLElement) => () => void;
};

/**
 * Creates a slot whose mount function stays the same across renders, so a widget doesn't remount
 * its content on every React render.
 */
function createSlot(getBridge: () => ContextBridge, node: ReactNode): Slot {
  const slot: Slot = {
    node,
    mounted: new Set(),
    mount: container => {
      const content = mountReactContent(container, slot.node, getBridge());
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
  const bridge = useRef(Bridge);
  bridge.current = Bridge;
  const slots = useRef(new Map<string, Slot>());

  const result: Record<string, unknown> = {...(props as Record<string, unknown>)};
  for (const [key, value] of Object.entries(props)) {
    if (isValidElement(value)) {
      let slot = slots.current.get(key);
      if (!slot) {
        slot = createSlot(() => bridge.current, value);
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

  return result as PropsT;
}

/** Renders a custom widget's UI from the widget deck.gl keeps. */
export type WidgetRenderFunction<WidgetT extends Widget<any, any>> = (args: {
  widget: WidgetT;
  props: WidgetT['props'];
}) => ReactNode;

/** The React side of one widget component: how to render, and the roots it has mounted. */
type WidgetRenderer = {
  render: WidgetRenderFunction<Widget<any, any>>;
  getBridge: () => ContextBridge;
  mounted: Map<Widget<any, any>, MountedReactContent>;
};

/** The renderer of each widget created by a component, set right after the widget is built. */
const widgetRenderers = new WeakMap<Widget<any, any>, WidgetRenderer>();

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
  abstract class ReactRenderedWidget extends Base {
    onRenderHTML(rootElement: HTMLElement): void {
      const renderer = widgetRenderers.get(this);
      if (!renderer) {
        // Built outside a component: the class renders itself
        (Base.prototype as Widget<any, any>).onRenderHTML.call(this, rootElement);
        return;
      }
      const node = renderer.render({widget: this, props: this.props});
      const mounted = renderer.mounted.get(this);
      if (mounted) {
        mounted.update(node);
      } else {
        renderer.mounted.set(this, mountReactContent(rootElement, node, renderer.getBridge()));
      }
    }

    onRemove(): void {
      const renderer = widgetRenderers.get(this);
      renderer?.mounted.get(this)?.unmount();
      renderer?.mounted.delete(this);
      super.onRemove();
    }
  }
  Object.defineProperty(ReactRenderedWidget, 'name', {value: Base.name});
  return ReactRenderedWidget as unknown as WidgetClassT;
}

/**
 * Connects the widgets a component creates to its `render` function and context. Call the
 * returned function on each new widget. Mounted UI re-renders after every component render, so
 * context changes reach it even when no widget prop changed.
 *
 * @param render Renders the widget's UI.
 * @returns A function that registers a widget.
 */
export function useWidgetRenderer(
  render: WidgetRenderFunction<Widget<any, any>>
): (widget: Widget<any, any>) => void {
  const Bridge = useOptionalContextBridge();
  const bridge = useRef(Bridge);
  bridge.current = Bridge;
  const renderer = useRef<WidgetRenderer | null>(null);
  if (!renderer.current) {
    renderer.current = {render, getBridge: () => bridge.current, mounted: new Map()};
  }
  renderer.current.render = render;

  useIsomorphicLayoutEffect(() => {
    const {mounted} = renderer.current!;
    for (const [widget, content] of mounted) {
      content.update(renderer.current!.render({widget, props: widget.props}));
    }
  });

  const current = renderer.current;
  return widget => {
    widgetRenderers.set(widget, current);
  };
}
