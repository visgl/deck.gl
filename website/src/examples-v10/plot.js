// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'v10-website-examples/plot/app';
import {_memoize as memoize} from '@deck.gl/core';

import {makeExample} from '../components';
import {compilePlotEquation} from '../components/compile-plot-equation';

/** Reuses the compiled formula until the equation changes. */
const evaluateEquation = memoize(({value}) => compilePlotEquation(value));

/** Connects the Arrow plot example to the website controls. */
class PlotDemo extends Component {
  /** Title shown above the example controls. */
  static title = '3D Surface Explorer';

  /** Source directory for this Arrow example. */
  static code = `${GITHUB_TREE}/test/apps/examples-v10/website/plot`;

  /** Interactive controls and their initial values. */
  static parameters = {
    equation: {displayName: 'Z = f(x, y)', type: 'text', value: 'sin(pow(x, 2) + pow(y, 2)) * x / 3.14'},
    resolution: {
      displayName: 'Resolution',
      type: 'range',
      value: 200,
      step: 10,
      min: 10,
      max: 1000
    },
    showAxis: {displayName: 'Grid', type: 'checkbox', value: true}
  };

  /** Renders the description, legend, and data summary. */
  static renderInfo(meta) {
    return (
      <div>
        <p>Use <code>pow(x, 2)</code> for powers.</p>
        <p>Hover on the plot to see the values</p>
      </div>
    );
  }

  constructor(props) {
    super(props);

    this.state = {
      equation: {}
    };
  }

  /** Renders the Arrow demo with the current controls and data. */
  render() {
    /** Provides params: resolution, show axis, equation for the example. */
    const {
      params: {resolution, showAxis, equation}
    } = this.props;

    /** Provides evaluated equation for the example. */
    const evaluatedEquation = evaluateEquation(equation);

    return (
      <App
        equation={evaluatedEquation}
        resolution={resolution.value}
        showAxis={showAxis.value}
      />
    );
  }
}

export default makeExample(PlotDemo);
