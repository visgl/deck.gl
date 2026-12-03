// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ComponentChildren} from 'preact';
import {useRef, useState, useEffect, useCallback} from 'preact/hooks';
import {autoUpdate, computePosition, flip, shift, offset, type Placement} from '@floating-ui/dom';
import type {_WidgetContent as WidgetContent} from '@deck.gl/core';

export type TooltipProps = {
  /**
   * Tooltip content: a string, Preact children, an element (cloned), or a function that renders
   * into a container and returns an optional cleanup.
   */
  content: Exclude<WidgetContent, string> | string | ComponentChildren;
  /** Position relative to the trigger.
   * @default 'right'
   */
  placement?: Placement;
  /** The trigger element */
  children: ComponentChildren;
};

export const Tooltip = ({content, placement = 'right', children}: TooltipProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const delayRef = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback(() => {
    clearTimeout(delayRef.current);
    setVisible(true);
  }, []);

  const hide = useCallback(() => {
    clearTimeout(delayRef.current);
    setVisible(false);
  }, []);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    },
    [hide]
  );

  useEffect(() => {
    const tooltip = tooltipRef.current;
    const trigger = wrapperRef.current?.firstElementChild as HTMLElement | null;
    if (!visible || !tooltip || !trigger) return undefined;

    const updatePosition = () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      computePosition(trigger, tooltip, {
        placement,
        strategy: 'fixed',
        middleware: [offset(8), flip(), shift({padding: 4})]
      }).then(({x, y}) => {
        if (tooltipRef.current === tooltip) {
          Object.assign(tooltip.style, {left: `${x}px`, top: `${y}px`, opacity: '1'});
        }
      });
    };

    return autoUpdate(trigger, tooltip, updatePosition);
  }, [visible, placement]);

  useEffect(() => {
    return () => clearTimeout(delayRef.current);
  }, []);

  const htmlRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (el && content instanceof HTMLElement) {
        el.replaceChildren(content.cloneNode(true));
      }
    },
    [content]
  );

  // A mount function renders into its container while the tooltip shows
  const cleanupRef = useRef<(() => void) | void>();
  const mountRef = useCallback(
    (el: HTMLDivElement | null) => {
      cleanupRef.current?.();
      cleanupRef.current = undefined;
      if (el && typeof content === 'function') {
        cleanupRef.current = (content as (container: HTMLElement) => void | (() => void))(el);
      }
    },
    [content]
  );

  // Each new content gets a fresh container, so nothing the previous content left behind, such
  // as a cloned element or what a mount function without a cleanup added, stays visible
  const contentGeneration = useRef({content, key: 0});
  if (contentGeneration.current.content !== content) {
    contentGeneration.current = {content, key: contentGeneration.current.key + 1};
  }
  const contentKey = contentGeneration.current.key;

  const renderContent = () => {
    if (content instanceof HTMLElement) {
      return <div key={contentKey} ref={htmlRef} />;
    }
    if (typeof content === 'function') {
      return <div key={contentKey} ref={mountRef} />;
    }
    return content;
  };

  if (content === null || content === undefined || content === false || content === '') {
    return <>{children}</>;
  }

  return (
    <div
      ref={wrapperRef}
      className="deck-widget-tooltip-trigger"
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocusCapture={show}
      onBlurCapture={hide}
      onKeyDown={onKeyDown}
    >
      {children}
      {visible && (
        <div
          ref={tooltipRef}
          className="deck-widget-tooltip"
          role="tooltip"
          style={{
            position: 'fixed',
            opacity: 0,
            fontSize: '12px',
            padding: '4px 8px'
          }}
        >
          {renderContent()}
        </div>
      )}
    </div>
  );
};
