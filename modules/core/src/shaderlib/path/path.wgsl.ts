// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ShaderPlugin} from '@luma.gl/shaders';

/** WGSL extension points for path color and time-window filtering. */
export const pathShaderPlugin: ShaderPlugin = {
  name: 'pathShaderPlugin',
  injectionTargets: [
    {
      name: 'DECKGL_FILTER_PATH_COLOR_VERTEX',
      stage: 'vertex',
      wgsl: {
        parameters: 'color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathLength: f32'
      }
    },
    {name: 'DECKGL_FILTER_PATH_COLOR', stage: 'fragment', wgsl: {parameters: ''}},
    {
      name: 'DECKGL_PATH_STYLE_COORDINATES',
      stage: 'vertex',
      wgsl: {
        parameters:
          'pathPosition: ptr<function, vec2<f32>>, pathLength: ptr<function, f32>, dashSegment: ptr<function, vec2<f32>>, halfWidth: f32'
      }
    },
    {
      name: 'DECKGL_PATH_STYLE_COLOR',
      stage: 'fragment',
      wgsl: {
        parameters: 'color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathCoverage: f32'
      }
    }
  ]
};

/** Builds the shared stroke shader with an optional alternate vertex input adapter. */
export function makePathShaderWGSL({
  vertexEntry = '@vertex\nfn vertexMain(attributes: Attributes) -> Varyings',
  vertexSetup = '',
  vertexOutput = 'varyings.pathPickingColor = geometry.pickingColor;',
  extraVaryings = '@location(10) @interpolate(flat) pathPickingColor: vec3<f32>,',
  fragmentFilter = '',
  pickingFilter = /* wgsl */ `
    if (picking.isActive > 0.5) {
      if (!picking_isColorValid(varyings.pathPickingColor)) { discard; }
      var extensionColor = vec4<f32>(varyings.pathPickingColor, 1.0);
      DECKGL_FILTER_COLOR(&extensionColor, fragmentGeometry);
      return picking_getFragmentOutput(varyings.pathPickingColor, varyings.position);
    }
  `,
  colorFilter = /* wgsl */ `
    if (picking.isHighlightActive > 0.5) {
      let selected = picking_normalizeColor(picking.highlightedObjectColor);
      if (picking_isColorZero(abs(varyings.pathPickingColor - selected))) {
        let alpha = picking.highlightColor.a;
        let blendedAlpha = alpha + color.a * (1.0 - alpha);
        let ratio = alpha / max(blendedAlpha, 0.000001);
        color = vec4<f32>(mix(color.rgb, picking.highlightColor.rgb, ratio), blendedAlpha);
      }
    }
  `
}: {
  vertexEntry?: string;
  vertexSetup?: string;
  vertexOutput?: string;
  extraVaryings?: string;
  fragmentFilter?: string;
  pickingFilter?: string;
  colorFilter?: string;
} = {}): string {
  return /* wgsl */ `\
const EPSILON: f32 = 0.001;

struct JoinResult {
  offset: vec3<f32>,
  cornerOffset: vec2<f32>,
  miterLength: f32,
  pathPosition: vec2<f32>,
  pathLength: f32,
#ifdef DASH_ENABLED
  dashSegment: vec2<f32>,
#endif
  jointType: f32,
};

struct Attributes {
  @location(0) positions: vec2<f32>,
  @location(1) instanceTypes: f32,
  @location(2) instanceLeftPositions: vec3<f32>,
  @location(3) instanceStartPositions: vec3<f32>,
  @location(4) instanceEndPositions: vec3<f32>,
  @location(5) instanceRightPositions: vec3<f32>,
  @location(6) instanceLeftPositions64Low: vec3<f32>,
  @location(7) instanceStartPositions64Low: vec3<f32>,
  @location(8) instanceEndPositions64Low: vec3<f32>,
  @location(9) instanceRightPositions64Low: vec3<f32>,
  @location(10) instanceStrokeWidths: f32,
  @location(11) instanceColors: vec4<f32>,
  @location(12) rowIndexes: u32,
};

struct Varyings {
  ${extraVaryings}
  @builtin(position) position: vec4<f32>,
  @location(0) vColor: vec4<f32>,
  @location(1) vCornerOffset: vec2<f32>,
  @location(2) vMiterLength: f32,
  @location(3) vPathPosition: vec2<f32>,
  @location(4) vPathLength: f32,
  @location(5) vJointType: f32,
#ifdef DASH_ENABLED
  // [position along the source segment, complete source-segment length]
  @location(8) vDashSegment: vec2<f32>,
#endif
};

fn flipIfTrue(flag: bool) -> f32 {
  return select(1.0, -1.0, flag);
}

fn clipLine(position: vec4<f32>, refPosition: vec4<f32>) -> vec4<f32> {
  if (position.w < EPSILON) {
    let r = (EPSILON - refPosition.w) / (position.w - refPosition.w);
    return refPosition + (position - refPosition) * r;
  }
  return position;
}

#ifdef DASH_ENABLED
// Return the visible interval of the original segment before clipLine moves either endpoint.
fn getClippedPathRange(startW: f32, endW: f32) -> vec2<f32> {
  let startClipped = startW < EPSILON;
  let endClipped = endW < EPSILON;
  if (startClipped && endClipped) {
    return vec2<f32>(0.0, 0.0);
  }
  if (startClipped || endClipped) {
    let intersection = clamp((EPSILON - startW) / (endW - startW), 0.0, 1.0);
    if (startClipped) {
      return vec2<f32>(intersection, 1.0);
    }
    return vec2<f32>(0.0, intersection);
  }
  return vec2<f32>(0.0, 1.0);
}
#endif

fn getLineJoinOffset(
  prevPoint: vec3<f32>,
  currPoint: vec3<f32>,
  nextPoint: vec3<f32>,
  width: vec2<f32>,
#ifdef DASH_ENABLED
  sourcePathLength: f32,
  sourcePathRange: vec2<f32>,
#endif
#ifdef ANTIALIASING
  coverageScale: f32,
#endif
  positions: vec2<f32>,
  instanceTypes: f32
) -> JoinResult {
  let isEnd = positions.x > 0.0;
  let sideOfPath = positions.y;
  let isJoint = select(0.0, 1.0, sideOfPath == 0.0);

  var deltaA3 = currPoint - prevPoint;
  var deltaB3 = nextPoint - currPoint;

  let rotationResult = project_needs_rotation(currPoint);
  if (path.billboard == 0 && rotationResult.needsRotation) {
    deltaA3 = deltaA3 * rotationResult.transform;
    deltaB3 = deltaB3 * rotationResult.transform;
  }

  let deltaA = deltaA3.xy / width;
  let deltaB = deltaB3.xy / width;

  let lenA = length(deltaA);
  let lenB = length(deltaB);

  let dirA = select(vec2<f32>(0.0, 0.0), normalize(deltaA), lenA > 0.0);
  let dirB = select(vec2<f32>(0.0, 0.0), normalize(deltaB), lenB > 0.0);

  let perpA = vec2<f32>(-dirA.y, dirA.x);
  let perpB = vec2<f32>(-dirB.y, dirB.x);

  var tangent = dirA + dirB;
  tangent = select(perpA, normalize(tangent), length(tangent) > 0.0);
  let miterVec = vec2<f32>(-tangent.y, tangent.x);
  let dir = select(dirB, dirA, isEnd);
  let perp = select(perpB, perpA, isEnd);
  let pathLength = select(lenB, lenA, isEnd);
#ifdef DASH_ENABLED
  // Extrusion happens in the XY plane, so pathLength is a 2D length. For a path that also
  // moves in Z, the source-segment arclength is longer by this ratio. Keep that dash coordinate
  // separate from pathPosition so PathLayer's geometric cap and joint tests stay unchanged.
  // Billboard mode extrudes in clip space, where the perspective divide has already reduced
  // the segment to its screen projection, so its complete common-space length is supplied by
  // the caller.
  // Mirrors path-layer-vertex.glsl.ts.
  let currDelta3 = select(deltaB3, deltaA3, isEnd);
  let currLength2D = length(currDelta3.xy);
  // Do not clamp a valid denominator to EPSILON: high-zoom Web Mercator deltas are often
  // smaller than that in common space, and changing their scale corrupts even flat paths.
  let safeLength2D = select(1.0, currLength2D, currLength2D > 0.0);
  var dashArcLengthRatio = 1.0;
  var dashPositionOffset = 0.0;
  var dashSegmentLength = pathLength;
  if (path.billboard != 0) {
    // clipLine may shorten the visible screen-space segment. Preserve the corresponding interval
    // of the complete common-space arclength instead of compressing the full dash period into the
    // visible span. Keep dashSegmentLength complete so justification is stable as the camera clips it.
    let visiblePathLength = sourcePathLength * (sourcePathRange.y - sourcePathRange.x);
    dashArcLengthRatio = 0.0;
    if (pathLength > 0.0) {
      dashArcLengthRatio = visiblePathLength / pathLength;
    }
    dashPositionOffset = sourcePathLength * sourcePathRange.x;
    dashSegmentLength = sourcePathLength;
  } else if (currLength2D > 0.0) {
    dashArcLengthRatio = length(currDelta3) / safeLength2D;
    dashSegmentLength = pathLength * dashArcLengthRatio;
  }
#endif

  let sinHalfA = abs(dot(miterVec, perp));
  let cosHalfA = abs(dot(dirA, miterVec));
  let turnDirection = flipIfTrue(dirA.x * dirB.y >= dirA.y * dirB.x);
  let cornerPosition = sideOfPath * turnDirection;

  var miterSize = 1.0 / max(sinHalfA, EPSILON);
  miterSize = mix(
    min(miterSize, max(lenA, lenB) / max(cosHalfA, EPSILON)),
    miterSize,
    step(0.0, cornerPosition)
  );

  var offsetVec =
    mix(miterVec * miterSize, perp, step(0.5, cornerPosition)) *
    (sideOfPath + isJoint * turnDirection);

  let isStartCap = lenA == 0.0 || (!isEnd && (instanceTypes == 1.0 || instanceTypes == 3.0));
  let isEndCap = lenB == 0.0 || (isEnd && (instanceTypes == 2.0 || instanceTypes == 3.0));
  let isCap = isStartCap || isEndCap;

  var jointType = path.jointType;
  if (isCap) {
    offsetVec = mix(
      perp * sideOfPath,
      dir * path.capType * 4.0 * flipIfTrue(isStartCap),
      isJoint
    );
    jointType = path.capType;
  }

#ifdef ANTIALIASING
  let coverageOffsetVec = offsetVec * coverageScale;
  var miterLength = dot(coverageOffsetVec, miterVec * turnDirection);
#else
  var miterLength = dot(offsetVec, miterVec * turnDirection);
#endif
  miterLength = select(miterLength, isJoint, isCap);

#ifdef ANTIALIASING
  let offsetFromStartOfPath = coverageOffsetVec + deltaA * select(0.0, 1.0, isEnd);
#else
  let offsetFromStartOfPath = offsetVec + deltaA * select(0.0, 1.0, isEnd);
#endif
  let positionAlongPath = dot(offsetFromStartOfPath, dir);
  let pathPosition = vec2<f32>(dot(offsetFromStartOfPath, perp), positionAlongPath);
#ifdef DASH_ENABLED
  let dashSegment = vec2<f32>(
    dashPositionOffset + positionAlongPath * dashArcLengthRatio,
    dashSegmentLength
  );
#endif
  let isValid = step(f32(instanceTypes), 3.5);
#ifdef ANTIALIASING
  var offset = vec3<f32>(coverageOffsetVec * width * isValid, 0.0);
#else
  var offset = vec3<f32>(offsetVec * width * isValid, 0.0);
#endif

  if (path.billboard == 0 && rotationResult.needsRotation) {
    offset = rotationResult.transform * offset;
  }

#ifdef ANTIALIASING
  return JoinResult(
    offset, coverageOffsetVec, miterLength, pathPosition, pathLength,
#ifdef DASH_ENABLED
    dashSegment,
#endif
    jointType
  );
#else
  return JoinResult(
    offset, offsetVec, miterLength, pathPosition, pathLength,
#ifdef DASH_ENABLED
    dashSegment,
#endif
    jointType
  );
#endif
}

${vertexEntry} {
  ${vertexSetup}
  var varyings: Varyings;

  geometry.pickingColor = picking_getPickingColorFromIndex(attributes.rowIndexes);

  let isEnd = attributes.positions.x;

  let prevPosition = mix(attributes.instanceLeftPositions, attributes.instanceStartPositions, isEnd);
  let prevPosition64Low = mix(
    attributes.instanceLeftPositions64Low,
    attributes.instanceStartPositions64Low,
    isEnd
  );
  let currPosition = mix(attributes.instanceStartPositions, attributes.instanceEndPositions, isEnd);
  let currPosition64Low = mix(
    attributes.instanceStartPositions64Low,
    attributes.instanceEndPositions64Low,
    isEnd
  );
  let nextPosition = mix(attributes.instanceEndPositions, attributes.instanceRightPositions, isEnd);
  let nextPosition64Low = mix(
    attributes.instanceEndPositions64Low,
    attributes.instanceRightPositions64Low,
    isEnd
  );

  geometry.worldPosition = currPosition;

  var widthPixels =
    clamp(
      project_unit_size_to_pixel(attributes.instanceStrokeWidths * path.widthScale, path.widthUnits),
      path.widthMinPixels,
      path.widthMaxPixels
    ) / 2.0;
  var size = vec3<f32>(widthPixels, widthPixels, 0.0);
  DECKGL_FILTER_SIZE(&size, geometry);
  widthPixels = size.x;

  // Project each point once and call getLineJoinOffset once. A copy in each extrusion
  // branch doubles the size of the compiled shader. GPU drivers inline every projection call,
  // and each copy makes the first draw slower, so call it in a loop. Drivers unroll a loop with
  // a constant limit. The joint type is 0 or 1, but the driver cannot know this.
  var pathCommon = array<vec3<f32>, 3>(prevPosition, currPosition, nextPosition);
  var pathPosition64Low = array<vec3<f32>, 3>(
    prevPosition64Low, currPosition64Low, nextPosition64Low
  );
  let pointCount = 3u + u32(path.jointType < 0.0);
  for (var i = 0u; i < pointCount; i++) {
    pathCommon[i] = project_position_vec3_f64(pathCommon[i], pathPosition64Low[i]);
  }
  let prevPositionCommon = pathCommon[0];
  let currPositionCommon = pathCommon[1];
  let nextPositionCommon = pathCommon[2];

  // Inputs of getLineJoinOffset: common space, or clip space for billboard paths
  var joinPrevPosition = prevPositionCommon;
  var joinCurrPosition = currPositionCommon;
  var joinNextPosition = nextPositionCommon;
  var joinWidth = vec2<f32>(
    project_pixel_size_float(widthPixels),
    project_pixel_size_float(widthPixels)
  );
  var clipPosition = vec4<f32>(0.0);
#ifdef DASH_ENABLED
  var billboardPathLength = 1.0;
  var billboardPathRange = vec2<f32>(0.0, 1.0);
#endif

  if (path.billboard != 0) {
#ifdef PROJECT64
    // Fp64Extension replaces project_position_to_clipspace_and_commonspace with an fp64 version
    let prevProjection = project_position_to_clipspace_and_commonspace(
      prevPosition, prevPosition64Low, vec3<f32>(0.0)
    );
    let currProjection = project_position_to_clipspace_and_commonspace(
      currPosition, currPosition64Low, vec3<f32>(0.0)
    );
    let nextProjection = project_position_to_clipspace_and_commonspace(
      nextPosition, nextPosition64Low, vec3<f32>(0.0)
    );
    var prevPositionScreen = prevProjection.clipPosition;
    var currPositionScreen = currProjection.clipPosition;
    var nextPositionScreen = nextProjection.clipPosition;
    geometry.position = currProjection.commonPosition;
    let billboardPrevCommon = prevProjection.commonPosition.xyz;
    let billboardCurrCommon = currProjection.commonPosition.xyz;
    let billboardNextCommon = nextProjection.commonPosition.xyz;
#else
    var prevPositionScreen = project_common_position_to_clipspace(vec4<f32>(prevPositionCommon, 1.0));
    var currPositionScreen = project_common_position_to_clipspace(vec4<f32>(currPositionCommon, 1.0));
    var nextPositionScreen = project_common_position_to_clipspace(vec4<f32>(nextPositionCommon, 1.0));
    geometry.position = vec4<f32>(currPositionCommon, 1.0);
    let billboardPrevCommon = prevPositionCommon;
    let billboardCurrCommon = currPositionCommon;
    let billboardNextCommon = nextPositionCommon;
#endif
#ifdef DASH_ENABLED
    let sourcePathStartScreen = mix(currPositionScreen, prevPositionScreen, isEnd);
    let sourcePathEndScreen = mix(nextPositionScreen, currPositionScreen, isEnd);
    billboardPathRange = getClippedPathRange(sourcePathStartScreen.w, sourcePathEndScreen.w);
    let currentDeltaCommon = select(
      billboardNextCommon - billboardCurrCommon,
      billboardCurrCommon - billboardPrevCommon,
      isEnd > 0.0
    );
    billboardPathLength = select(
      0.0,
      length(currentDeltaCommon) * project.scale / (widthPixels * project.focalDistance),
      widthPixels > 0.0
    );
#endif

    prevPositionScreen = clipLine(prevPositionScreen, currPositionScreen);
    nextPositionScreen = clipLine(nextPositionScreen, currPositionScreen);
    currPositionScreen = clipLine(currPositionScreen, mix(nextPositionScreen, prevPositionScreen, isEnd));

    joinPrevPosition = prevPositionScreen.xyz / prevPositionScreen.w;
    joinCurrPosition = currPositionScreen.xyz / currPositionScreen.w;
    joinNextPosition = nextPositionScreen.xyz / nextPositionScreen.w;
    joinWidth = project_pixel_size_to_clipspace(vec2<f32>(widthPixels, widthPixels));
    clipPosition = currPositionScreen;
  }

#ifdef ANTIALIASING
  let coverageScale = select(
    1.0,
    (widthPixels + 0.5 / project.devicePixelRatio) / max(widthPixels, 1e-6),
    widthPixels > 0.0
  );
#endif
  let join = getLineJoinOffset(
    joinPrevPosition,
    joinCurrPosition,
    joinNextPosition,
    joinWidth,
#ifdef DASH_ENABLED
    billboardPathLength,
    billboardPathRange,
#endif
#ifdef ANTIALIASING
    coverageScale,
#endif
    attributes.positions,
    attributes.instanceTypes
  );

  if (path.billboard != 0) {
    geometry.screenSpaceOffset = join.offset;
    varyings.position = vec4<f32>(
      clipPosition.xyz + join.offset * clipPosition.w,
      clipPosition.w
    );
  } else {
    geometry.position = vec4<f32>(currPositionCommon + join.offset, 1.0);
    varyings.position = project_common_position_to_clipspace(geometry.position);
  }
  geometry.uv = join.pathPosition;
  varyings.vCornerOffset = join.cornerOffset;
  varyings.vMiterLength = join.miterLength;
  varyings.vPathPosition = join.pathPosition;
  varyings.vPathLength = join.pathLength;
#ifdef DASH_ENABLED
  varyings.vDashSegment = join.dashSegment;
#endif
  varyings.vJointType = join.jointType;

  var dashSegment = vec2<f32>(0.0);
#ifdef DASH_ENABLED
  dashSegment = varyings.vDashSegment;
#endif
  var pathPosition = varyings.vPathPosition;
  var pathLength = varyings.vPathLength;
  DECKGL_PATH_STYLE_COORDINATES(
    &pathPosition, &pathLength, &dashSegment,
    select(project_pixel_size_float(widthPixels), widthPixels, path.billboard != 0)
  );
#ifdef DASH_ENABLED
  varyings.vDashSegment = dashSegment;
#endif
  varyings.vPathPosition = pathPosition;
  varyings.vPathLength = pathLength;
  geometry.uv = pathPosition;

  varyings.vColor = vec4<f32>(
    attributes.instanceColors.rgb,
    attributes.instanceColors.a * layer.opacity
  );
#ifdef DASH_ENABLED
  // Camera clipping shortens the visible geometry, but trip time still follows the original segment.
  DECKGL_FILTER_PATH_COLOR_VERTEX(
    &varyings.vColor,
    vec2<f32>(varyings.vPathPosition.x, varyings.vDashSegment.x),
    varyings.vDashSegment.y
  );
#else
  DECKGL_FILTER_PATH_COLOR_VERTEX(&varyings.vColor, varyings.vPathPosition, varyings.vPathLength);
#endif
  DECKGL_FILTER_GL_POSITION(&varyings.position, geometry);
  ${vertexOutput}
  return varyings;
}

@fragment
fn fragmentMain(varyings: Varyings) -> @location(0) vec4<f32> {
  geometry.uv = varyings.vPathPosition;
  fragmentGeometry.uv = geometry.uv;

#ifdef ANTIALIASING
  // Coordinates of the outer silhouette, in units of half-width: rounded joints and caps are
  // bounded by the corner offset, everywhere else by the edge of the stroke. Dividing by the
  // screen-space derivative converts the distance to the boundary into device pixels, which stays
  // correct under perspective foreshortening and under extensions that rescale the stroke.
  let isCorner = varyings.vPathPosition.y < 0.0 || varyings.vPathPosition.y > varyings.vPathLength;
  let isRound = varyings.vJointType > 0.5;

  // Distance to the silhouette in device pixels, from the derivative of the coordinate that
  // bounds it. Computed before the discards below: derivatives need uniform control flow and are
  // undefined after a discard in the quad. See dev-docs/RFCs/v9.4/analytic-antialiasing-rfc.md
  let bodyCoord = abs(varyings.vPathPosition.x);
  let cornerCoord = length(varyings.vCornerOffset);
  // Both evaluated so each derivative stays on one field across the corner/body boundary
  let bodyPixels = (1.0 - bodyCoord) / max(fwidth(bodyCoord), 1e-6);
  let cornerPixels = (1.0 - cornerCoord) / max(fwidth(cornerCoord), 1e-6);
#ifdef PATH_STYLE_OFFSET
  // Rounded corners still intersect the stroke-width envelope. Extensions may remap
  // vPathPosition.x independently of vCornerOffset, as PathStyleExtension does for offsets.
  let edgePixels = select(bodyPixels, min(cornerPixels, bodyPixels), isRound && isCorner);
#else
  let edgePixels = select(bodyPixels, cornerPixels, isRound && isCorner);
#endif

  // Fragments outside the coverage ramp must not write depth or picking colors.
  if (edgePixels <= -SMOOTH_EDGE_RADIUS) {
    discard;
  }

  if (isCorner) {
    if (!isRound && varyings.vMiterLength > path.miterLimit + 1.0) {
      discard;
    }
  }

  var color = varyings.vColor;

  // Feather one device pixel across the width only, before premultiplication. edgePixels is a
  // signed device-pixel distance and SMOOTH_EDGE_RADIUS is 0.5, so this ramps across one pixel.
  let pathCoverage = smoothedge(0.0, edgePixels);
  color.a *= pathCoverage;
#else
  if (
    varyings.vPathPosition.y < 0.0 ||
    varyings.vPathPosition.y > varyings.vPathLength
  ) {
    if (varyings.vJointType > 0.5 && length(varyings.vCornerOffset) > 1.0) {
      discard;
    }
    if (
      varyings.vJointType < 0.5 &&
      varyings.vMiterLength > path.miterLimit + 1.0
    ) {
      discard;
    }
  }
#endif

  // Fragment-layer injections that discard pixels must run after analytic coverage derivatives.
  // See TripsLayer, which rejects fragments outside of the active time window at this anchor.
  ${fragmentFilter}
  DECKGL_FILTER_PATH_COLOR();
#ifndef ANTIALIASING
  var color = varyings.vColor;
  let pathCoverage = 1.0;
#endif
  ${colorFilter}
  DECKGL_PATH_STYLE_COLOR(&color, varyings.vPathPosition, pathCoverage);
  ${pickingFilter}
  DECKGL_FILTER_COLOR(&color, fragmentGeometry);
  return deckgl_premultiplied_alpha(color);
}
`;
}

export const shaderWGSL = makePathShaderWGSL();
