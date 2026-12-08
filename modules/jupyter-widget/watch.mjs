// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {spawnSync} from 'node:child_process';
import {watch} from 'node:fs';

/** Rebuilds the notebook bundle and the JupyterLab plugin using the package build script. */
function build() {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    stdio: 'inherit'
  });
  if (result.error) {
    throw result.error;
  }
}

let timer;
watch('src', {recursive: true}, () => {
  clearTimeout(timer);
  timer = setTimeout(build, 100);
});
build();
