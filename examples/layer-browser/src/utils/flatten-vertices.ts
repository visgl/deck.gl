// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** A nested array-like sequence of vertex coordinates. */
type Vertices = ArrayLike<number | Vertices>;

// Flattens nested array of vertices, padding third coordinate as needed
export default function flattenVertices(
  nestedArray: Vertices,
  {result = [], dimensions = 3}: {result?: number[]; dimensions?: number} = {}
) {
  let index = -1;
  let vertexLength = 0;
  while (++index < nestedArray.length) {
    const value = nestedArray[index];
    if (typeof value !== 'number') {
      flattenVertices(value, {result, dimensions});
    } else {
      // eslint-disable-next-line
      if (vertexLength < dimensions) {
        result.push(value);
        vertexLength++;
      }
    }
  }
  // Add a third coordinate if needed
  if (vertexLength > 0 && vertexLength < dimensions) {
    result.push(0);
  }
  return result;
}
