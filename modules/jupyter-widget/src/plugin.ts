// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * Plugin boilerplate required for JupyterLab
 * See:
 * https://github.com/jupyter-widgets/widget-ts-cookiecutter/blob/51e9fed8687e3b9cf1ed2fd307b7675e864f89ae/%7B%7Bcookiecutter.github_project_name%7D%7D/src/plugin.ts
 */
import {IJupyterWidgetRegistry} from '@jupyter-widgets/base';
import * as widgetExports from './index.js';

const EXTENSION_ID = '@deck.gl/jupyter-widget:plugin';

const widgetPlugin = {
  id: EXTENSION_ID,
  requires: [IJupyterWidgetRegistry],
  activate: activateWidgetExtension,
  autoStart: true
};

export default widgetPlugin;

/** Registers the widget model and view with JupyterLab under the package version. */
function activateWidgetExtension(
  _app: unknown,
  registry: {
    registerWidget(widget: {name: string; version: string; exports: typeof widgetExports}): void;
  }
) {
  registry.registerWidget({
    name: widgetExports.MODULE_NAME,
    version: widgetExports.MODULE_VERSION,
    exports: widgetExports
  });
}
