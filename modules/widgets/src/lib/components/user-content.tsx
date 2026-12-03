// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
import type {JSX} from 'preact';
import {useEffect, useRef} from 'preact/hooks';
import type {_WidgetContent as WidgetContent} from '@deck.gl/core';

/**
 * Props of user-supplied content: a div's attributes, and the content as `text`, `html`,
 * `element` or `content`. `content` replaces the HTML attribute of that name, which a div doesn't
 * use.
 */
export type UserContentProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, 'content'> & {
  text?: string;
  html?: string;
  element?: HTMLElement | null;
  /** Experimental. Replaces `text`, `html` and `element`. */
  content?: WidgetContent | null;
};

/** Renders user-supplied content in a div: text, HTML, an element or a mount function. */
export const UserContent = ({content, ...props}: UserContentProps) => {
  // Each new content gets a fresh container, so nothing the previous content left behind stays
  const generation = useRef({content, key: 0});
  if (generation.current.content !== content) {
    generation.current = {content, key: generation.current.key + 1};
  }
  if (typeof content === 'string') {
    return <StaticContent {...props} text={content} html={undefined} element={null} />;
  }
  if (content instanceof HTMLElement) {
    return <StaticContent {...props} text={undefined} html={undefined} element={content} />;
  }
  if (typeof content === 'function') {
    return <MountedContent key={generation.current.key} {...props} mount={content} />;
  }
  return <StaticContent {...props} />;
};

/** Renders `text`, `html` or `element` in a div. */
const StaticContent = ({text, html, element, ...props}: Omit<UserContentProps, 'content'>) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current && element) {
      containerRef.current.append(element);
    }
    return () => {
      element?.remove();
    };
  }, [element]);

  return (
    <div ref={containerRef} {...props} dangerouslySetInnerHTML={html ? {__html: html} : undefined}>
      {text}
    </div>
  );
};

/** Calls a mount function with its container, and its cleanup on unmount. */
const MountedContent = ({
  mount,
  text,
  html,
  element,
  ...props
}: Omit<UserContentProps, 'content'> & {
  mount: (container: HTMLElement) => void | (() => void);
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cleanup = mount(containerRef.current!);
    return () => cleanup?.();
  }, [mount]);

  return <div ref={containerRef} {...props} />;
};
