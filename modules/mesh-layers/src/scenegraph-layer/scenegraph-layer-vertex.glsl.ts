// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default `\
#version 300 es

#define SHADER_NAME scenegraph-layer-vertex-shader

// Instance attributes
in vec3 instancePositions;
in vec3 instancePositions64Low;
in vec4 instanceColors;
in vec3 instanceModelMatrixCol0;
in vec3 instanceModelMatrixCol1;
in vec3 instanceModelMatrixCol2;
in vec3 instanceTranslation;

// Primitive attributes
in vec3 positions;
#ifdef HAS_UV
  in vec2 texCoords;
#endif
#ifdef LIGHTING_PBR
  #ifdef HAS_UV_1
    in vec2 texCoords1;
  #endif
  out vec3 pbrViewDirection;
  #ifdef USE_IBL
    flat out mat3 pbrEnvironmentBasis;
  #endif
  #ifdef HAS_NORMALS
    in vec3 normals;
  #endif
#endif

// Varying
out vec4 vColor;

// pbrMaterial contains all the varying definitions needed
#ifndef LIGHTING_PBR
  #ifdef HAS_UV
    out vec2 vTEXCOORD_0;
  #endif
#endif

// Main
void main(void) {
  #if defined(HAS_UV) && !defined(LIGHTING_PBR)
    vTEXCOORD_0 = texCoords;
    geometry.uv = texCoords;
  #endif

  geometry.worldPosition = instancePositions;
  geometry.pickingColor = picking_getPickingColorFromIndex(scenegraph.rowIndexOffset + float(gl_InstanceID));

  mat3 instanceModelMatrix = mat3(instanceModelMatrixCol0, instanceModelMatrixCol1, instanceModelMatrixCol2);

  vec3 normal = vec3(0.0, 0.0, 1.0);
  #ifdef LIGHTING_PBR
    #ifdef HAS_NORMALS
      normal = normalTransform_direction(instanceModelMatrix * mat3(scenegraph.sceneModelMatrix), normals);
    #endif
  #endif

  float originalSize = project_size_to_pixel(scenegraph.sizeScale);
  float clampedSize = clamp(originalSize, scenegraph.sizeMinPixels, scenegraph.sizeMaxPixels);
  float sizeRatio = originalSize == 0.0 ? 0.0 : clampedSize / originalSize;

  vec3 pos = (instanceModelMatrix * (scenegraph.sceneModelMatrix * vec4(positions, 1.0)).xyz) * scenegraph.sizeScale * sizeRatio + instanceTranslation;
  if(scenegraph.composeModelMatrix > 0.5) {
    DECKGL_FILTER_SIZE(pos, geometry);
    // using instancePositions as world coordinates
    // when using globe mode, this branch does not re-orient the model to align with the surface of the earth,
    // except meter offsets, which project_position and project_transformed_normal turn to the coordinate origin's frame
    // call project_transformed_normal before setting position to avoid rotation
    // The model matrix applies after the instance and node transforms, as it does to the positions
    geometry.normal = project_transformed_normal(normalTransform_direction(mat3(project.modelMatrix), normal));
    geometry.worldPosition += pos;
    gl_Position = project_position_to_clipspace(pos + instancePositions, instancePositions64Low, vec3(0.0), geometry.position);
  }
  else {
    pos = project_size(pos);
    DECKGL_FILTER_SIZE(pos, geometry);
    gl_Position = project_position_to_clipspace(instancePositions, instancePositions64Low, pos, geometry.position);
    // The model matrix moves only the anchor here, not the mesh offset
    geometry.normal = project_transformed_normal(normal);
  }
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);

  #ifdef LIGHTING_PBR
    // set PBR data
    vec2 uv0 = vec2(0.0);
    vec2 uv1 = vec2(0.0);
    #ifdef HAS_UV
      uv0 = texCoords;
    #endif
    #ifdef HAS_UV_1
      uv1 = texCoords1;
    #endif
    pbr_setSurfaceInputs(geometry.position.xyz, geometry.normal, mat3(1.0), uv0, uv1);
    pbrViewDirection = dot(scenegraph.viewDirection, scenegraph.viewDirection) > 0.0
      ? scenegraph.viewDirection
      : project.cameraPosition - geometry.position.xyz;
    #ifdef USE_IBL
      mat3 zUpToEnvironment = mat3(vec3(1, 0, 0), vec3(0, 0, -1), vec3(0, 1, 0));
      pbrEnvironmentBasis = scenegraph.zUp > 0.5 ? zUpToEnvironment : mat3(1.0);
      if (project.projectionMode == PROJECTION_MODE_GLOBE ||
          project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS) {
        vec3 anchor = project_position(instancePositions, instancePositions64Low);
        pbrEnvironmentBasis = zUpToEnvironment * transpose(project_get_orientation_matrix(anchor));
      }
    #endif
    geometry.uv = uv0;
  #endif

  vColor = instanceColors;
  DECKGL_FILTER_COLOR(vColor, geometry);
}
`;
