// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default /* wgsl */ `\
struct VertexInputs {
  @location(0) positions: vec3<f32>,
#ifdef HAS_NORMALS
  @location(1) normals: vec3<f32>,
#endif
#ifdef HAS_UV
  @location(3) texCoords: vec2<f32>,
#endif
#ifdef LIGHTING_PBR
  #ifdef HAS_UV_1
    @location(4) texCoords1: vec2<f32>,
  #endif
#endif
  @location(6) instancePositions: vec3<f32>,
  @location(7) instancePositions64Low: vec3<f32>,
  @location(8) instanceColors: vec4<f32>,
  @location(10) instanceModelMatrixCol0: vec3<f32>,
  @location(11) instanceModelMatrixCol1: vec3<f32>,
  @location(12) instanceModelMatrixCol2: vec3<f32>,
  @location(13) instanceTranslation: vec3<f32>,
};

struct FragmentInputs {
  @builtin(position) position: vec4<f32>,
  @location(0) vColor: vec4<f32>,
  @location(1) vTexCoord: vec2<f32>,
  @location(2) pbrPosition: vec3<f32>,
  @location(4) pbrNormal: vec3<f32>,
  @location(5) pickingColor: vec3<f32>,
#ifdef LIGHTING_PBR
  @location(6) pbrUV1: vec2<f32>,
  #ifdef USE_IBL
    @location(7) @interpolate(flat) pbrAnchor: vec3<f32>,
  #endif
#endif
};

@vertex
fn vertexMain(
  inputs: VertexInputs,
  @builtin(instance_index) instanceIndex: u32
) -> FragmentInputs {
  var outputs: FragmentInputs;

  geometry.worldPosition = inputs.instancePositions;
  geometry.pickingColor = picking_getPickingColorFromIndex(instanceIndex + u32(scenegraph.rowIndexOffset));

  var vertexPosition = inputs.positions;
  var texCoord = vec2<f32>(0.0, 0.0);
  var normal = vec3<f32>(0.0, 0.0, 1.0);

#ifdef HAS_UV
  texCoord = inputs.texCoords;
#endif
#ifdef HAS_NORMALS
  normal = inputs.normals;
#endif

  geometry.uv = texCoord;

  let instanceModelMatrix = mat3x3<f32>(
    inputs.instanceModelMatrixCol0,
    inputs.instanceModelMatrixCol1,
    inputs.instanceModelMatrixCol2
  );

  let scenePosition = (scenegraph.sceneModelMatrix * vec4<f32>(vertexPosition, 1.0)).xyz;
  let sceneLinearTransform = mat3x3<f32>(
    scenegraph.sceneModelMatrix[0].xyz,
    scenegraph.sceneModelMatrix[1].xyz,
    scenegraph.sceneModelMatrix[2].xyz
  );
  let worldNormal = normalTransform_direction(instanceModelMatrix * sceneLinearTransform, normal);

  let originalSize = project_meter_size_to_pixel(scenegraph.sizeScale);
  let clampedSize = clamp(originalSize, scenegraph.sizeMinPixels, scenegraph.sizeMaxPixels);
  let sizeRatio = select(0.0, clampedSize / originalSize, originalSize > 0.0);

  var pos =
    (instanceModelMatrix * scenePosition) * scenegraph.sizeScale * sizeRatio +
    inputs.instanceTranslation;

  if (scenegraph.composeModelMatrix > 0.5) {
    DECKGL_FILTER_SIZE(&pos, geometry);
    // The model matrix applies after the instance and node transforms, as it does to the positions.
    let modelLinearTransform = mat3x3<f32>(
      project.modelMatrix[0].xyz,
      project.modelMatrix[1].xyz,
      project.modelMatrix[2].xyz
    );
    geometry.normal = project_transformed_normal(
      normalTransform_direction(modelLinearTransform, worldNormal)
    );
    geometry.worldPosition = inputs.instancePositions + pos;
    geometry.position = vec4<f32>(
      project_position_vec3_f64(inputs.instancePositions + pos, inputs.instancePositions64Low),
      1.0
    );
  } else {
    var sizeAdjustedPos = project_size_vec3(pos);
    DECKGL_FILTER_SIZE(&sizeAdjustedPos, geometry);
    // Scenegraph offsets are east/north/up in globe mode. Use project32's helper so it can
    // rotate the offset onto the local tangent plane before producing the common position.
    let projectResult = project_position_to_clipspace_and_commonspace(
      inputs.instancePositions,
      inputs.instancePositions64Low,
      sizeAdjustedPos
    );
    geometry.position = projectResult.commonPosition;
    // The model matrix moves only the anchor here, not the mesh offset.
    geometry.normal = project_transformed_normal(worldNormal);
  }

  outputs.position = project_common_position_to_clipspace(geometry.position);
  outputs.vColor = inputs.instanceColors;
  outputs.vTexCoord = texCoord;
  outputs.pbrPosition = geometry.position.xyz;
#ifdef LIGHTING_PBR
  #ifdef HAS_UV_1
    outputs.pbrUV1 = inputs.texCoords1;
  #endif
  #ifdef USE_IBL
    outputs.pbrAnchor = project_position_vec3_f64(inputs.instancePositions, inputs.instancePositions64Low);
  #endif
#endif
  outputs.pbrNormal = geometry.normal;
  outputs.pickingColor = geometry.pickingColor;
  DECKGL_FILTER_GL_POSITION(&outputs.position, geometry);
  return outputs;
}

@fragment
fn fragmentMain(inputs: FragmentInputs, @builtin(front_facing) frontFacing: bool) -> @location(0) vec4<f32> {
  fragmentGeometry.uv = inputs.vTexCoord;

  if (picking.isActive > 0.5) {
    if (!picking_isColorValid(inputs.pickingColor)) {
      discard;
    }
    var extensionColor = vec4<f32>(inputs.pickingColor, 1.0);
    DECKGL_FILTER_COLOR(&extensionColor, fragmentGeometry);
    // Color filters may discard, but must not alter the picking payload.
    return picking_getFragmentOutput(inputs.pickingColor, inputs.position);
  }

  var fragColor = inputs.vColor;

#ifdef LIGHTING_PBR
  let identity = mat3x3f(vec3f(1, 0, 0), vec3f(0, 1, 0), vec3f(0, 0, 1));
  var environmentBasis = identity;
  #ifdef USE_IBL
    let zUpToEnvironment = mat3x3f(vec3f(1, 0, 0), vec3f(0, 0, -1), vec3f(0, 1, 0));
    if (scenegraph.zUp > 0.5) {
      environmentBasis = zUpToEnvironment;
    }
    if (project.projectionMode == PROJECTION_MODE_GLOBE ||
        project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS) {
      environmentBasis = zUpToEnvironment * transpose(project_get_orientation_matrix(inputs.pbrAnchor));
    }
  #endif
  let viewDirection = select(
    project.cameraPosition - inputs.pbrPosition,
    scenegraph.viewDirection,
    dot(scenegraph.viewDirection, scenegraph.viewDirection) > 0.0
  );
  pbr_setFrontFacing(frontFacing);
  pbr_setSurfaceInputs(inputs.pbrPosition, inputs.pbrNormal, identity, inputs.vTexCoord, inputs.pbrUV1);
  fragColor = pbr_filterColorWithView(fragColor, viewDirection, environmentBasis);
#else
#ifdef HAS_BASECOLORMAP
  fragColor =
    fragColor *
    textureSample(pbr_baseColorSampler, pbr_baseColorSamplerSampler, inputs.vTexCoord);
#endif
#endif

  fragColor.a *= layer.opacity;

  if (picking.isHighlightActive > 0.5) {
    let highlightedObjectColor = picking_normalizeColor(picking.highlightedObjectColor);
    if (picking_isColorZero(abs(inputs.pickingColor - highlightedObjectColor))) {
      let highlightAlpha = picking.highlightColor.a;
      let blendedAlpha = highlightAlpha + fragColor.a * (1.0 - highlightAlpha);
      if (blendedAlpha > 0.0) {
        let highlightRatio = highlightAlpha / blendedAlpha;
        fragColor = vec4<f32>(
          mix(fragColor.rgb, picking.highlightColor.rgb, highlightRatio),
          blendedAlpha
        );
      }
    }
  }

  DECKGL_FILTER_COLOR(&fragColor, fragmentGeometry);
  return deckgl_premultiplied_alpha(fragColor);
}
`;
