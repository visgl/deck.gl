// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {DeckTooltipContent} from '@deck.gl/core';
import {test} from 'vitest';

test('DeckTooltipContent is exported from @deck.gl/core', () => {
  const content: DeckTooltipContent = {html: '<b>a</b>'};
  return content;
});
