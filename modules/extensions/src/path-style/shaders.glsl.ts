// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * Dash shader injections for PathLayer, ScatterplotLayer and TextBackgroundLayer.
 *
 * PathLayer dash math crosses three coordinate spaces:
 *
 * 1. **Common space** — the private metric updater accumulates distance over normalized
 *    PathTessellator geometry, and `instanceDashOffsets` carries it to the shader. In source
 *    distance mode the attribute can also carry source distances in meters. The public
 *    scalar `getDashOffsets` helper remains available for compatibility but does not back the
 *    managed attribute.
 * 2. **Screen pixels** — the common basis for reconciling flat and billboard extrusion.
 *    At the dash injection point, the pre-offset stroke half-width is in common units for a
 *    flat path but pixels for a billboarded path, whose conversion also includes
 *    `project.focalDistance`.
 * 3. **Half-widths along the path** — the units of `vDashSegment.x`, tested by the fragment
 *    shader. One unit spans `dashWidthPixels` screen pixels.
 *
 * Convert explicitly whenever a value crosses these spaces. Mixing them directly makes dash
 * period or phase depend on billboard, elevation, or offset configuration.
 */
export type Defines = {
  // Defines added to the assembled shader variants.
  /**
   * Continue dash phase across the complete path.
   */
  DASH_MODE_PATH?: boolean;
  /** Use source distances in meters for whole-path dash phase and segment length. */
  DASH_SOURCE_DISTANCE?: boolean;
  /**
   * Set whenever the dash shaders are injected. It guards PathLayer's additional arclength
   * varyings and the dash stage of the shared PathStyle pipeline.
   */
  DASH_ENABLED?: boolean;
  /**
   * Set when PathStyleExtension offset shaders remap the path-width coordinate.
   */
  PATH_STYLE_OFFSET?: boolean;
};

/**
 * Ordered PathStyle coordinate pipeline shared by the dash and offset capabilities.
 *
 * Offset rendering temporarily widens PathLayer's geometry so the shifted stroke fits inside the
 * generated mesh. This stage first maps PathLayer's varyings back to the pre-offset stroke, then
 * derives dash coordinates from that width. Keeping both operations in one injection
 * avoids making their result depend on the order in which the capability shaders are merged.
 * It also owns their deferred fragment rejection, after PathLayer has evaluated derivatives.
 */
export const pathStylePipelineInjections = {
  'glsl:vs:#main-end': `
#ifdef PATH_STYLE_OFFSET
  float offsetWidth = abs(instanceOffsets * 2.0) + 1.0;
  float offsetDir = sign(instanceOffsets);
  vPathPosition.x = (vPathPosition.x + offsetDir) * offsetWidth - offsetDir;
  vPathPosition.y *= offsetWidth;
  vPathLength *= offsetWidth;
#ifdef DASH_ENABLED
  vDashSegment *= offsetWidth;
#endif
#endif

#ifdef DASH_ENABLED
// DECKGL_FILTER_SIZE may have widened width for offset geometry. Dash coordinates are measured
// against the pre-offset stroke, so recover its half-width before converting dash units.
float strokeHalfWidth = width.x;
#ifdef PATH_STYLE_OFFSET
strokeHalfWidth /= offsetWidth;
#endif

// How many screen pixels one unit of vDashSegment.x covers. Flat paths extrude in common space;
// billboarded paths extrude in clip space, whose conversion also includes focalDistance.
float dashWidthPixels = path.billboard
  ? strokeHalfWidth * project.focalDistance
  : strokeHalfWidth * project.scale;
float strokeHalfWidthPixels = path.billboard
  ? strokeHalfWidth
  : strokeHalfWidth * project.scale;

// Convert every public dash unit to the half-width coordinate used by the fragment shader.
// Keep the cases in sync with DASH_UNITS in path-style-extension.ts.
float dashUnitPixels = strokeHalfWidthPixels;
if (pathStyle.dashUnits == 1) {
  dashUnitPixels = 1.0;
} else if (pathStyle.dashUnits == 2) {
  dashUnitPixels = project_size_to_pixel(1.0);
} else if (pathStyle.dashUnits == 3) {
  dashUnitPixels = project.scale;
}
pathStyle_dashArray = instanceDashArrays * (dashUnitPixels / dashWidthPixels);

#ifdef DASH_MODE_PATH
#ifdef DASH_SOURCE_DISTANCE
vec2 dashOffsetAndLength;
bool isPhaseReduced = false;
if (instanceDashOffsets.z == -2.0) {
  // GPU-only fallback uses each segment's rendered length.
  dashOffsetAndLength = vec2(0.0, vDashSegment.y);
} else if (instanceDashOffsets.z < 0.0) {
  // Use the row's rendered distances in common space.
  dashOffsetAndLength = (instanceDashOffsets.xy * project.scale) / dashWidthPixels;
} else {
  float unitsPerMeter = project_size_to_pixel(1.0) / dashWidthPixels;
  vec2 sourceDashArray = pathStyle.dashUnits == 2
    ? instanceDashArrays
    : pathStyle_dashArray / unitsPerMeter;
  // Reduce the phase in source meters. Both ends of a segment then have the same phase. After a
  // conversion, rounding can put one end at the start of a period and the other one at its end.
  float sourcePeriod = sourceDashArray.x + sourceDashArray.y;
  if (pathStyle.dashAlignMode != 0.0 && sourceDashArray.y > 0.0) {
    sourcePeriod = instanceDashOffsets.y / max(round(instanceDashOffsets.y / sourcePeriod), 1.0);
    sourceDashArray.x = min(sourceDashArray.x, sourcePeriod);
    sourceDashArray.y = sourcePeriod - sourceDashArray.x;
  }
  // The fragment shader fits the pattern again. One fitted period as the length keeps this period.
  dashOffsetAndLength = vec2(
    sourcePeriod > 0.0 ? mod(instanceDashOffsets.x, sourcePeriod) : 0.0,
    sourcePeriod
  );
  // Keep vDashSegment in rendered half-widths so it matches vPathPosition.x at rounded caps.
  float renderedPerMeter = vDashSegment.y > 0.0 && instanceDashOffsets.z > 0.0
    ? vDashSegment.y / instanceDashOffsets.z
    : unitsPerMeter;
  pathStyle_dashArray = sourceDashArray * renderedPerMeter;
  dashOffsetAndLength *= renderedPerMeter;
  isPhaseReduced = true;
  if (vDashSegment.y > 0.0 && instanceDashOffsets.z <= 0.0) {
    // A segment with no source length keeps the dash phase of its start.
    dashOffsetAndLength.x -= vDashSegment.x;
  }
}
#else
// instanceDashOffsets accumulates common-space distance on the CPU. Convert it to pixels, then
// divide by the pixel half-width so both extrusion branches use the same dash coordinate.
vec2 dashOffsetAndLength = (instanceDashOffsets * project.scale) / dashWidthPixels;
#endif
pathStyle_dashPathLength = dashOffsetAndLength.y;

// Reduce the phase into the first period here rather than in the fragment shader. On a long
// path at high zoom the raw offset reaches into the millions, and adding the much smaller
// vDashSegment.x to it in fp32 loses the latter entirely, freezing the pattern mid-segment.
// The dash function is periodic, so this discards nothing - but it has to be reduced modulo
// whichever period the fragment stage will actually test against, hence dashAlignMode here.
float dashUnitLength = pathStyle_dashArray.x + pathStyle_dashArray.y;
float dashPeriod = pathStyle.dashAlignMode == 0.0
  ? dashUnitLength
  : pathStyle_dashPathLength / max(round(pathStyle_dashPathLength / max(dashUnitLength, 0.0001)), 1.0);
pathStyle_dashOffset = dashPeriod > 0.0 ? mod(dashOffsetAndLength.x, dashPeriod) : 0.0;
#ifdef DASH_SOURCE_DISTANCE
if (isPhaseReduced) {
  pathStyle_dashOffset = dashOffsetAndLength.x;
}
#endif
#else
pathStyle_dashOffset = 0.0;
pathStyle_dashPathLength = 0.0;
#endif
#endif
`,
  'glsl:fs:#main-end': `
#ifdef DASH_ENABLED
  // PathLayer computes analytic-edge derivatives in its fragment body. A discard in
  // #main-start can remove helper invocations and make those derivatives undefined, so all
  // dash-related termination is deferred until the layer has completed that work.
  #ifdef ANTIALIASING
  if (inRoundedDashGap) {
    // The rounded dash cap and PathLayer silhouette are two geometric constraints on the
    // same fragment. Intersect their coverage instead of multiplying two edge ramps; at the
    // cap/body shoulder both ramps are half covered and multiplication would create a dark
    // quarter-covered notch. Keep the sub-pixel duty cycle separable from the path silhouette.
    float pathCoverage = smoothedge(0.0, edgePixels);
    float resolvedCapMultiplier =
      min(pathCoverage, roundedDashResolvedCoverage) / max(pathCoverage, 1e-6);
    dashCoverage = mix(
      resolvedCapMultiplier,
      roundedDashDutyCycle,
      roundedDashSubPixelBlend
    );
  }
  #endif
  if (shouldDiscardDash) {
    discard;
  }
  fragColor.a *= dashCoverage;
#endif
#ifdef PATH_STYLE_OFFSET
#ifndef ANTIALIASING
  // With analytic antialiasing, PathLayer evaluates this boundary using the remapped
  // vPathPosition and retains the complete centered coverage ramp. The hard clip remains for
  // the original non-AA path.
  if (abs(vPathPosition.x) > 1.0) {
    discard;
  }
#endif
#endif
`
};

export const dashInjections = {
  'glsl:vs:#decl': `
// Also declared in the fragment stage. The vertex stage needs dashAlignMode so that it can
// reduce the dash phase modulo the same period the fragment stage will test against, and
// dashUnits to scale the dash array into that period's units.
layout(std140) uniform pathStyleUniforms {
  float dashAlignMode;
  bool dashGapPickable;
  highp int dashUnits;
} pathStyle;
`,

  'glsl:fs:#decl': `
layout(std140) uniform pathStyleUniforms {
  float dashAlignMode;
  bool dashGapPickable;
  highp int dashUnits;
} pathStyle;

// [position along the source segment, complete source-segment length]
in vec2 vDashSegment;

// Integral of the dash square wave from 0 to position, i.e. how much solid stroke lies before it.
float dashPatternIntegral(float position, float solidLength, float unitLength) {
  return floor(position / unitLength) * solidLength +
    min(mod(position, unitLength), solidLength);
}

// Fraction of the filter-width interval centered on position that is covered by solid stroke.
//
// Testing the dash pattern with a single comparison per fragment aliases as soon as one
// period approaches one pixel: the stroke breaks into moire or, when the phase happens to
// land inside a dash, reads as solid. Integrating the wave over the fragment footprint
// instead is the closed form of what a mipmapped dash texture approximates, and it degrades
// the way one wants - once a period drops below a pixel the result converges on the duty
// cycle solidLength / unitLength, so the stroke fades to a uniformly lighter line.
//
// position is reduced into the first period first. The integral satisfies
// F(position + periodIndex * unitLength) = F(position) + periodIndex * solidLength,
// so the same periodIndex cancels out of the
// difference below, and keeping the arguments small avoids subtracting two large nearly
// equal numbers in fp32 on long paths.
float dashPatternCoverage(
  float position,
  float solidLength,
  float unitLength,
  float filterWidth
) {
  float halfFilter = 0.5 * filterWidth;
  float reducedPosition = mod(position, unitLength);
  return (dashPatternIntegral(reducedPosition + halfFilter, solidLength, unitLength) -
    dashPatternIntegral(reducedPosition - halfFilter, solidLength, unitLength)) / filterWidth;
}
`,

  // if given position is in the gap part of the dashed line
  // dashArray.x: solid stroke length, relative to width
  // dashArray.y: gap length, relative to width
  // alignMode:
  // 0 - no adjustment
  // o----     ----     ----     ---- o----     -o----     ----     o
  // 1 - stretch to fit, draw half dash at each end for nicer joints
  // o--    ----    ----    ----    --o--      --o--     ----     --o
  'glsl:fs:#main-start': `
  float dashCoverage = 1.0;
  bool shouldDiscardDash = false;
  bool inRoundedDashGap = false;
  float roundedDashResolvedCoverage = 1.0;
  float roundedDashSubPixelBlend = 0.0;
  float roundedDashDutyCycle = 1.0;

  float solidLength = pathStyle_dashArray.x;
  float gapLength = pathStyle_dashArray.y;
  float unitLength = solidLength + gapLength;

  if (unitLength > 0.0 && gapLength > 0.0) {
    float offset;
    if (pathStyle.dashAlignMode == 0.0) {
      offset = pathStyle_dashOffset;
    } else {
      // Justified: stretch the period so a whole number of them spans the run, and start
      // half a dash in so both ends finish on a joint. Rounding up to at least one period
      // matters - a run shorter than half a period used to round to zero, which made
      // unitLength infinite and rendered it solid.
#ifdef DASH_MODE_PATH
      // Justify across the entire path rather than each segment separately, so the gaps stay
      // even instead of being stretched by a different amount on every segment. pathStyle_dashOffset
      // already carries the distance to the start of this segment, reduced modulo this same
      // period in the vertex shader.
      unitLength = pathStyle_dashPathLength / max(round(pathStyle_dashPathLength / unitLength), 1.0);
#else
      unitLength = vDashSegment.y / max(round(vDashSegment.y / unitLength), 1.0);
#endif
      // A short segment or path can make the fitted period shorter than the requested dash.
      // Bound the solid interval to that period so coverage and duty cycle remain valid.
      solidLength = min(solidLength, unitLength);
      offset = solidLength / 2.0;
#ifdef DASH_MODE_PATH
      offset += pathStyle_dashOffset;
#endif
    }

    float alongPath = vDashSegment.x + offset;
    float unitOffset = mod(alongPath, unitLength);
    float filterWidth = max(fwidth(alongPath), 0.0001);

    // Picking stays a hard in-or-out test. A blended picking colour decodes to the wrong
    // index, and dashGapPickable is defined in terms of whole gaps rather than coverage.
    if (bool(picking.isActive)) {
      bool inGap = unitOffset > solidLength;
      // Only measure the rounded end-cap distance after the hard interval test has found a
      // gap. Inside a solid interval the longitudinal distance is negative; taking its
      // vector length would turn it positive and incorrectly discard the middle of a dash.
      if (inGap && path.capType > 0.5) {
        inGap = length(vec2(
          min(unitOffset - solidLength, unitLength - unitOffset),
          vPathPosition.x
        )) > 1.0;
      }
      if (inGap && !pathStyle.dashGapPickable) {
        shouldDiscardDash = true;
      }
    } else if (path.capType <= 0.5) {
      float filterCenter = alongPath;
#ifndef DASH_MODE_PATH
      // Each segment restarts the pattern, so the stroke across a joint follows the
      // neighboring segment's pattern rather than this one's. A footprint that reaches past
      // the joint would read this pattern's gap there, half covering every joint pixel and
      // drawing seams across a stroke shorter than one dash. Slide the footprint back inside
      // the segment. Capping the slide at half a footprint keeps coverage continuous into join
      // and cap fragments beyond the segment ends. Segments shorter than the footprint keep it
      // centered. Justified dashes end every segment on a half dash, so their pattern already
      // matches across joints and the centered footprint is correct.
      if (pathStyle.dashAlignMode == 0.0 && vDashSegment.y > filterWidth) {
        float halfFilter = 0.5 * filterWidth;
        float segmentPosition = vDashSegment.x;
        filterCenter += clamp(
          clamp(segmentPosition, halfFilter, vDashSegment.y - halfFilter) - segmentPosition,
          -halfFilter,
          halfFilter
        );
      }
#endif
      dashCoverage = dashPatternCoverage(filterCenter, solidLength, unitLength, filterWidth);
    } else {
      // Rounded caps: the dash end is an arc, so resolve the 2D distance to the nearer solid
      // end rather than the 1D position along the path. Only filter fragments in the gap;
      // PathLayer already antialiases the ordinary sides of the solid stroke.
      float distanceAlongGap = min(unitOffset - solidLength, unitLength - unitOffset);
      // Clamp before taking the derivative so the distance stays continuous across the
      // wrapped period boundary. Evaluate fwidth for every fragment in the quad; derivatives
      // are undefined inside the non-uniform gap branch below.
      float distanceToEnd = length(vec2(max(distanceAlongGap, 0.0), vPathPosition.x));
      float capEdgePixels = (1.0 - distanceToEnd) / max(fwidth(distanceToEnd), 1e-6);
      if (distanceAlongGap > 0.0) {
        inRoundedDashGap = true;
        roundedDashResolvedCoverage = smoothedge(0.0, capEdgePixels);
        dashCoverage = roundedDashResolvedCoverage;
      }
      // That smoothstep resolves one dash end at a time, so it stops meaning anything once a
      // whole period fits inside the filter footprint. Start fading only at that boundary;
      // blending resolvable periods would attenuate the solid body of every rounded dash.
      float subPixelBlend = smoothstep(unitLength, 2.0 * unitLength, filterWidth);
      roundedDashSubPixelBlend = subPixelBlend;
      // At sub-pixel scale, preserve the area of the repeated capsule rather than falling
      // back to the rectangular duty cycle. Each scanline contains the solid body plus the
      // two circular cap intrusions, capped when neighboring caps overlap across the gap.
      float boundedSolidLength = min(solidLength, unitLength);
      float effectiveGap = max(unitLength - boundedSolidLength, 0.0);
      float capSpan = 2.0 * sqrt(max(1.0 - vPathPosition.x * vPathPosition.x, 0.0));
      float roundedDutyCycle = clamp(
        (boundedSolidLength + min(effectiveGap, capSpan)) / unitLength,
        0.0,
        1.0
      );
      roundedDashDutyCycle = roundedDutyCycle;
      dashCoverage = mix(dashCoverage, roundedDutyCycle, subPixelBlend);
    }

    dashCoverage = clamp(dashCoverage, 0.0, 1.0);
    // Fully transparent fragments would still write depth and occlude whatever is behind.
    shouldDiscardDash = shouldDiscardDash || dashCoverage <= 0.0;
  }
`
};

export const scatterplotDashInjections = {
  'glsl:vs:#main-end': `
pathStyle_dashArray = instanceDashArrays;
`,

  'glsl:fs:#decl': `
layout(std140) uniform pathStyleUniforms {
  bool dashGapPickable;
} pathStyle;

#define PI 3.141592653589793
`,

  'glsl:fs:#main-start': `
  bool inDashGap = false;
  float dashUnitLength = pathStyle_dashArray.x + pathStyle_dashArray.y;
  if (dashUnitLength > 0.0 && scatterplot.stroked > 0.5) {
    float _distToCenter = length(unitPosition) * outerRadiusPixels;
    float innerRadius = innerUnitRadius * outerRadiusPixels;
    if (_distToCenter >= innerRadius) {
      float strokeWidth = (1.0 - innerUnitRadius) * outerRadiusPixels;
      float midStrokeRadius = (innerUnitRadius + 1.0) * 0.5 * outerRadiusPixels;
      float angle = atan(unitPosition.y, unitPosition.x) + PI;
      float circumference = 2.0 * PI * midStrokeRadius;
      float posAlongStroke = (angle / (2.0 * PI)) * circumference / strokeWidth;
      float unitOffset = mod(posAlongStroke, dashUnitLength);
      if (unitOffset > pathStyle_dashArray.x) {
        if (scatterplot.filled > 0.5) {
          inDashGap = true;
        } else {
          if (!(pathStyle.dashGapPickable && bool(picking.isActive))) {
            discard;
          }
        }
      }
    }
  }
`,

  'glsl:fs:#main-end': `
  if (inDashGap) {
    float alphaFactor = fragColor.a / max(vLineColor.a, 0.001);
    fragColor = vec4(vFillColor.rgb, vFillColor.a * alphaFactor);
    fragColor = picking_filterPickingColor(fragColor);
    fragColor = picking_filterHighlightColor(fragColor);
  }
`
};

export const textBackgroundDashInjections = {
  'glsl:vs:#main-end': `
pathStyle_dashArray = instanceDashArrays;
`,

  'glsl:fs:#decl': `
layout(std140) uniform pathStyleUniforms {
  bool dashGapPickable;
} pathStyle;

#define PI 3.141592653589793

// Calculate position along rounded rectangle perimeter in stroke-width units
float getPerimeterPosition(vec2 fragUV, vec2 dims, vec4 radii, float lineWidth) {
  float width = dims.x;
  float height = dims.y;

  float maxRadius = min(width, height) * 0.5;
  float rBL = min(radii.w, maxRadius);
  float rTL = min(radii.z, maxRadius);
  float rTR = min(radii.x, maxRadius);
  float rBR = min(radii.y, maxRadius);

  vec2 p = fragUV * dims;

  float leftLen = height - rBL - rTL;
  float topLen = width - rTL - rTR;
  float rightLen = height - rTR - rBR;
  float bottomLen = width - rBR - rBL;

  float arcBL = PI * 0.5 * rBL;
  float arcTL = PI * 0.5 * rTL;
  float arcTR = PI * 0.5 * rTR;
  float arcBR = PI * 0.5 * rBR;

  float pos = 0.0;

  float distLeft = p.x;
  float distRight = width - p.x;
  float distBottom = p.y;
  float distTop = height - p.y;
  float minDist = min(min(distLeft, distRight), min(distBottom, distTop));

  if (p.x < rBL && p.y < rBL) {
    vec2 c = vec2(rBL, rBL);
    vec2 d = p - c;
    float angle = atan(-d.x, -d.y);
    pos = angle / (PI * 0.5) * arcBL;
  } else if (p.x < rTL && p.y > height - rTL) {
    vec2 c = vec2(rTL, height - rTL);
    vec2 d = p - c;
    float angle = atan(d.y, -d.x);
    pos = arcBL + leftLen + angle / (PI * 0.5) * arcTL;
  } else if (p.x > width - rTR && p.y > height - rTR) {
    vec2 c = vec2(width - rTR, height - rTR);
    vec2 d = p - c;
    float angle = atan(d.x, d.y);
    pos = arcBL + leftLen + arcTL + topLen + angle / (PI * 0.5) * arcTR;
  } else if (p.x > width - rBR && p.y < rBR) {
    vec2 c = vec2(width - rBR, rBR);
    vec2 d = p - c;
    float angle = atan(-d.y, d.x);
    pos = arcBL + leftLen + arcTL + topLen + arcTR + rightLen + angle / (PI * 0.5) * arcBR;
  } else if (minDist == distLeft) {
    pos = arcBL + clamp(p.y - rBL, 0.0, leftLen);
  } else if (minDist == distTop) {
    pos = arcBL + leftLen + arcTL + clamp(p.x - rTL, 0.0, topLen);
  } else if (minDist == distRight) {
    pos = arcBL + leftLen + arcTL + topLen + arcTR + clamp(height - rTR - p.y, 0.0, rightLen);
  } else {
    pos = arcBL + leftLen + arcTL + topLen + arcTR + rightLen + arcBR + clamp(width - rBR - p.x, 0.0, bottomLen);
  }

  return pos / lineWidth;
}

// Simple rectangular perimeter calculation (no rounded corners)
float getRectPerimeterPosition(vec2 fragUV, vec2 dims, float lineWidth) {
  float width = dims.x;
  float height = dims.y;

  float distLeft = fragUV.x * width;
  float distRight = (1.0 - fragUV.x) * width;
  float distBottom = fragUV.y * height;
  float distTop = (1.0 - fragUV.y) * height;

  float minDist = min(min(distLeft, distRight), min(distBottom, distTop));

  float pos = 0.0;
  if (minDist == distLeft) {
    pos = fragUV.y * height;
  } else if (minDist == distTop) {
    pos = height + fragUV.x * width;
  } else if (minDist == distRight) {
    pos = height + width + (1.0 - fragUV.y) * height;
  } else {
    pos = 2.0 * height + width + (1.0 - fragUV.x) * width;
  }

  return pos / lineWidth;
}
`,

  'glsl:fs:#main-start': `
  bool inDashGap = false;
  float dashUnitLength = pathStyle_dashArray.x + pathStyle_dashArray.y;
  if (dashUnitLength > 0.0 && textBackground.stroked) {
    float distToEdge;
    bool hasRoundedCorners = textBackground.borderRadius != vec4(0.0);
    if (hasRoundedCorners) {
      distToEdge = round_rect(uv, dimensions, textBackground.borderRadius);
    } else {
      distToEdge = rect(uv, dimensions);
    }

    if (distToEdge <= vLineWidth && distToEdge >= 0.0) {
      float posAlongStroke;
      if (hasRoundedCorners) {
        posAlongStroke = getPerimeterPosition(uv, dimensions, textBackground.borderRadius, vLineWidth);
      } else {
        posAlongStroke = getRectPerimeterPosition(uv, dimensions, vLineWidth);
      }
      float unitOffset = mod(posAlongStroke, dashUnitLength);
      if (unitOffset > pathStyle_dashArray.x) {
        if (vFillColor.a > 0.0) {
          inDashGap = true;
        } else {
          if (!(pathStyle.dashGapPickable && bool(picking.isActive))) {
            discard;
          }
        }
      }
    }
  }
`,

  'glsl:fs:#main-end': `
  if (inDashGap) {
    float alphaFactor = fragColor.a / max(vLineColor.a, 0.001);
    fragColor = vec4(vFillColor.rgb, vFillColor.a * alphaFactor);
    fragColor = picking_filterPickingColor(fragColor);
    fragColor = picking_filterHighlightColor(fragColor);
  }
`
};

export const offsetInjections = {
  'glsl:vs:DECKGL_FILTER_SIZE': `
  float offsetWidth = abs(instanceOffsets * 2.0) + 1.0;
  size *= offsetWidth;
`
};
