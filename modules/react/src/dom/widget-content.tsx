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
 * Replaces React elements in a widget's props with stable mount functions, and adds a `_render`
 * mount function when `render` is given. Content updates go to the mounted roots after each render.
 *
 * @param props The widget component's props.
 * @param render Renders the widget's whole UI from the live widget and the props.
 * @returns Props for the widget class.
 */
export function useWidgetContentProps<PropsT extends object>(
  props: PropsT,
  render?: (args: {widget: Widget<any, any>; props: PropsT}) => ReactNode
): PropsT {
  const Bridge = useOptionalContextBridge();
  const bridge = useRef(Bridge);
  bridge.current = Bridge;
  const slots = useRef(new Map<string, Slot>());
  const liveWidget = useRef<Widget<any, any> | null>(null);
  const renderMount = useRef<
    ((container: HTMLElement, widget: Widget<any, any>) => () => void) | null
  >(null);
  const latestProps = useRef(props);
  latestProps.current = props;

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

  if (render) {
    let slot = slots.current.get('_render');
    if (!slot) {
      slot = createSlot(() => bridge.current, null);
      slots.current.set('_render', slot);
    }
    if (liveWidget.current) {
      slot.node = render({widget: liveWidget.current, props});
    }
    if (!renderMount.current) {
      const renderSlot = slot;
      // The widget passes itself, the instance deck.gl keeps, when it renders
      renderMount.current = (container, widget) => {
        liveWidget.current = widget;
        renderSlot.node = render({widget, props: latestProps.current});
        return renderSlot.mount(container);
      };
    }
    result._render = renderMount.current;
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
