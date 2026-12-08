// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {spawnSync} from 'node:child_process';
import {watch} from 'node:fs';

/** Rebuilds the notebook bundle and the JupyterLab plugin using the package build script. */
function build() {
  const result = spawnSync('npm run build', {
    shell: true,
    stdio: 'inherit'
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    console.error('Widget build failed. Watching for the next source change.');
  }
}

let timer;
watch('src', {recursive: true}, () => {
  clearTimeout(timer);
  timer = setTimeout(build, 100);
});
build();
