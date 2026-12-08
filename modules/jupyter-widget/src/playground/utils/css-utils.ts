// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
export function loadCSS(url: string) {
  if (document.querySelector(`link[rel="stylesheet"][href="${url}"]`)) {
    return;
  }
  const link = document.createElement('link');
  link.type = 'text/css';
  link.rel = 'stylesheet';
  link.href = url;
  document.getElementsByTagName('head')[0].appendChild(link);
}

export function createContainer(width: string | number, height: number) {
  const container = document.createElement('div');
  container.style.width = Number.isFinite(width) ? `${width}px` : String(width);
  container.style.height = `${height}px`;
  container.style.position = 'relative';
  return container;
}
