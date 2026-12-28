// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {version} from '../../../../modules/core/package.json';

/** The deck.gl version that these docs describe, such as 10.0. */
export default function DocsVersion() {
  return <strong>{`deck.gl ${version.split('.').slice(0, 2).join('.')}`}</strong>;
}
