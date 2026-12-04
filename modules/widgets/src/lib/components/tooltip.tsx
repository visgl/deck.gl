// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ComponentChildren} from 'preact';
import {useRef, useState, useEffect, useCallback} from 'preact/hooks';
import {autoUpdate, computePosition, flip, shift, offset, type Placement} from '@floating-ui/dom';

export type TooltipProps = {
  /** Tooltip content: a string or Preact children. */
  content: string | ComponentChildren;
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
      // Use the element itself, not a copy, so its event listeners and any React root keep working
      if (el && content instanceof HTMLElement) {
        el.replaceChildren(content);
      }
    },
    [content]
  );

  const renderContent = () => {
    if (content instanceof HTMLElement) {
      // The key makes Preact replace this container, with the element in it, when the content changes
      return <div key="element" ref={htmlRef} />;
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
