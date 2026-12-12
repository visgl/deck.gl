// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {TooltipContent} from '@deck.gl/core';
import {test} from 'vitest';

test('TooltipContent is exported from @deck.gl/core', () => {
  const content: TooltipContent = {html: '<b>a</b>'};
  return content;
});
