// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Package version injected by the deck.gl build. */
declare const __VERSION__: string | undefined;

/**
 * The _model_module_version/_view_module_version this package implements.
 *
 * The html widget manager assumes that this is the same as the npm package
 * version number.
 */
export const MODULE_VERSION =
  typeof __VERSION__ === 'undefined' ? 'untranspiled source' : __VERSION__;
/** Module identifier registered with the Jupyter widget manager. */
export const MODULE_NAME = '@deck.gl/jupyter-widget';
