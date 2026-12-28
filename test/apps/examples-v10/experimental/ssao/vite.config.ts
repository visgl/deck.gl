// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {mergeConfig} from 'vite';
import config from '../../proposals/vite.config';

export default mergeConfig(config, {optimizeDeps: {noDiscovery: false}});
