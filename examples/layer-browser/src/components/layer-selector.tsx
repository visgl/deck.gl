// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {PureComponent} from 'react';
import LayerControls from './layer-controls';
import PropTypes from 'prop-types';

const propTypes = {
  examples: PropTypes.object,
  activeExamples: PropTypes.object,
  onToggleLayer: PropTypes.func.isRequired,
  onUpdateLayer: PropTypes.func.isRequired
};

/** Props accepted by the layer property editor. */
type Controls = React.ComponentProps<typeof LayerControls>;
/** Layer and property metadata needed to display an example’s controls. */
type Example = Pick<Controls, 'layer' | 'propTypes'>;
/** Layer examples grouped by category and display name. */
type Categories = Record<string, Record<string, Example>>;
/** Example categories, active settings and callbacks for the layer selector. */
type SelectorProps = {
  examples: Categories;
  activeExamples: Record<string, Controls['settings'] | boolean>;
  onToggleLayer: (name: string, example: Example) => void;
  onUpdateLayer: (name: string, settings: Controls['settings']) => void;
};

export default class LayerSelector extends PureComponent<SelectorProps> {
  /** Runtime validators for the component props. */
  static propTypes = propTypes;
  _renderExampleButton(exampleName: string, example: Example) {
    const {activeExamples} = this.props;

    const settings = activeExamples[exampleName];

    return (
      <div key={exampleName}>
        <div className="checkbox">
          <input
            type="checkbox"
            id={exampleName}
            checked={Boolean(settings)}
            onChange={() => this.props.onToggleLayer(exampleName, example)}
          />
          <label htmlFor={exampleName}>
            <span>{exampleName}</span>
          </label>
        </div>

        {settings && (
          <LayerControls
            settings={typeof settings === 'object' ? settings : {}}
            layer={example.layer}
            propTypes={example.propTypes}
            onChange={this.props.onUpdateLayer.bind(this, exampleName)}
          />
        )}
      </div>
    );
  }

  _renderExampleCategories(examples: Categories) {
    return Object.keys(examples).map(categoryName => {
      const category = examples[categoryName];
      return (
        <div key={categoryName}>
          <h4>{categoryName}</h4>
          {Object.keys(category).map(exampleName =>
            this._renderExampleButton(exampleName, category[exampleName])
          )}
        </div>
      );
    });
  }

  render() {
    return (
      <div className="layer-selector">{this._renderExampleCategories(this.props.examples)}</div>
    );
  }
}
