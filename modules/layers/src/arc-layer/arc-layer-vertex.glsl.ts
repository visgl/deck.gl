// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default `\
#version 300 es
#define SHADER_NAME arc-layer-vertex-shader

in vec4 instanceSourceColors;
in vec4 instanceTargetColors;
in vec3 instanceSourcePositions;
in vec3 instanceSourcePositions64Low;
in vec3 instanceTargetPositions;
in vec3 instanceTargetPositions64Low;
in float instanceWidths;
in float instanceHeights;
in float instanceTilts;

out vec4 vColor;
out vec2 uv;
out float isValid;

float paraboloid(float distance, float sourceZ, float targetZ, float ratio) {
  // d: distance on the xy plane
  // r: ratio of the current point
  // p: ratio of the peak of the arc
  // h: height multiplier
  // z = f(r) = sqrt(r * (p * 2 - r)) * d * h
  // f(0) = 0
  // f(1) = dz

  float deltaZ = targetZ - sourceZ;
  float dh = distance * instanceHeights;
  if (dh == 0.0) {
    return sourceZ + deltaZ * ratio;
  }
  float unitZ = deltaZ / dh;
  float p2 = unitZ * unitZ + 1.0;

  // sqrt does not deal with negative values, manually flip source and target if delta.z < 0
  float dir = step(deltaZ, 0.0);
  float z0 = mix(sourceZ, targetZ, dir);
  float r = mix(ratio, 1.0 - ratio, dir);
  return sqrt(r * (p2 - r)) * dh + z0;
}

// offset vector by strokeWidth pixels
// offset_direction is -1 (left) or 1 (right)
vec2 getExtrusionOffset(vec2 line_clipspace, float offset_direction, float width) {
  // normalized direction of the line
  vec2 dir_screenspace = normalize(line_clipspace * project.viewportSize);
  // rotate by 90 degrees clockwise so the strip (-1 side first) winds counter-clockwise
  dir_screenspace = vec2(dir_screenspace.y, -dir_screenspace.x);

  return dir_screenspace * offset_direction * width / 2.0;
}

float getSegmentRatio(float index) {
  return smoothstep(0.0, 1.0, index / (arc.numSegments - 1.0));
}

vec3 interpolateFlat(vec3 source, vec3 target, float segmentRatio) {
  float distance = length(source.xy - target.xy);
  float baseline = 0.0;
  float z;
  if (arc.absoluteHeight) {
    baseline = mix(source.z, target.z, segmentRatio);
    z = 4.0 * segmentRatio * (1.0 - segmentRatio) * project_size(instanceHeights);
  } else {
    z = paraboloid(distance, source.z, target.z, segmentRatio);
  }

  float tiltAngle = radians(instanceTilts);
  vec2 tiltDirection = (target.xy - source.xy) / max(distance, 1e-10);
  vec2 tilt = vec2(-tiltDirection.y, tiltDirection.x) * z * sin(tiltAngle);

  return vec3(
    mix(source.xy, target.xy, segmentRatio) + tilt,
    baseline + z * cos(tiltAngle)
  );
}

/* Great circle interpolation
 * http://www.movable-type.co.uk/scripts/latlong.html
 */

// When both the angular distance and the longitude difference are below this angle (about 640 m),
// the great circle stays within 4 mm of the straight line in longitude and latitude, and 32-bit
// spherical interpolation can't resolve the segments.
const float SHORT_ARC_ANGLE = 1e-4;

// Longitude and latitude offset from source to target, including the 64-bit low parts.
vec2 getShortArcOffset() {
  vec2 offset = instanceTargetPositions.xy - instanceSourcePositions.xy;
  // Cross the antimeridian the short way, before adding the low parts that a sum near 360 would lose
  offset.x -= 360.0 * round(offset.x / 360.0);
  return offset + (instanceTargetPositions64Low.xy - instanceSourcePositions64Low.xy);
}

// Wraps a longitude into [-180, 180]. Only longitudes beyond +-180 move, so that +-180 itself
// doesn't depend on how round() breaks ties.
float wrapLongitude(float longitude) {
  return longitude - 360.0 * ceil((abs(longitude) - 180.0) / 360.0) * sign(longitude);
}
float getAngularDist (vec2 source, vec2 target) {
  vec2 sourceRadians = radians(source);
  vec2 targetRadians = radians(target);
  vec2 sin_half_delta = sin((sourceRadians - targetRadians) / 2.0);
  vec2 shd_sq = sin_half_delta * sin_half_delta;

  float a = shd_sq.y + cos(sourceRadians.y) * cos(targetRadians.y) * shd_sq.x;
  return 2.0 * asin(sqrt(a));
}

vec3 interpolateGreatCircle(vec3 source, vec3 target, vec3 source3D, vec3 target3D, float angularDist, float t) {
  vec2 lngLat;

  // if the angularDist is PI, linear interpolation is applied. otherwise, use spherical interpolation
  if(abs(angularDist - PI) < 0.001) {
    lngLat = (1.0 - t) * source.xy + t * target.xy;
  } else {
    float a = sin((1.0 - t) * angularDist);
    float b = sin(t * angularDist);
    vec3 p = source3D.yxz * a + target3D.yxz * b;
    lngLat = degrees(vec2(atan(p.y, -p.x), atan(p.z, length(p.xy))));
  }

  float z = arc.absoluteHeight
    ? mix(source.z, target.z, t) + 4.0 * t * (1.0 - t) * instanceHeights
    : paraboloid(angularDist * EARTH_RADIUS, source.z, target.z, t);

  return vec3(lngLat, z);
}

/* END GREAT CIRCLE */

void main(void) {
  geometry.worldPosition = instanceSourcePositions;
  geometry.worldPositionAlt = instanceTargetPositions;

  /*
  *  --(i, -1)-----------_(i+1, -1)--
  *       |          _,-"  |
  *       o      _,-"      o
  *       |  _,-"          |
  *  --(i, 1)"-------------(i+1, 1)--
  */
  float segmentIndex = float(gl_VertexID / 2);
  float segmentSide = mod(float(gl_VertexID), 2.) == 0. ? -1. : 1.;
  float segmentRatio = getSegmentRatio(segmentIndex);
  float prevSegmentRatio = getSegmentRatio(max(0.0, segmentIndex - 1.0));
  float nextSegmentRatio = getSegmentRatio(min(arc.numSegments - 1.0, segmentIndex + 1.0));

  // if it's the first point, use next - current as direction
  // otherwise use current - prev
  float indexDir = mix(-1.0, 1.0, step(segmentIndex, 0.0));
  isValid = 1.0;

  uv = vec2(segmentRatio, segmentSide);
  geometry.uv = uv;
  geometry.pickingColor = picking_getPickingColorFromIndex(uint(gl_InstanceID) + arc.rowIndexOffset);

  vec4 curr;
  vec4 next;
  vec3 source;
  vec3 target;

  if ((arc.greatCircle || project.projectionMode == PROJECTION_MODE_GLOBE) && project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC && project.projectionMode != PROJECTION_MODE_GEODETIC_OFFSETS) {
    source = project_globe_(vec3(instanceSourcePositions.xy, 0.0));
    target = project_globe_(vec3(instanceTargetPositions.xy, 0.0));
    float angularDist = getAngularDist(instanceSourcePositions.xy, instanceTargetPositions.xy);
    vec2 shortArcOffset = getShortArcOffset();
    bool isShortArc =
      angularDist < SHORT_ARC_ANGLE && abs(radians(shortArcOffset.x)) < SHORT_ARC_ANGLE;
    vec2 shortArcSource = vec2(wrapLongitude(instanceSourcePositions.x), instanceSourcePositions.y);
    float shortArcCrossing = 0.0;
    float shortArcCrossingRatio = -1.0;
    if (isShortArc) {
      // The 32-bit endpoints can round to the same point, so measure the arc from the offset
      angularDist = length(radians(shortArcOffset) * vec2(cos(radians(shortArcSource.y)), 1.0));

      // Split at the antimeridian where the exact longitude crosses it, as flat arcs do. The 32-bit
      // longitudes are too coarse near 180 to locate the crossing.
      float positiveRatio = ((180.0 - shortArcSource.x) - instanceSourcePositions64Low.x) / shortArcOffset.x;
      float negativeRatio = ((-180.0 - shortArcSource.x) - instanceSourcePositions64Low.x) / shortArcOffset.x;
      bool crossesPositive = positiveRatio >= 0.0 && positiveRatio <= 1.0;
      shortArcCrossing = crossesPositive ? 180.0 : -180.0;
      shortArcCrossingRatio = crossesPositive ? positiveRatio : negativeRatio;
      if (prevSegmentRatio <= shortArcCrossingRatio && nextSegmentRatio > shortArcCrossingRatio) {
        isValid = 0.0;
        indexDir = segmentRatio > shortArcCrossingRatio ? 1.0 : -1.0;
        segmentRatio = shortArcCrossingRatio;
      }
    }

    vec3 prevPos = interpolateGreatCircle(instanceSourcePositions, instanceTargetPositions, source, target, angularDist, prevSegmentRatio);
    vec3 currPos = interpolateGreatCircle(instanceSourcePositions, instanceTargetPositions, source, target, angularDist, segmentRatio);
    vec3 nextPos = interpolateGreatCircle(instanceSourcePositions, instanceTargetPositions, source, target, angularDist, nextSegmentRatio);

    if (isShortArc) {
      // Already split above
    } else if (abs(currPos.x - prevPos.x) > 180.0) {
      indexDir = -1.0;
      isValid = 0.0;
    } else if (abs(currPos.x - nextPos.x) > 180.0) {
      indexDir = 1.0;
      isValid = 0.0;
    }
    nextPos = indexDir < 0.0 ? prevPos : nextPos;
    nextSegmentRatio = indexDir < 0.0 ? prevSegmentRatio : nextSegmentRatio;

    if (isValid == 0.0 && !isShortArc) {
      // split at the 180th meridian
      nextPos.x += nextPos.x > 0.0 ? -360.0 : 360.0;
      float t = ((currPos.x > 0.0 ? 180.0 : -180.0) - currPos.x) / (nextPos.x - currPos.x);
      currPos = mix(currPos, nextPos, t);
      segmentRatio = mix(segmentRatio, nextSegmentRatio, t);
    }

    vec3 currPos64Low = mix(instanceSourcePositions64Low, instanceTargetPositions64Low, segmentRatio);
    vec3 nextPos64Low = mix(instanceSourcePositions64Low, instanceTargetPositions64Low, nextSegmentRatio);

    if (isShortArc) {
      // Interpolate linearly and keep the rounding error of each 32-bit position in its low part
      vec2 currOffset = shortArcOffset * segmentRatio;
      vec2 nextOffset = shortArcOffset * nextSegmentRatio;
      currPos.xy = shortArcSource + currOffset;
      nextPos.xy = shortArcSource + nextOffset;
      currPos64Low.xy = (shortArcSource - currPos.xy) + currOffset + instanceSourcePositions64Low.xy;
      nextPos64Low.xy = (shortArcSource - nextPos.xy) + nextOffset + instanceSourcePositions64Low.xy;

      // Move the part of the arc outside [-180, 180] across the antimeridian
      bool isCrossing = shortArcCrossingRatio >= 0.0 && shortArcCrossingRatio <= 1.0;
      bool isLeaving = shortArcOffset.x * shortArcCrossing > 0.0;
      bool isCurrAfter = isValid == 0.0 ? indexDir > 0.0 : segmentRatio > shortArcCrossingRatio;
      bool isNextAfter = nextSegmentRatio > shortArcCrossingRatio;
      if (isCrossing && isCurrAfter == isLeaving) currPos.x -= 2.0 * shortArcCrossing;
      if (isCrossing && isNextAfter == isLeaving) nextPos.x -= 2.0 * shortArcCrossing;
    }
  
    curr = project_position_to_clipspace(currPos, currPos64Low, vec3(0.0), geometry.position);
    next = project_position_to_clipspace(nextPos, nextPos64Low, vec3(0.0));
  
  } else {
    vec3 source_world = instanceSourcePositions;
    vec3 target_world = instanceTargetPositions;
    if (arc.useShortestPath) {
      source_world.x = mod(source_world.x + 180., 360.0) - 180.;
      target_world.x = mod(target_world.x + 180., 360.0) - 180.;

      float deltaLng = target_world.x - source_world.x;
      if (deltaLng > 180.) target_world.x -= 360.;
      if (deltaLng < -180.) source_world.x -= 360.;
    }
    source = project_position(source_world, instanceSourcePositions64Low);
    target = project_position(target_world, instanceTargetPositions64Low);

    // common x at longitude=-180
    float antiMeridianX = 0.0;

    if (arc.useShortestPath) {
      if ((project.projectionMode == PROJECTION_MODE_WEB_MERCATOR_AUTO_OFFSET || project.projectionMode == PROJECTION_MODE_GEODETIC_OFFSETS)) {
        antiMeridianX = -(project.coordinateOrigin.x + 180.) / 360. * TILE_SIZE;
      }
      float thresholdRatio = (antiMeridianX - source.x) / (target.x - source.x);

      if (prevSegmentRatio <= thresholdRatio && nextSegmentRatio > thresholdRatio) {
        isValid = 0.0;
        indexDir = sign(segmentRatio - thresholdRatio);
        segmentRatio = thresholdRatio;
      }
    }

    nextSegmentRatio = indexDir < 0.0 ? prevSegmentRatio : nextSegmentRatio;
    vec3 currPos = interpolateFlat(source, target, segmentRatio);
    vec3 nextPos = interpolateFlat(source, target, nextSegmentRatio);

    if (arc.useShortestPath) {
      if (nextPos.x < antiMeridianX) {
        currPos.x += TILE_SIZE;
        nextPos.x += TILE_SIZE;
      }
    }

    curr = project_common_position_to_clipspace(vec4(currPos, 1.0));
    next = project_common_position_to_clipspace(vec4(nextPos, 1.0));
    geometry.position = vec4(currPos, 1.0);
  }

  // Multiply out width and clamp to limits
  // mercator pixels are interpreted as screen pixels
  float widthPixels = clamp(
    project_size_to_pixel(instanceWidths * arc.widthScale, arc.widthUnits),
    arc.widthMinPixels, arc.widthMaxPixels
  );

  // extrude
  vec3 offset = vec3(
    getExtrusionOffset((next.xy - curr.xy) * indexDir, segmentSide, widthPixels),
    0.0);
  DECKGL_FILTER_SIZE(offset, geometry);
#ifdef ANTIALIASING
  float halfWidthPixels = length(offset.xy);
  if (halfWidthPixels > 0.0) {
    // The coverage ramp is centered on the declared edge. Extend the rasterized envelope by half
    // a device pixel so fragments on the outside half of the ramp are generated too.
    float coverageScale = 1.0 + 0.5 / project.devicePixelRatio / halfWidthPixels;
    offset.xy *= coverageScale;
    uv.y *= coverageScale;
  }
  geometry.uv = uv;
#endif
  DECKGL_FILTER_GL_POSITION(curr, geometry);
  gl_Position = curr + vec4(project_pixel_size_to_clipspace(offset.xy), 0.0, 0.0);

  vec4 color = mix(instanceSourceColors, instanceTargetColors, segmentRatio);
  vColor = vec4(color.rgb, color.a * layer.opacity);
  DECKGL_FILTER_COLOR(vColor, geometry);
}
`;
