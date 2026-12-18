// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import RedrawScope from '../../../../modules/core/src/lib/redraw-scope';

test('RedrawScope preserves mixed and unknown invalidations in any order', () => {
  for (const owners of [
    ['a', 'a'],
    ['a', 'b'],
    ['a', null],
    [null, 'a']
  ]) {
    const scope = new RedrawScope();
    for (const owner of owners) scope.add(owner);
    expect(scope.owner).toBe(owners.every(owner => owner === 'a') ? 'a' : null);
    expect(scope.hasPending).toBe(true);
    scope.clear();
    expect(scope.owner).toBe(null);
    expect(scope.hasPending).toBe(false);
  }
});
