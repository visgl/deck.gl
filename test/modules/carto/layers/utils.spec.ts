// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {mergeLoadOptions} from '@deck.gl/carto/layers/utils';

test('utils#mergeLoadOptions', () => {
  const accessToken = 'test-token';
  const loadOptions = {
    fetch: {
      headers: {
        'Content-Type': 'application/json'
      }
    }
  };

  const result = mergeLoadOptions(loadOptions, {
    fetch: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  expect(result).toEqual({
    fetch: {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  // Test with no existing headers
  const loadOptions2 = {
    fetch: {}
  };

  const result2 = mergeLoadOptions(loadOptions2, {
    fetch: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  expect(result2).toEqual({
    fetch: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  // Test with no existing fetch
  const loadOptions3 = {};

  const result3 = mergeLoadOptions(loadOptions3, {
    fetch: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  expect(result3).toEqual({
    fetch: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  // Test with no additional options
  const result4 = mergeLoadOptions(loadOptions, null);
  expect(result4).toEqual(loadOptions);

  // Test with no load options
  const result5 = mergeLoadOptions(null, loadOptions);
  expect(result5).toEqual(loadOptions);
});
