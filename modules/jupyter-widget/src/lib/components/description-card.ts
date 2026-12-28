// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */

import {BOX_STYLE} from './component-css';

class DescriptionCard {
  /** Container removed when the card is dismissed. */
  readonly el: HTMLDivElement;
  /** Cleared when the card is removed. */
  declare description?: string | null;

  constructor({container, props}: {container: HTMLElement; props: {description?: string}}) {
    const {description} = props;

    const div = document.createElement('div');
    div.className = 'deck-json-description-box';
    Object.assign(div.style, BOX_STYLE);
    this.el = div;

    const textContainer = document.createElement('div');
    textContainer.innerHTML = description!;

    div.appendChild(textContainer);
    container.append(div);
  }

  remove() {
    this.el.remove();
    this.description = null;
  }

  static get stringName() {
    // name within JSON
    return 'description';
  }
}

export default DescriptionCard;
