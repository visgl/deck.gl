// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default {
  resolve: {
    // deck.gl-leaflet's `browser` field points to a UMD build that requires the CommonJS
    // @deck.gl/core, which would bundle a second copy of deck.gl. Use its ES module build.
    mainFields: ['module', 'jsnext:main', 'jsnext']
  }
};
