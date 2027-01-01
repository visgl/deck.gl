// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {UNIT} from '../../lib/constants';
import {COORDINATE_SYSTEM, PROJECTION_MODE} from './constants';

const COORDINATE_SYSTEM_GLSL_CONSTANTS = Object.entries(COORDINATE_SYSTEM)
  .map(([name, value]) => `const int COORDINATE_SYSTEM_${name} = ${value};`)
  .join('');
const PROJECTION_MODE_GLSL_CONSTANTS = Object.keys(PROJECTION_MODE)
  .map(key => `const int PROJECTION_MODE_${key} = ${PROJECTION_MODE[key]};`)
  .join('');
const UNIT_GLSL_CONSTANTS = Object.keys(UNIT)
  .map(key => `const int UNIT_${key.toUpperCase()} = ${UNIT[key]};`)
  .join('');

export const projectGLSL = /* glsl */ `\
${COORDINATE_SYSTEM_GLSL_CONSTANTS}
${PROJECTION_MODE_GLSL_CONSTANTS}
${UNIT_GLSL_CONSTANTS}

layout(std140) uniform projectUniforms {
  bool wrapLongitude;
  int coordinateFrame;
  vec3 commonUnitsPerMeter;
  int projectionMode;
  float scale;
  vec3 commonUnitsPerWorldUnit;
  vec3 commonUnitsPerWorldUnit2;
  vec4 center;
  mat4 modelMatrix;
  mat4 viewProjectionMatrix;
  vec2 viewportSize;
  float devicePixelRatio;
  float focalDistance;
  vec3 cameraPosition;
  vec3 coordinateOrigin;
  vec3 commonOrigin;
  int sizeScaleSize;
  vec4 sizeScaleTransform;
  int globeRelative;
  vec4 globeOriginTrig;
  vec3 globeLayerOffset;
  vec4 globeLongitudeWrap;
} project;


const float TILE_SIZE = 512.0;
const float PI = 3.1415926536;
const float WORLD_SCALE = TILE_SIZE / (PI * 2.0);
const vec3 ZERO_64_LOW = vec3(0.0);
const float EARTH_RADIUS = 6370972.0; // meters
const float GLOBE_RADIUS = 256.0;

// Absolute globe position of a common position. Under a camera-relative globe, common positions
// are relative to project.commonOrigin; this adds it back, in float32. Use it only for directions,
// occlusion and texture lookups, never for the projected position.
vec3 project_globe_absolute_(vec3 commonPosition) {
  return project.globeRelative != 0 ? commonPosition + project.commonOrigin : commonPosition;
}

// returns an adjustment factor for uCommonUnitsPerMeter
float project_size_at_latitude(float lat) {
  float y = clamp(lat, -89.9, 89.9);
  return 1.0 / cos(radians(y));
}

float project_size() {
  if (project.projectionMode == PROJECTION_MODE_WEB_MERCATOR &&
    project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC) {

    // uCommonUnitsPerMeter in low-zoom Web Mercator is non-linear
    // Adjust by 1 / cos(latitude)
    // If geometry.position (vertex in common space) is populated, use it
    // Otherwise use geometry.worldPosition (anchor in world space)

    if (geometry.position.w == 0.0) {
      return project_size_at_latitude(geometry.worldPosition.y);
    }

    // latitude from common y: 2.0 * (atan(exp(y / TILE_SIZE * 2.0 * PI - PI)) - PI / 4.0)
    // Taylor series of 1 / cos(latitude)
    // Max error < 0.003

    float y = geometry.position.y / TILE_SIZE * 2.0 - 1.0;
    float y2 = y * y;
    float y4 = y2 * y2;
    float y6 = y4 * y2;
    return 1.0 + 4.9348 * y2 + 4.0587 * y4 + 1.5642 * y6;
  }
  return 1.0;
}

#ifdef USE_EXTERNAL_PROJECTION
// Nearest-texel Taylor reconstruction: R=scalar XY scale, GB=slopes per sampler
// unit, A=Z scale. R=0 marks invalid samples. One fetch preserves instance aspect ratio.
// Alternatives if discontinuities/accuracy become visible: blend four local Taylor
// estimates for continuity, or use four-fetch bicubic Hermite with a mixed derivative
// for higher accuracy (which would require moving Z scale out of A).
uniform highp usampler2D project_sizeScaleTexture;
vec3 project_external_size_scale_at(vec2 mapPosition) {
  if (project.sizeScaleSize <= 0) return project.commonUnitsPerMeter;
  vec2 samplePosition = mapPosition * project.sizeScaleTransform.xy + project.sizeScaleTransform.zw;
  if (any(lessThan(samplePosition, vec2(0.0))) || any(greaterThan(samplePosition, vec2(512.0)))) return project.commonUnitsPerMeter;
  ivec2 dimensions = textureSize(project_sizeScaleTexture, 0);
  ivec2 index = clamp(ivec2(floor(samplePosition / 512.0 * vec2(dimensions))), ivec2(0), dimensions - 1);
  vec4 texel = uintBitsToFloat(texelFetch(project_sizeScaleTexture, index, 0));
  if (texel.r <= 0.0) return project.commonUnitsPerMeter;
  vec2 center = (vec2(index) + 0.5) * 512.0 / vec2(dimensions);
  float scale = texel.r + dot(texel.gb, samplePosition - center);
  // Steep local curves can overshoot; retain the measured positive center scale.
  if (!(scale > 0.0) || isinf(scale) || isnan(scale)) scale = texel.r;
  return vec3(scale, scale, texel.a * scale / texel.r) * project.commonUnitsPerWorldUnit;
}

vec3 project_external_size_scale() {
  return project_external_size_scale_at(geometry.position.w == 0.0
    ? (project.modelMatrix * vec4(geometry.worldPosition, 1.0)).xy + project.commonOrigin.xy / project.commonUnitsPerWorldUnit.xy - project.coordinateOrigin.xy : (geometry.position.xy + project.commonOrigin.xy) / project.commonUnitsPerWorldUnit.xy);
}

#endif

float project_size_at_latitude(float meters, float lat) {
  return meters * project.commonUnitsPerMeter.z * project_size_at_latitude(lat);
}

//
// Scaling offsets - scales meters to "world distance"
// The scalar overload preserves aspect ratio; vector overloads support per-axis scales.
//
float project_size(float meters) {
  // For scatter relevant
#ifdef USE_EXTERNAL_PROJECTION
  if (project.projectionMode == PROJECTION_MODE_CUSTOM_GEOSPATIAL) return meters * project_external_size_scale().z;
#endif
  return meters * project.commonUnitsPerMeter.z * project_size();
}

vec2 project_size(vec2 meters) {
#ifdef USE_EXTERNAL_PROJECTION
  if (project.projectionMode == PROJECTION_MODE_CUSTOM_GEOSPATIAL) return meters * project_external_size_scale().xy;
#endif
  return meters * project.commonUnitsPerMeter.xy * project_size();
}

vec3 project_size(vec3 meters) {
#ifdef USE_EXTERNAL_PROJECTION
  if (project.projectionMode == PROJECTION_MODE_CUSTOM_GEOSPATIAL) return meters * project_external_size_scale();
#endif
  return meters * project.commonUnitsPerMeter * project_size();
}

vec4 project_size(vec4 meters) {
#ifdef USE_EXTERNAL_PROJECTION
  if (project.projectionMode == PROJECTION_MODE_CUSTOM_GEOSPATIAL) return vec4(meters.xyz * project_external_size_scale(), meters.w);
#endif
  return vec4(meters.xyz * project.commonUnitsPerMeter, meters.w);
}

// Get rotation matrix that aligns the z axis with the given up vector
// Find 3 unit vectors ux, uy, uz that are perpendicular to each other and uz == up
// On the globe, ux points east and uy north. Longitude 0 lies on -y and the north pole on +z.
// At a pole, ux is the limit of east along the longitude that up retains; it is +x only when up
// lies exactly on the polar axis.
mat3 project_get_orientation_matrix(vec3 up) {
  vec3 uz = normalize(up);
  // Tangent on XY plane
  float horizontalLength = length(uz.xy);
  vec3 ux = horizontalLength > 0.0 ? vec3(-uz.y, uz.x, 0.0) / horizontalLength : vec3(1.0, 0.0, 0.0);
  vec3 uy = cross(uz, ux);
  return mat3(ux, uy, uz);
}

// East, north and up at the coordinate origin of a layer with meter offsets on the globe
mat3 project_get_meter_offset_orientation_() {
  if (project.globeRelative == 0) {
    return project_get_orientation_matrix(project.commonOrigin);
  }
  // Near a pole, the float32 sum of the view origin and the layer offset loses the longitude
  float sinLambda = project.globeOriginTrig.x;
  float cosLambda = project.globeOriginTrig.y;
  float sinPhi = project.globeOriginTrig.z;
  float cosPhi = project.globeOriginTrig.w;
  return mat3(
    vec3(cosLambda, sinLambda, 0.0),
    vec3(-sinLambda * sinPhi, cosLambda * sinPhi, cosPhi),
    vec3(sinLambda * cosPhi, -cosLambda * cosPhi, sinPhi)
  );
}

bool project_needs_rotation(vec3 commonPosition, out mat3 transform) {
  if (project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS) {
    // Meter offsets lie in the tangent plane at the coordinate origin, as in project_position
    transform = project_get_meter_offset_orientation_();
    return true;
  }
  if (project.projectionMode == PROJECTION_MODE_GLOBE) {
    transform = project_get_orientation_matrix(project_globe_absolute_(commonPosition));
    return true;
  }
  return false;
}

//
// Projecting normal - transform deltas from current coordinate system to
// normals in the worldspace
//
vec3 project_normal(vec3 vector) {
  // Apply model matrix
  vec4 normal_modelspace = project.modelMatrix * vec4(vector, 0.0);
  vec3 n = normalize(normal_modelspace.xyz * project.commonUnitsPerMeter);
  mat3 rotation;
  // On the globe, a layer calls this function before it sets the position to avoid the rotation
  bool hasPosition = project.projectionMode != PROJECTION_MODE_GLOBE || geometry.position.w != 0.0;
  if (hasPosition && project_needs_rotation(geometry.position.xyz, rotation)) {
    n = rotation * n;
  }
  return n;
}

vec4 project_offset_(vec4 offset) {
  float dy = offset.y;
  vec3 commonUnitsPerWorldUnit = project.commonUnitsPerWorldUnit + project.commonUnitsPerWorldUnit2 * dy;
  return vec4(offset.xyz * commonUnitsPerWorldUnit, offset.w);
}

//
// Projecting positions - non-linear projection: lnglats => unit tile [0-1, 0-1]
//
vec2 project_mercator_(vec2 lnglat) {
  float x = lnglat.x;
  if (project.wrapLongitude) {
    x = mod(x + 180., 360.0) - 180.;
  }
  float y = clamp(lnglat.y, -89.9, 89.9);
  return vec2(
    radians(x) + PI,
    PI + log(tan_fp32(PI * 0.25 + radians(y) * 0.5))
  ) * WORLD_SCALE;
}

vec3 project_globe_(vec3 lnglatz) {
  float lambda = radians(lnglatz.x);
  float phi = radians(lnglatz.y);
  float cosPhi = cos(phi);
  // Preserve longitude at the poles despite GPU cosine rounding to zero or negative.
  if (abs(lnglatz.y) == 90.0) cosPhi = max(abs(cosPhi), 1e-7);
  float D = (lnglatz.z / EARTH_RADIUS + 1.0) * GLOBE_RADIUS;

  return vec3(
    sin(lambda) * cosPhi,
    -cos(lambda) * cosPhi,
    sin(phi)
  ) * D;
}

// sin and cos of a small angle. GPU sin and cos have an absolute error bound near zero, which is
// a large relative error for the small angle differences of a camera-relative globe.
vec2 project_sin_cos_small_(float x) {
  if (abs(x) > 0.1) {
    return vec2(sin(x), cos(x));
  }
  float x2 = x * x;
  return vec2(
    x * (1.0 - x2 / 6.0 * (1.0 - x2 / 20.0 * (1.0 - x2 / 42.0))),
    1.0 - x2 / 2.0 * (1.0 - x2 / 12.0 * (1.0 - x2 / 30.0))
  );
}

// Camera-relative globe: position on the globe relative to project.commonOrigin, the projection of
// project.coordinateOrigin. The high part minus the origin is exact near the origin. The
// difference identities, for example sin(a) - sin(a0) = 2 sin(h) cos(a0 + h) with h = (a - a0) / 2,
// multiply float32 trigonometry errors by small deltas only. The angle sums use the float64 origin
// trigonometry. The low part enters after the trigonometry, through the derivative at the position:
// a GPU compiler may reassociate (high - origin) + low and lose the low part.
// Across the antimeridian, the longitude is one subtraction from the origin minus or plus 360,
// which is exact near the seam. Subtracting and then adding 360 rounds twice and loses a float32
// step; so does any sum of three terms that the compiler is free to reassociate. The float32 part
// that the origin loses in this step enters with the low part.
vec3 project_globe_relative_(vec3 lnglatz, vec3 lnglatz64Low) {
  float dLng = lnglatz.x - project.coordinateOrigin.x;
  float lngLow = lnglatz64Low.x;
  if (dLng > 180.0) {
    dLng = lnglatz.x - project.globeLongitudeWrap.y;
    lngLow -= project.globeLongitudeWrap.w;
  } else if (dLng < -180.0) {
    dLng = lnglatz.x - project.globeLongitudeWrap.x;
    lngLow -= project.globeLongitudeWrap.z;
  }
  float dLat = lnglatz.y - project.coordinateOrigin.y;
  float hLambda = radians(dLng) * 0.5;
  float hPhi = radians(dLat) * 0.5;
  vec2 scLambda = project_sin_cos_small_(hLambda);
  vec2 scPhi = project_sin_cos_small_(hPhi);
  float sinHL = scLambda.x;
  float cosHL = scLambda.y;
  float sinHP = scPhi.x;
  float cosHP = scPhi.y;
  float sinLambda0 = project.globeOriginTrig.x;
  float cosLambda0 = project.globeOriginTrig.y;
  float sinPhi0 = project.globeOriginTrig.z;
  float cosPhi0 = project.globeOriginTrig.w;

  float dSinLambda = 2.0 * sinHL * (cosLambda0 * cosHL - sinLambda0 * sinHL);
  float dCosLambda = -2.0 * sinHL * (sinLambda0 * cosHL + cosLambda0 * sinHL);
  float dSinPhi = 2.0 * sinHP * (cosPhi0 * cosHP - sinPhi0 * sinHP);
  float dCosPhi = -2.0 * sinHP * (sinPhi0 * cosHP + cosPhi0 * sinHP);

  float sinLambda = sinLambda0 + dSinLambda;
  float cosLambda = cosLambda0 + dCosLambda;
  float sinPhi = sinPhi0 + dSinPhi;
  float cosPhi = cosPhi0 + dCosPhi;

  // Unit sphere position minus the unit sphere position of the origin
  vec3 dUnit = vec3(
    sinLambda * dCosPhi + cosPhi0 * dSinLambda,
    -(cosLambda * dCosPhi + cosPhi0 * dCosLambda),
    dSinPhi
  );
  dUnit += vec3(cosLambda * cosPhi, sinLambda * cosPhi, 0.0) * radians(lngLow) +
    vec3(-sinLambda * sinPhi, cosLambda * sinPhi, cosPhi) * radians(lnglatz64Low.y);
  vec3 unit0 = vec3(sinLambda0 * cosPhi0, -cosLambda0 * cosPhi0, sinPhi0);
  float altitude = lnglatz.z + lnglatz64Low.z;
  float D = (altitude / EARTH_RADIUS + 1.0) * GLOBE_RADIUS;
  // The origin is at altitude 0: D - D0 = altitude * GLOBE_RADIUS / EARTH_RADIUS
  return dUnit * D + unit0 * (altitude / EARTH_RADIUS * GLOBE_RADIUS);
}

// Mercator y of project_mercator_'s latitude clamp: log(tan(PI / 4 + radians(89.9) / 2))
const float MAX_MERCATOR_Y = 7.0439589847;

// Inverse of project_globe_ followed by project_mercator_, without forming lat/lng:
// Mercator y = atanh(sin(lat)) = log((D + |z|) / |xy|), which stays accurate near the poles
vec2 project_globe_to_mercator_(vec3 spherePos) {
  float D = length(spherePos);
  float h = max(length(spherePos.xy), 1e-20);
  float y = sign(spherePos.z) * min(log((D + abs(spherePos.z)) / h), MAX_MERCATOR_Y);
  float x = atan(spherePos.x, -spherePos.y);
  return (vec2(x, y) + PI) * WORLD_SCALE;
}

// Flat common space (Mercator or cartesian) of a common position; identity except under GLOBE.
// For sampling textures or testing bounds produced by a flat viewport. Do not add
// project.commonOrigin to a GLOBE result. Adding a non-flat projection mode: invert it here.
vec2 project_common_position_to_flat(vec3 commonPosition) {
  if ((project.projectionMode == PROJECTION_MODE_GLOBE || project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS)) {
    return project_globe_to_mercator_(project_globe_absolute_(commonPosition));
  }
  return commonPosition.xy;
}

vec2 project_common_position_to_flat(vec4 commonPosition) {
  return project_common_position_to_flat(commonPosition.xyz);
}

// World copy of a flat x nearest to referenceX
float project_wrap_flat_x_(float x, float referenceX) {
  return x - TILE_SIZE * floor((x - referenceX) / TILE_SIZE + 0.5);
}

// Flat position in the world copy nearest to referenceX (e.g. a bounds centre); geospatial only
vec2 project_common_position_to_flat_wrapped(vec3 commonPosition, float referenceX) {
  vec2 flatPosition = project_common_position_to_flat(commonPosition);
  if (project.projectionMode != PROJECTION_MODE_IDENTITY) {
    flatPosition.x = project_wrap_flat_x_(flatPosition.x, referenceX);
  }
  return flatPosition;
}

vec2 project_common_position_to_flat_wrapped(vec4 commonPosition, float referenceX) {
  return project_common_position_to_flat_wrapped(commonPosition.xyz, referenceX);
}

// Flat position continuous across the antimeridian under GLOBE (seam moved opposite referenceX,
// e.g. the camera); identity for flat modes. For periodic patterns.
vec2 project_common_position_to_flat_continuous(vec3 commonPosition, float referenceX) {
  vec2 flatPosition = project_common_position_to_flat(commonPosition);
  if ((project.projectionMode == PROJECTION_MODE_GLOBE || project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS)) {
    flatPosition.x = project_wrap_flat_x_(flatPosition.x, referenceX);
  }
  return flatPosition;
}

vec2 project_common_position_to_flat_continuous(vec4 commonPosition, float referenceX) {
  return project_common_position_to_flat_continuous(commonPosition.xyz, referenceX);
}

//
// Projects positions (defined by project.coordinateFrame) to common space (defined by project.projectionMode)
//
vec4 project_position(vec4 position, vec3 position64Low) {
  vec4 position_world = project.modelMatrix * position;

  // Work around for a Mac+NVIDIA bug https://github.com/visgl/deck.gl/issues/4145
  if (project.projectionMode == PROJECTION_MODE_WEB_MERCATOR) {
    if (project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC) {
      return vec4(
        project_mercator_(position_world.xy),
        project_size_at_latitude(position_world.z, position_world.y),
        position_world.w
      );
    }
    if (project.coordinateFrame == COORDINATE_SYSTEM_PROJECTED) {
      position_world.xyz += project.coordinateOrigin;
    }
  }
  if ((project.projectionMode == PROJECTION_MODE_GLOBE || project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS)) {
    if (project.coordinateFrame == COORDINATE_SYSTEM_GEOCENTRIC) {
      // Globe-centered Cartesian XYZ are meters, not longitude/latitude.
      vec4 position_low = project.modelMatrix * vec4(position64Low, 0.0);
      vec3 position_common = position_world.xyz * project.commonUnitsPerMeter + position_low.xyz * project.commonUnitsPerMeter;
      if (project.globeRelative != 0) {
        // Not camera-relative in float32 yet: the subtraction is in absolute common units
        position_common -= project.commonOrigin;
      }
      return vec4(position_common, position_world.w);
    }
    if (project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC) {
      if (project.globeRelative != 0) {
        vec4 position_low = project.modelMatrix * vec4(position64Low, 0.0);
        return vec4(project_globe_relative_(position_world.xyz, position_low.xyz), position_world.w);
      }
      return vec4(
        project_globe_(position_world.xyz),
        position_world.w
      );
    }
    if (project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS) {
      vec3 layerOrigin = project.globeRelative != 0 ? project.globeLayerOffset : project.commonOrigin;
      mat3 enuMatrix = project_get_meter_offset_orientation_();
      vec3 offsetCommon = (enuMatrix * position_world.xyz) * project.commonUnitsPerMeter;
      return vec4(layerOrigin + offsetCommon, position_world.w);
    }
  }
  if (project.projectionMode == PROJECTION_MODE_WEB_MERCATOR_AUTO_OFFSET) {
    if (project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC) {
      if (abs(position_world.y - project.coordinateOrigin.y) > 0.25) {
        // Too far from the projection center for offset mode to be accurate
        // Only use high parts
        return vec4(
          project_mercator_(position_world.xy) - project.commonOrigin.xy,
          project_size(position_world.z),
          position_world.w
        );
      }
    }
  }
  if (project.projectionMode == PROJECTION_MODE_IDENTITY ||
    project.projectionMode == PROJECTION_MODE_CUSTOM_GEOSPATIAL ||
    (project.projectionMode == PROJECTION_MODE_WEB_MERCATOR_AUTO_OFFSET &&
    (project.coordinateFrame == COORDINATE_SYSTEM_GEODETIC ||
     project.coordinateFrame == COORDINATE_SYSTEM_PROJECTED))) {
    // Subtract high part of 64 bit value. Convert remainder to float32, preserving precision.
    position_world.xyz -= project.coordinateOrigin;
  }

  // Translation is already added to the high parts
  return project_offset_(position_world) + project_offset_(project.modelMatrix * vec4(position64Low, 0.0));
}

vec4 project_position(vec4 position) {
  return project_position(position, ZERO_64_LOW);
}

vec3 project_position(vec3 position, vec3 position64Low) {
  vec4 projected_position = project_position(vec4(position, 1.0), position64Low);
  return projected_position.xyz;
}

vec3 project_position(vec3 position) {
  vec4 projected_position = project_position(vec4(position, 1.0), ZERO_64_LOW);
  return projected_position.xyz;
}

vec2 project_position(vec2 position) {
  vec4 projected_position = project_position(vec4(position, 0.0, 1.0), ZERO_64_LOW);
  return projected_position.xy;
}

vec4 project_common_position_to_clipspace(vec4 position, mat4 viewProjectionMatrix, vec4 center) {
  return viewProjectionMatrix * position + center;
}

//
// Projects from common space coordinates to clip space.
// Uses project.viewProjectionMatrix
//
vec4 project_common_position_to_clipspace(vec4 position) {
  return project_common_position_to_clipspace(position, project.viewProjectionMatrix, project.center);
}

// Returns a clip space offset that corresponds to a given number of screen pixels
vec2 project_pixel_size_to_clipspace(vec2 pixels) {
  vec2 offset = pixels / project.viewportSize * project.devicePixelRatio * 2.0;
  return offset * project.focalDistance;
}

float project_size_to_pixel(float meters) {
  return project_size(meters) * project.scale;
}
vec2 project_size_to_pixel(vec2 meters) {
  return project_size(meters) * project.scale;
}
float project_size_to_pixel(float size, int unit) {
  if (unit == UNIT_METERS) return project_size_to_pixel(size);
  if (unit == UNIT_COMMON) return size * project.scale;
  // UNIT_PIXELS
  return size;
}
float project_pixel_size(float pixels) {
  return pixels / project.scale;
}
vec2 project_pixel_size(vec2 pixels) {
  return pixels / project.scale;
}

// True when the globe hides commonPosition from the camera: the segment from the camera to the
// position passes through the sphere. Exact for positions at any altitude, so a point above the
// surface stays visible past the horizon of the ground below it. Always false for flat projections.
bool project_globe_is_occluded(vec3 commonPosition) {
  if (!(project.projectionMode == PROJECTION_MODE_GLOBE || project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS)) {
    return false;
  }
  // The globe centre is at the absolute origin
  vec3 eye = project_globe_absolute_(project.cameraPosition);
  vec3 ray = project_globe_absolute_(commonPosition) - eye;
  float rayLength2 = dot(ray, ray);
  if (rayLength2 == 0.0) {
    return false;
  }
  // Closest approach of the segment to the globe centre, before reaching the position
  float t = clamp(-dot(eye, ray) / rayLength2, 0.0, 1.0);
  vec3 closest = eye + ray * t;
  return t < 1.0 && dot(closest, closest) < GLOBE_RADIUS * GLOBE_RADIUS;
}

// Distance from eye along the unit direction to the first globe surface point, or fallback
float project_globe_ray_distance_(vec3 eye, vec3 direction, float fallback) {
  float b = dot(eye, direction);
  float discriminant = b * b - dot(eye, eye) + GLOBE_RADIUS * GLOBE_RADIUS;
  if (discriminant < 0.0) {
    return fallback;
  }
  float distance = -b - sqrt(discriminant);
  return distance > 0.0 ? distance : fallback;
}

// Screen-space radius, in pixels, that a billboard is assumed to cover around its anchor
#define GLOBE_BILLBOARD_FOOTPRINT_PIXELS 64.0

// Clip-space position for a billboard anchored at commonPosition. Under GLOBE the billboard is
// moved toward the camera by the amount the globe surface rises within its footprint, so the
// curve of the globe does not clip a sprite whose anchor is visible. The shift is the same at
// every altitude for a given anchor direction, except near the near plane, so sprites keep their
// order against each other. It is zero where the surface faces the camera. It is not zero where the surface is
// foreshortened: it grows with the grazing angle, about 1.8 km at zoom 12 with pitch 60, so other
// 3D geometry that is in front of the anchor by less than the shift no longer hides the sprite.
// Pair with project_globe_is_occluded, which hides the sprite once the anchor itself is behind
// the globe. Identity for flat projections.
vec4 project_globe_billboard_clipspace(vec4 clipPosition, vec3 commonPosition) {
  if (!(project.projectionMode == PROJECTION_MODE_GLOBE || project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS)) {
    return clipPosition;
  }
  // The globe centre is at the absolute origin. The final shift is a translation, so it applies
  // to the input position in its own (possibly camera-relative) frame.
  vec3 eye = project_globe_absolute_(project.cameraPosition);
  vec3 ray = project_globe_absolute_(commonPosition) - eye;
  float anchorDistance = length(ray);
  if (anchorDistance == 0.0) {
    return clipPosition;
  }
  vec3 direction = ray / anchorDistance;
  // On screen, the surface is nearest toward the point of the globe below the camera
  vec3 inward = -eye - dot(-eye, direction) * direction;
  float inwardLength = length(inward);
  if (inwardLength == 0.0) {
    return clipPosition;
  }
  // Ray through the inward edge of the footprint
  float footprint = project_pixel_size(GLOBE_BILLBOARD_FOOTPRINT_PIXELS);
  vec3 edgeDirection = normalize(ray + inward / inwardLength * footprint);
  float surfaceDistance = project_globe_ray_distance_(eye, direction, anchorDistance);
  float edgeDistance = project_globe_ray_distance_(eye, edgeDirection, surfaceDistance);
  float shift = surfaceDistance - edgeDistance;
  if (shift <= 0.0) {
    return clipPosition;
  }
  vec4 shiftedClip = project_common_position_to_clipspace(vec4(commonPosition - direction * shift, 1.0));
  // Stop just before the near plane, which would otherwise clip a billboard far above the globe.
  // The limit is a part of the way, so sprites at different altitudes keep their order. Clip space
  // is linear along the ray
  float nearGap = clipPosition.z + clipPosition.w;
  float shiftedGap = shiftedClip.z + shiftedClip.w;
  float fraction = clamp(0.99 * nearGap / max(nearGap - shiftedGap, 1e-30), 0.0, 1.0);
  shiftedClip = mix(clipPosition, shiftedClip, fraction);
  clipPosition.z = shiftedClip.z / shiftedClip.w * clipPosition.w;
  return clipPosition;
}
`;
