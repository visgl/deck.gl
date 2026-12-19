// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default `#version 300 es
#define SHADER_NAME simple-mesh-layer-vs

// Primitive attributes
in vec3 positions;
in vec3 normals;
in vec3 colors;
in vec2 texCoords;

// Instance attributes
in vec3 instancePositions;
in vec3 instancePositions64Low;
in vec4 instanceColors;
in vec3 instanceModelMatrixCol0;
in vec3 instanceModelMatrixCol1;
in vec3 instanceModelMatrixCol2;
in vec3 instanceTranslation;

// Outputs to fragment shader
out vec2 vTexCoord;
out vec3 cameraPosition;
out vec3 normals_commonspace;
out vec4 position_commonspace;
out vec4 vColor;

void main(void) {
  geometry.worldPosition = instancePositions;
  geometry.uv = texCoords;
  geometry.pickingColor = picking_getPickingColorFromIndex(uint(gl_InstanceID) + simpleMesh.rowIndexOffset);

  vTexCoord = texCoords;
  cameraPosition = project.cameraPosition;
  vColor = vec4(colors * instanceColors.rgb, instanceColors.a);

  mat3 instanceModelMatrix = mat3(instanceModelMatrixCol0, instanceModelMatrixCol1, instanceModelMatrixCol2);
  float originalSize = project_size_to_pixel(simpleMesh.sizeScale);
  float clampedSize = clamp(originalSize, simpleMesh.sizeMinPixels, simpleMesh.sizeMaxPixels);
  float sizeRatio = originalSize == 0.0 ? 0.0 : clampedSize / originalSize;
  vec3 pos = (instanceModelMatrix * positions) * simpleMesh.sizeScale * sizeRatio + instanceTranslation;

  if (simpleMesh.composeModelMatrix) {
    DECKGL_FILTER_SIZE(pos, geometry);
    // using instancePositions as world coordinates
    // when using globe mode, this branch does not re-orient the model to align with the surface of the earth,
    // except meter offsets, which project_position and project_normal turn to the coordinate origin's frame
    // call project_normal before setting position to avoid rotation
    normals_commonspace = project_normal(normalTransform_direction(instanceModelMatrix, normals));
    geometry.worldPosition += pos;
    // Identity projection subtracts the viewport origin from the high part first.
    // Keep small mesh offsets separate from large Cartesian anchors until then.
    vec3 high = instancePositions + pos;
    vec3 low = instancePositions64Low;
    if (project.projectionMode == PROJECTION_MODE_IDENTITY) {
      bvec3 local = greaterThan(abs(instancePositions), abs(pos));
      high = mix(high, instancePositions, local);
      low = mix(low, instancePositions64Low + pos, local);
    }
    gl_Position = project_position_to_clipspace(high, low, vec3(0.0), position_commonspace);
    geometry.position = position_commonspace;
  }
  else {
    pos = project_size(pos);
    DECKGL_FILTER_SIZE(pos, geometry);
    gl_Position = project_position_to_clipspace(instancePositions, instancePositions64Low, pos, position_commonspace);
    geometry.position = position_commonspace;
    normals_commonspace = project_normal(normalTransform_direction(instanceModelMatrix, normals));
  }

  geometry.normal = normals_commonspace;
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);

  DECKGL_FILTER_COLOR(vColor, geometry);
}
`;
