// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

const webpack = require('webpack');
const HtmlPlugin = require('html-webpack-plugin');

/** Compiler settings shared by the map page and its decoder worker. */
const baseConfig = {
  devtool: 'source-map',
  output: {filename: '[name].bundle.js'},
  resolve: {extensions: ['.web.ts', '.ts', '.tsx', '.webpack.js', '.web.js', '.js']},
  module: {
    rules: [{test: /\.tsx?$/, exclude: /node_modules/, loader: 'ts-loader'}]
  },
  performance: {hints: false}
};

module.exports = [
  {
    ...baseConfig,
    name: 'mapview',
    entry: {mapview: './app.ts'},
    plugins: [
      new webpack.EnvironmentPlugin(['HereApiKey']),
      new HtmlPlugin({template: './index.html'})
    ]
  },
  {
    ...baseConfig,
    name: 'decoder',
    target: 'webworker',
    entry: {decoder: './decoder.ts'}
  }
];
