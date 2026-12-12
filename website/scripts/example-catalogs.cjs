// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

const exampleCatalogs = [{id: 'examples', route: 'examples', label: 'Examples'}];

if (process.env.NODE_ENV === 'development') {
  exampleCatalogs.push({id: 'examples-v10', route: 'test/apps/examples-v10'});
}

module.exports = exampleCatalogs;
