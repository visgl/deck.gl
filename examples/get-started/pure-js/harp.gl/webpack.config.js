// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// NOTE: To use this example standalone (e.g. outside of deck.gl repo)
// delete the local development overrides at the bottom of this file

const webpack = require('webpack');
const {addHarpWebpackConfig} = require('@here/harp-webpack-utils/scripts/HarpWebpackConfig');

let config = {
  mode: 'development',

  // Optional: Enables reading mapbox token from environment variable
  plugins: [new webpack.EnvironmentPlugin(['HereApiKey'])]
};

config = addHarpWebpackConfig(config, {
  mainEntry: './app.ts',
  decoderEntry: './decoder.ts',
  htmlTemplate: './index.html'
});

// This line enables bundling against src in this repo rather than installed module
module.exports = config;
