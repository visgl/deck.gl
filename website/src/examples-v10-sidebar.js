// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * Creating a sidebar enables you to:
 - create an ordered group of docs
 - render a sidebar for each doc of that group
 - provide next/previous navigation

 The sidebars can be generated from the filesystem, or explicitly defined here.

 Create as many sidebars as you want.
 */
const v10Sections = require('./examples-v10/v10/examples.json');

const sidebars = {
  examplesSidebar: [
    {
      type: 'doc',
      label: 'Overview',
      id: 'index'
    },
    {
      type: 'category',
      label: 'Layers',
      items: [
        'arc-layer',
        'bitmap-layer',
        'geojson-layer-polygons',
        'geojson-layer-paths',
        'icon-layer',
        'scenegraph-layer',
        // 'simple-mesh-layer',
        'tile-layer',
        'tile-layer-non-geospatial',
      ]
    },
    {
      type: 'category',
      label: 'Proposals',
      items: [
        'shared-tile-2d-layer',
        ...v10Sections.map(({label, examples}) => ({
          type: 'category',
          label,
          items: examples.map(({id}) => `v10/${id}`)
        }))
      ]
    },
    {
      type: 'category',
      label: 'Integrations',
      items: ['maplibre']
    },
    {
      type: 'category',
      label: 'Views',
      items: ['multi-view', 'globe-view']
    },
    {
      type: 'category',
      label: 'Extensions',
      items: [
        'data-filter-extension',
      ]
    },
    {
      type: 'category',
      label: 'Declarative',
      items: [
        {
          type: 'link',
          label: 'Playground',
          href: `/playground`
        },
        {
          type: 'link',
          label: 'pydeck',
          href: `/pydeck`
        }
      ]
    }
  ]
};

module.exports = sidebars;
