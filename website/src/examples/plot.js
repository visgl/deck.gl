// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {Component} from 'react';
import {GITHUB_TREE} from '../constants/defaults';
import App from 'website-examples/plot/app';
import {_memoize as memoize} from '@deck.gl/core';

import {makeExample} from '../components';
import {compilePlotEquation} from '../components/compile-plot-equation';

/** Reuses the compiled formula until the equation changes. */
const evaluateEquation = memoize(({value}) => compilePlotEquation(value));

class PlotDemo extends Component {
  static title = '3D Surface Explorer';

  static code = `${GITHUB_TREE}/examples/website/plot`;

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

  render() {
    const {
      params: {resolution, showAxis, equation}
    } = this.props;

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
