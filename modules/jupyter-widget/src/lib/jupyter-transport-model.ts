// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import * as widgets from '@jupyter-widgets/base';
import {MODULE_NAME, MODULE_VERSION} from '../version';
import {deserializeMatrix} from './utils/deserialize-matrix';

const DOMWidgetModel = widgets && widgets.DOMWidgetModel;

/** Static widget metadata used by both Jupyter model defaults and the widget registry. */
type ModelConstructor = typeof widgets.DOMWidgetModel &
  Readonly<
    Record<
      | 'model_name'
      | 'model_module'
      | 'model_module_version'
      | 'view_name'
      | 'view_module'
      | 'view_module_version',
      string
    >
  >;

/** Model constructor when a Jupyter widget manager is available. */
let JupyterTransportModel: ModelConstructor | null = null;
if (DOMWidgetModel) {
  class Model extends DOMWidgetModel {
    defaults() {
      return {
        ...super.defaults(),
        _model_name: Model.model_name,
        _model_module: Model.model_module,
        _model_module_version: Model.model_module_version,
        _view_name: Model.view_name,
        _view_module: Model.view_module,
        _view_module_version: Model.view_module_version,
        custom_libraries: [],
        json_input: null,
        mapbox_key: null,
        selected_data: [],
        data_buffer: null,
        tooltip: null,
        width: '100%',
        height: 500,
        js_warning: false
      };
    }

    static get serializers() {
      return {
        ...DOMWidgetModel.serializers,
        // Add any extra serializers here
        data_buffer: {deserialize: deserializeMatrix}
      };
    }

    static get model_name() {
      return 'JupyterTransportModel';
    }
    static get model_module() {
      return MODULE_NAME;
    }
    static get model_module_version() {
      return MODULE_VERSION;
    }
    static get view_name() {
      return 'JupyterTransportView';
    }
    static get view_module() {
      return MODULE_NAME;
    }
    static get view_module_version() {
      return MODULE_VERSION;
    }
  }
  JupyterTransportModel = Model;
}

export default JupyterTransportModel;
