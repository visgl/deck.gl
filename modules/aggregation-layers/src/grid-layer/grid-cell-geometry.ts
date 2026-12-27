// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {CubeGeometry, Geometry} from '@luma.gl/engine';

/**
 * A unit box from -1 to 1 on each axis without its bottom face. Grid cells draw it from z = 0 to
 * their elevation. The bottom face of a closed cube would share a depth with the top face of a
 * zero-height cell and draw some of those cells dark. A copy of the GridCellLayer geometry in
 * `@deck.gl/layers`, kept here so that package does not export it.
 */
export default class GridCellGeometry extends Geometry {
  /** Creates the geometry. `id` names it for debugging. */
  constructor(props: {id?: string} = {}) {
    const cube = new CubeGeometry();
    const normals = cube.attributes.NORMAL!.value;
    const cubeIndices = cube.indices!.value;
    const indices: number[] = [];
    for (let i = 0; i < cubeIndices.length; i += 3) {
      const triangle = cubeIndices.subarray(i, i + 3);
      // Keep every triangle whose vertices do not face down
      if (!Array.from(triangle).every(index => normals[index * 3 + 2] < 0)) {
        indices.push(...triangle);
      }
    }
    super({
      id: props.id,
      topology: cube.topology,
      indices: new Uint16Array(indices),
      attributes: cube.attributes
    });
  }
}
