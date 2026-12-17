// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {PureComponent} from 'react';
import {getColorArray, getColorHex} from './color-picker';
import colorbrewer from 'colorbrewer';

const cbNames = [
  'YlOrRd',
  'YlGnBu',
  'PuRd',
  'YlGn',
  // 'Greens', 'Reds', 'Blues', 'RdYlGn',
  'Spectral'
];
const flip = ['RdYlGn', 'Spectral'];

const colorbrewerColors: {name: string; colors: string[]}[] = [];
for (const [keyName, colorScheme] of Object.entries(
  colorbrewer as Record<string, Record<string, string[]>>
)) {
  for (const [lenKey, colors] of Object.entries(colorScheme)) {
    if (lenKey === '6' && cbNames.includes(keyName)) {
      colorbrewerColors.push({
        name: `${keyName}-${lenKey}`,
        colors: flip.includes(keyName) ? colors.slice().reverse() : colors
      });
    }
  }
}

function isSamePalette(colors1: string[], colors2: string[]) {
  return colors1.length === colors2.length && colors1.every((c, i) => c === colors2[i]);
}

export default class ColorPalettePicker extends PureComponent<{
  value: unknown[];
  onChange: (colors: ReturnType<typeof getColorArray>[]) => void;
}> {
  _renderPalette(name: string, colors: string[], isCurrent: boolean) {
    const width = `${80 / colors.length}%`;
    const {onChange} = this.props;

    return (
      <div key={name} style={{display: 'inline'}}>
        <div className="block" style={{width: '20%'}}>
          <input
            type="checkbox"
            id="colorRange"
            checked={isCurrent}
            onChange={() => onChange(colors.map(getColorArray))}
          />
        </div>
        {colors.map(color => (
          <div className="block" key={color} style={{background: color, width}} />
        ))}
      </div>
    );
  }

  render() {
    const currentColors = this.props.value.map(getColorHex);

    return (
      <div className="color-palette-picker">
        {colorbrewerColors.map(({name, colors}) =>
          this._renderPalette(name, colors, isSamePalette(currentColors, colors))
        )}
      </div>
    );
  }
}
