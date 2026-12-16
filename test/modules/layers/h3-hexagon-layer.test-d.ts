// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test} from 'vitest';
import {H3HexagonLayer} from '@deck.gl/geo-layers';
import {h3IndexToSplitLong} from 'h3-js';

test('H3HexagonLayer getHexagon accepts string and split-long cell indexes', () => {
  new H3HexagonLayer<{hex: string}>({getHexagon: d => d.hex});
  new H3HexagonLayer<{lo: number; hi: number}>({getHexagon: d => [d.lo, d.hi]});
  new H3HexagonLayer<{hex: string}>({getHexagon: d => h3IndexToSplitLong(d.hex)});
});
