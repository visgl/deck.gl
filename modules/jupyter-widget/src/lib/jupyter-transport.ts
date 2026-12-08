// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Jupyter Widget based Transport implementation

import type {DOMWidgetView, WidgetModel} from '@jupyter-widgets/base';
import {Transport} from '@deck.gl/json';

/**
 * A Transport subclass for communicating with Jupyter kernels
 * via the Jupyter Widget API.
 */
export default class JupyterTransport extends Transport {
  /** Model and view attached by the Jupyter widget lifecycle. */
  jupyterModel: WidgetModel | null;
  /** View that owns the widget’s DOM element. */
  jupyterView: DOMWidgetView | null;

  constructor() {
    super('Jupyter Transport (JavaScript <=> Jupyter Kernel)');
    this.jupyterModel = null; // Set manually by the Jupyter Widget View
    this.jupyterView = null; // Set manually by the Jupyter Widget View
  }

  getRootDOMElement() {
    return this.jupyterView!.el;
  }

  /**
   * back-channel messaging for event handling etc
   */
  sendJSONMessage(type?: string, data?: unknown) {
    const string = Transport._stringifyJSONSafe({type, data});
    this.jupyterModel!.send(string, {});
  }
}
