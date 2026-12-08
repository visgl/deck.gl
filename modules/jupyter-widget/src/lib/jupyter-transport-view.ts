// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import * as widgets from '@jupyter-widgets/base';
import JupyterTransport from './jupyter-transport';

const DOMWidgetView = widgets && widgets.DOMWidgetView;

/** View constructor when a Jupyter widget manager is available. */
let JupyterTransportView: typeof widgets.DOMWidgetView | null = null;
if (DOMWidgetView) {
  class View extends DOMWidgetView {
    /** Active notebook transport, cleared when the view is removed. */
    declare transport: JupyterTransport | null;

    initialize(...args: Parameters<widgets.DOMWidgetView['initialize']>) {
      this.listenTo(this.model, 'destroy', this.remove);

      // TODO - is there any variable information on the model we can use to
      // give an interesting name or id to this instance?
      this.transport = new JupyterTransport();

      // Expose Jupyter internals to enable work-arounds
      this.transport.jupyterModel = this.model;
      this.transport.jupyterView = this;
      this.transport._initialize();
      super.initialize(...args);
    }

    remove() {
      if (this.transport) {
        this.transport._finalize();
        this.transport.jupyterModel = null;
        this.transport.jupyterView = null;
        this.transport = null;
      }
    }

    render() {
      super.render();

      this.model.on('change:json_input', this.onJsonChanged.bind(this));
      this.model.on('change:data_buffer', this.onDataBufferChanged.bind(this));

      this.onDataBufferChanged();
    }

    onJsonChanged() {
      const json = JSON.parse(this.model.get('json_input'));
      this.transport!._messageReceived({type: 'json', json});
    }

    onDataBufferChanged() {
      const json = this.model.get('json_input');
      const dataBuffer = this.model.get('data_buffer');

      if (json && dataBuffer) {
        this.transport!._messageReceived({
          type: 'json-with-binary',
          json,
          binary: dataBuffer
        });
      } else {
        this.transport!._messageReceived({type: 'json', json});
      }
    }
  }
  JupyterTransportView = View;
}

export default JupyterTransportView;
