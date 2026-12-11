import{A as e,B as t,C as n,D as r,I as i,P as a,S as o,V as s,_ as c,b as l,i as u,j as d,n as f,r as p,s as m,t as h,v as g,w as _,y as v}from"./deck-example-device-DabWDrY5.js";import{t as y}from"./orthographic-view-DAgCORiD.js";import{$ as b,A as x,C as S,G as C,H as w,J as T,O as E,R as D,S as ee,U as te,W as ne,Y as re,Z as ie,_ as ae,a as oe,c as se,d as ce,et as le,g as ue,h as de,k as fe,l as pe,m as O,o as me,p as he,q as k,s as ge,tt as _e,u as ve,v as ye,x as be,y as xe,z as Se}from"./arrow-example-panels-BL0fHQbP.js";import{_ as Ce,b as we,h as Te,l as A,p as j}from"./expression-ByqPCrBS.js";import{p as M}from"./render-pipeline-BhEEdgWm.js";import{i as Ee,r as De,t as N}from"./arrow-shader-layout-CI0e2Z90.js";import{h as Oe}from"./webgpu-MQbWiWJf.js";import{Bt as ke,Dn as Ae,Ft as P,Jt as F,Ln as I,Pt as je,Qt as L,Sn as Me,Zt as R,_t as z,bt as Ne,dn as B,ht as Pe,kn as V,mt as H,r as U,u as Fe,vt as Ie,yt as W}from"./recordbatch-Bq-8QsUM.js";import{t as Le}from"./arrow-layer-tooltip-B4n_nGHS.js";import{t as Re}from"./arrow-example-source-panel-CWq2bWJ4.js";var ze={name:`color`,dependencies:[],source:`

@must_use
fn deckgl_premultiplied_alpha(fragColor: vec4<f32>) -> vec4<f32> {
    return vec4(fragColor.rgb * fragColor.a, fragColor.a); 
};
`,getUniforms:e=>({})};function Be(e,t){let{bindings:n={},...r}=t;return{kernel:new Oe(e,r),bindings:{...n}}}var Ve=`compositeLayer.renderLayers`,He=class extends u{static{this.layerName=`CompositeLayer`}get isComposite(){return!0}get isDrawable(){return!1}get isLoaded(){return super.isLoaded&&this.getSubLayers().every(e=>e.isLoaded)}getSubLayers(){return this.internalState&&this.internalState.subLayers||[]}initializeState(e){}setState(e){super.setState(e),this.setNeedsUpdate()}getPickingInfo({info:e}){let{object:t}=e;return t&&t.__source&&t.__source.parent&&t.__source.parent.id===this.id&&(e.object=t.__source.object,e.index=t.__source.index),e}filterSubLayer(e){return!0}shouldRenderSubLayer(e,t){return t&&t.length}getSubLayerClass(e,t){let{_subLayerProps:n}=this.props;return n&&n[e]&&n[e].type||t}getSubLayerRow(e,t,n){return e.__source={parent:this,object:t,index:n},e}getSubLayerAccessor(e){if(typeof e==`function`){let t={index:-1,data:this.props.data,target:[]};return(n,r)=>n&&n.__source?(t.index=n.__source.index,e(n.__source.object,t)):e(n,r)}return e}getSubLayerColorAccessor(e,t,n=4){if(!this.usesNormalizedColors()||e===t)return e;let r=e=>{if(!Array.isArray(e))return e;let t=n===3?[0,0,0]:[0,0,0,0];return m(e,t,0,n),t};return typeof e==`function`?(t,n)=>r(e(t,n)):r(e)}getSubLayerProps(e={}){let{opacity:t,pickable:n,visible:r,parameters:i,autoDepthBias:a,getPolygonOffset:o,highlightedObjectIndex:s,autoHighlight:c,highlightColor:u,coordinateSystem:d,coordinateOrigin:f,wrapLongitude:p,positionFormat:m,modelMatrix:h,extensions:_,fetch:y,operation:b,_subLayerProps:x}=this.props,S={id:``,updateTriggers:{},opacity:t,pickable:n,visible:r,parameters:i,autoDepthBias:a,...o!==void 0&&{getPolygonOffset:o},highlightedObjectIndex:s,autoHighlight:c,highlightColor:u,coordinateSystem:d,coordinateOrigin:f,wrapLongitude:p,positionFormat:m,modelMatrix:h,extensions:_,fetch:y,operation:b},C=x&&e.id&&x[e.id],w=C&&C.updateTriggers,T=e.id||`sublayer`;if(C){let t=this.props[v],n=e.type?e.type._propTypes:{};for(let e in C){let r=n[e]||t[e];r&&r.type===`accessor`&&(C[e]=this.getSubLayerAccessor(C[e]))}}Object.assign(S,e,C),S.id=`${this.props.id}-${T}`,S.updateTriggers={all:this.props.updateTriggers?.all,...e.updateTriggers,...w};for(let e of _){let t=e.getSubLayerProps.call(this,e);t&&Object.assign(S,t,{updateTriggers:Object.assign(S.updateTriggers,t.updateTriggers)})}let E=Object.entries(this.props[l]??{});for(let[e,t]of Object.entries(this.props[g]??{})){let n=this.props[v][e];n&&`arrow`in n&&typeof n.arrow==`string`&&t.column&&E.push([e,t.column])}if(E.length){let e=S.updateTriggers.all,t=e&&typeof e==`object`?Object.entries(e).flat():[e];S.updateTriggers={...S.updateTriggers,all:[...t,...E.flat()]}}return S}_updateAutoHighlight(e){for(let t of this.getSubLayers())t.updateAutoHighlight(e)}_getAttributeManager(){return null}_postUpdate(e,n){let r=this.internalState.subLayers,i=!r||this.needsUpdate();if(i){let e=this.renderLayers();r=c(e,Boolean),this.internalState.subLayers=r}t(Ve,this,i,r);for(let e of r)e.parent=this}},Ue={name:`pathShaderPlugin`,injectionTargets:[{name:`DECKGL_FILTER_PATH_COLOR_VERTEX`,stage:`vertex`,wgsl:{parameters:`color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathLength: f32`}},{name:`DECKGL_FILTER_PATH_COLOR`,stage:`fragment`,wgsl:{parameters:``}},{name:`DECKGL_PATH_STYLE_COORDINATES`,stage:`vertex`,wgsl:{parameters:`pathPosition: ptr<function, vec2<f32>>, pathLength: ptr<function, f32>, dashSegment: ptr<function, vec2<f32>>, halfWidth: f32`}},{name:`DECKGL_PATH_STYLE_COLOR`,stage:`fragment`,wgsl:{parameters:`color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathCoverage: f32`}}]};function We({vertexEntry:e=`@vertex
fn vertexMain(attributes: Attributes) -> Varyings`,vertexSetup:t=``,vertexOutput:n=`varyings.pathPickingColor = geometry.pickingColor;`,extraVaryings:r=`@location(10) @interpolate(flat) pathPickingColor: vec3<f32>,`,fragmentFilter:i=``,pickingFilter:a=`
    if (picking.isActive > 0.5) {
      if (!picking_isColorValid(varyings.pathPickingColor)) { discard; }
      var extensionColor = vec4<f32>(varyings.pathPickingColor, 1.0);
      DECKGL_FILTER_COLOR(&extensionColor, fragmentGeometry);
      return vec4<f32>(varyings.pathPickingColor, 1.0);
    }
  `,colorFilter:o=`
    if (picking.isHighlightActive > 0.5) {
      let selected = picking_normalizeColor(picking.highlightedObjectColor);
      if (picking_isColorZero(abs(varyings.pathPickingColor - selected))) {
        let alpha = picking.highlightColor.a;
        let blendedAlpha = alpha + color.a * (1.0 - alpha);
        let ratio = alpha / max(blendedAlpha, 0.000001);
        color = vec4<f32>(mix(color.rgb, picking.highlightColor.rgb, ratio), blendedAlpha);
      }
    }
  `}={}){return`\
const EPSILON: f32 = 0.001;
const ZERO_OFFSET: vec3<f32> = vec3<f32>(0.0, 0.0, 0.0);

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
  ${r}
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
  if (path.billboard == 0.0 && rotationResult.needsRotation) {
    deltaA3 = rotationResult.transform * deltaA3;
    deltaB3 = rotationResult.transform * deltaB3;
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
  if (path.billboard != 0.0) {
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

  if (path.billboard == 0.0 && rotationResult.needsRotation) {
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

${e} {
  ${t}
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

  if (path.billboard != 0.0) {
#ifdef DASH_ENABLED
    let prevProjection = project_position_to_clipspace_and_commonspace(
      prevPosition, prevPosition64Low, ZERO_OFFSET
    );
    let nextProjection = project_position_to_clipspace_and_commonspace(
      nextPosition, nextPosition64Low, ZERO_OFFSET
    );
    let prevPositionCommon = prevProjection.commonPosition.xyz;
    let nextPositionCommon = nextProjection.commonPosition.xyz;
    var prevPositionScreen = prevProjection.clipPosition;
    var nextPositionScreen = nextProjection.clipPosition;
#else
    var prevPositionScreen = project_position_to_clipspace(
      prevPosition, prevPosition64Low, ZERO_OFFSET
    );
    var nextPositionScreen = project_position_to_clipspace(
      nextPosition, nextPosition64Low, ZERO_OFFSET
    );
#endif
    let currProjection = project_position_to_clipspace_and_commonspace(
      currPosition, currPosition64Low, ZERO_OFFSET
    );
    geometry.position = currProjection.commonPosition;
    var currPositionScreen = currProjection.clipPosition;
#ifdef DASH_ENABLED
    let currPositionCommon = currProjection.commonPosition.xyz;
    let sourcePathStartScreen = mix(currPositionScreen, prevPositionScreen, isEnd);
    let sourcePathEndScreen = mix(nextPositionScreen, currPositionScreen, isEnd);
    let billboardPathRange = getClippedPathRange(
      sourcePathStartScreen.w, sourcePathEndScreen.w
    );
#endif

    prevPositionScreen = clipLine(prevPositionScreen, currPositionScreen);
    nextPositionScreen = clipLine(nextPositionScreen, currPositionScreen);
    currPositionScreen = clipLine(currPositionScreen, mix(nextPositionScreen, prevPositionScreen, isEnd));

#ifdef ANTIALIASING
    let coverageScale = select(
      1.0,
      (widthPixels + 0.5 / project.devicePixelRatio) / max(widthPixels, 1e-6),
      widthPixels > 0.0
    );
#endif
#ifdef DASH_ENABLED
    let currentDeltaCommon = select(
      nextPositionCommon - currPositionCommon,
      currPositionCommon - prevPositionCommon,
      isEnd > 0.0
    );
    let billboardPathLength = select(
      0.0,
      length(currentDeltaCommon) * project.scale / (widthPixels * project.focalDistance),
      widthPixels > 0.0
    );
#endif
    let join = getLineJoinOffset(
      prevPositionScreen.xyz / prevPositionScreen.w,
      currPositionScreen.xyz / currPositionScreen.w,
      nextPositionScreen.xyz / nextPositionScreen.w,
      project_pixel_size_to_clipspace(vec2<f32>(widthPixels, widthPixels)),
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
    geometry.uv = join.pathPosition;
    geometry.screenSpaceOffset = join.offset;
    varyings.position = vec4<f32>(
      currPositionScreen.xyz + join.offset * currPositionScreen.w,
      currPositionScreen.w
    );
    varyings.vCornerOffset = join.cornerOffset;
    varyings.vMiterLength = join.miterLength;
    varyings.vPathPosition = join.pathPosition;
    varyings.vPathLength = join.pathLength;
#ifdef DASH_ENABLED
    varyings.vDashSegment = join.dashSegment;
#endif
    varyings.vJointType = join.jointType;
  } else {
    let prevPositionCommon = project_position_vec3_f64(prevPosition, prevPosition64Low);
    let currPositionCommon = project_position_vec3_f64(currPosition, currPosition64Low);
    let nextPositionCommon = project_position_vec3_f64(nextPosition, nextPosition64Low);

    let width = vec2<f32>(
      project_pixel_size_float(widthPixels),
      project_pixel_size_float(widthPixels)
    );
#ifdef ANTIALIASING
    let coverageScale = select(
      1.0,
      (widthPixels + 0.5 / project.devicePixelRatio) / max(widthPixels, 1e-6),
      widthPixels > 0.0
    );
#endif
    let join = getLineJoinOffset(
      prevPositionCommon,
      currPositionCommon,
      nextPositionCommon,
      width,
#ifdef DASH_ENABLED
      1.0,
      vec2<f32>(0.0, 1.0),
#endif
#ifdef ANTIALIASING
      coverageScale,
#endif
      attributes.positions,
      attributes.instanceTypes
    );
    geometry.position = vec4<f32>(currPositionCommon + join.offset, 1.0);
    geometry.uv = join.pathPosition;
    varyings.position = project_common_position_to_clipspace(geometry.position);
    varyings.vCornerOffset = join.cornerOffset;
    varyings.vMiterLength = join.miterLength;
    varyings.vPathPosition = join.pathPosition;
    varyings.vPathLength = join.pathLength;
#ifdef DASH_ENABLED
    varyings.vDashSegment = join.dashSegment;
#endif
    varyings.vJointType = join.jointType;
  }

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
  ${n}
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
  ${i}
  DECKGL_FILTER_PATH_COLOR();
#ifndef ANTIALIASING
  var color = varyings.vColor;
  let pathCoverage = 1.0;
#endif
  ${o}
  DECKGL_PATH_STYLE_COLOR(&color, varyings.vPathPosition, pathCoverage);
  ${a}
  DECKGL_FILTER_COLOR(&color, fragmentGeometry);
  return deckgl_premultiplied_alpha(color);
}
`}We();var Ge=`struct PathUniforms {
  widthScale: f32,
  widthMinPixels: f32,
  widthMaxPixels: f32,
  jointType: f32,
  capType: f32,
  miterLimit: f32,
  billboard: f32,
  widthUnits: i32,
};

@group(0) @binding(auto)
var<uniform> path: PathUniforms;
`,Ke=`layout(std140) uniform pathUniforms {
  float widthScale;
  float widthMinPixels;
  float widthMaxPixels;
  float jointType;
  float capType;
  float miterLimit;
  bool billboard;
  highp int widthUnits;
} path;
`,qe={name:`path`,source:Ge,vs:Ke,fs:Ke,uniformTypes:{widthScale:`f32`,widthMinPixels:`f32`,widthMaxPixels:`f32`,jointType:`f32`,capType:`f32`,miterLimit:`f32`,billboard:`f32`,widthUnits:`i32`}};function Je(e,t={}){let n=e.name||`PathModel`,r=t.selectors||{},i=Ye(t.data),a=new Set(i?w(i):[]),o=Xe(e.gpuInputSchema);Ze(n,o,r);let s={};for(let e of o){if(!$e(e.columnName))throw Error(`${n} source mapping does not support GPU input "${e.columnName}"`);let t=Qe(n,e,r[e.columnName],i,a);t&&et(s,e.columnName,t)}if(!s.paths)throw Error(`${n} source mapping requires paths`);return s}function Ye(e){if(e)return e instanceof U?e:new U([e])}function Xe(e){return e.filter(e=>!e.internal)}function Ze(e,t,n){let r=new Set(t.map(e=>e.columnName));for(let[t,i]of Object.entries(n))if(i!==void 0&&!r.has(t))throw Error(`${e} source selector "${t}" is not declared as source-mappable`)}function Qe(e,t,n,r,i){if(n===null){if(t.required)throw Error(`${e} source selector "${t.columnName}" cannot be null`);return}if(n instanceof z)return n;let a=n??t.columnName;if(!r){if(n===void 0&&!t.required)return;throw Error(`${e} source selector "${t.columnName}" requires data to resolve column "${a}"`)}if(!i.has(a)){if(n===void 0&&!t.required)return;throw Error(`${e} source column "${a}" for "${t.columnName}" is missing`)}return te(r,a)}function $e(e){return e===`paths`||e===`colors`||e===`widths`||e===`timestamps`}function et(e,t,n){e[t]=n}var tt=`segmentStartPositions`,nt=`segmentEndPositions`,rt=`segmentPreviousPositions`,it=`segmentNextPositions`,at=`segmentStartColors`,ot=`segmentEndColors`,st=`segmentFlags`,ct=`rowIndices`,lt=`expandedPathVertexData`,ut=`pathViewOrigins`,dt=`pathViewOriginData`,ft=Float32Array.BYTES_PER_ELEMENT*16+Uint32Array.BYTES_PER_ELEMENT*4,pt=Float32Array.BYTES_PER_ELEMENT*4,mt=Float32Array.BYTES_PER_ELEMENT*8,ht=Float32Array.BYTES_PER_ELEMENT*12,gt=Float32Array.BYTES_PER_ELEMENT*16,_t=gt+Uint32Array.BYTES_PER_ELEMENT,vt=_t+Uint32Array.BYTES_PER_ELEMENT,yt=vt+Uint32Array.BYTES_PER_ELEMENT,bt=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],xt={attributes:[{name:tt,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:nt,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:at,location:2,type:`u32`,stepMode:`instance`},{name:ot,location:3,type:`u32`,stepMode:`instance`},{name:ut,location:4,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]},St=`#version 300 es
precision highp float;

in vec4 segmentStartPositions;
in vec4 segmentEndPositions;
in uint segmentStartColors;
in uint segmentEndColors;
in vec4 pathViewOrigins;

void main() {
  vec4 pathDelta = gl_VertexID % 2 == 0 ? segmentStartPositions : segmentEndPositions;
  vec4 pathPosition = pathViewOrigins + pathDelta;
  gl_Position = vec4(pathPosition.xyz, 1.0);
}
`,Ct=`#version 300 es
precision highp float;

out vec4 fragColor;

void main() {
  fragColor = vec4(1.0);
}
`,wt=class extends le{static gpuInputSchema=bt;segmentLayout;expandedPathVertexData;pathViewOriginData;renderBatches;pathProps;pathShaderLayout;pathTable;ownsPathTable;constructor(e,t){let n=Et(t);super(e,n.modelProps),this.pathTable=t.table,this.ownsPathTable=t.ownsTable??!1,this.pathProps=t,this.pathShaderLayout=n.modelProps.shaderLayout,this.segmentLayout=n.segmentLayout,this.expandedPathVertexData=n.expandedPathVertexData,this.pathViewOriginData=n.pathViewOriginData,this.renderBatches=n.renderBatches}setProps(e){let t={...this.pathProps,...e},n=e.pathState!==void 0||e.table!==void 0||e.ownsTable!==void 0;if(this.pathProps=t,!n){super.setProps({});return}let r=Et(t);this.segmentLayout=r.segmentLayout,this.expandedPathVertexData=r.expandedPathVertexData,this.pathViewOriginData=r.pathViewOriginData,this.renderBatches=r.renderBatches,this.pathShaderLayout=r.modelProps.shaderLayout;let i=this.pathTable,a=this.ownsPathTable;this.pathTable=t.table,this.ownsPathTable=t.ownsTable??!1,super.setProps({table:this.pathTable}),a&&i!==this.pathTable&&i.destroy(),this.setAttributes(It(r.modelProps.shaderLayout,r)),this.setInstanceCount(r.segmentLayout.segmentCount),this.setNeedsRedraw(`Path segment state updated`)}draw(e,t){return t?this._withDrawParameters(e,t,()=>this.drawPathAttributeModelBatches(e)):this.drawPathAttributeModelBatches(e)}drawPathAttributeModelBatches(t){let n=this.table?.batches||[];if(n.length>0&&n.length!==this.renderBatches.length)throw Error(`PathAttributeModel draw batches must align with generated path render batches`);let r=!0;try{for(let[i,a]of this.renderBatches.entries()){let o=n[i];this.setAttributes({...o?e(o.bufferLayout,o.gpuData):{},...Lt(this.pathShaderLayout,a)},{byteOffsets:o?d(o.bufferLayout,o.gpuData):{}}),this.setInstanceCount(a.segmentCount),r=super.draw(t)&&r}}finally{let e=this.table?.batches[0];this.setAttributes({...Tt(this.table),...It(this.pathShaderLayout,{expandedPathVertexData:this.expandedPathVertexData,pathViewOriginData:this.pathViewOriginData})},{byteOffsets:e?d(e.bufferLayout,e.gpuData):{}}),this.setInstanceCount(this.segmentLayout.segmentCount)}return r}destroy(){super.destroy(),this.ownsPathTable&&=(this.pathTable.destroy(),!1)}};function Tt(t){let n=t?.batches[0];return n?e(n.bufferLayout,n.gpuData):{}}function Et(e){Dt(e),Ot(e),jt(e);let t=e.shaderLayout??xt,n=e.pathState.renderBatches[0];if(!n)throw Error(`PathAttributeModel requires at least one prepared path render batch`);let r=Pt(e);return{modelProps:{...e,vs:e.vs??St,fs:e.fs??Ct,shaderLayout:t,attributes:{...e.attributes||{},...Lt(t,n)},bufferLayout:[...e.bufferLayout||[],...Ft(t,r)],topology:e.topology??`line-list`,vertexCount:e.vertexCount??2,instanceCount:e.pathState.segmentLayout.segmentCount,table:e.table,tableCount:`none`},segmentLayout:e.pathState.segmentLayout,expandedPathVertexData:n.expandedPathVertexData,pathViewOriginData:n.pathViewOriginData,renderBatches:e.pathState.renderBatches}}function Dt(e){_e(`PathAttributeModel`,wt.gpuInputSchema,{paths:e.paths,colors:e.colors,widths:e.widths,viewOrigins:e.viewOrigins})}function Ot(e){let t=kt(e),[n,r]=t[0];for(let[e,i]of t.slice(1)){if(i.length!==r.length)throw Error(`PathAttributeModel ${e} rows must match ${n} rows (${i.length} !== ${r.length})`);if(i.data.length!==r.data.length)throw Error(`PathAttributeModel ${e} batch count must match ${n} batch count`);for(let t=0;t<i.data.length;t++)if(i.data[t].length!==r.data[t].length)throw Error(`PathAttributeModel ${e} batch ${t} rows must match ${n}`)}e.colors&&At(e.colors)&&Mt(e.paths,e.colors)}function kt(e){return[[`paths`,e.paths],[`colors`,e.colors],[`widths`,e.widths],[`viewOrigins`,e.viewOrigins]].filter(([,e])=>e!==void 0)}function At(e){return e.format!==void 0&&we(e.format)}function jt(e){if(!e.pathState)throw Error(`PathAttributeModel requires prepared pathState`);let t=e.pathState.segmentLayout.startIndices.length-1;if(t!==e.paths.length)throw Error(`PathAttributeModel prepared path rows must match path GPU rows (${t} !== ${e.paths.length})`)}function Mt(e,t){for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!Nt(r,i))throw Error(`PathAttributeModel vertex colors must align with path vertex offsets`)}}function Nt(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function Pt(e){let t=new Set(Object.keys(e.constantAttributes||{}));for(let n of e.bufferLayout||[])if(n.attributes)for(let e of n.attributes)t.add(e.attribute);else t.add(n.name);return t}function Ft(e,t){let n=new Set(e.attributes.map(e=>e.name).filter(e=>!t.has(e))),r=[];n.has(tt)&&r.push({attribute:tt,format:`float32x4`,byteOffset:0}),n.has(nt)&&r.push({attribute:nt,format:`float32x4`,byteOffset:pt}),n.has(rt)&&r.push({attribute:rt,format:`float32x4`,byteOffset:mt}),n.has(it)&&r.push({attribute:it,format:`float32x4`,byteOffset:ht}),n.has(st)&&r.push({attribute:st,format:`uint32`,byteOffset:gt}),n.has(ct)&&r.push({attribute:ct,format:`uint32`,byteOffset:_t}),n.has(at)&&r.push({attribute:at,format:`uint32`,byteOffset:vt}),n.has(ot)&&r.push({attribute:ot,format:`uint32`,byteOffset:yt});let i=[{name:lt,byteStride:ft,stepMode:`instance`,attributes:r}];return n.has(ut)&&i.push({name:dt,byteStride:Float32Array.BYTES_PER_ELEMENT*4,stepMode:`instance`,attributes:[{attribute:ut,format:`float32x4`,byteOffset:0}]}),i}function It(e,t){let n=new Set(e.attributes.map(e=>e.name));return{[lt]:t.expandedPathVertexData,...n.has(ut)?{[dt]:t.pathViewOriginData}:{}}}function Lt(e,t){return It(e,t)}function Rt(e,t){zt(e,t),Bt(e);let n=[],r=Kt(e.paths),i=e.rowIndexBase??0;for(let t=0;t<e.paths.data.length;t++){let a=e.paths.data[t],o=Wt(a),s=Gt(o,a.length),c=s[s.length-1]??0,l=e.colors?.data[t],u=e.widths?.data[t],d=e.timestamps?.data[t],f=e.viewOrigins?.data[t];n.push({batchRowIndexBase:i,rowCount:a.length,componentCount:r,valueOffsets:o,recordOffsets:s,segmentCount:c,pathValuesBinding:Jt(a,Xt(a,e.paths.byteStride)),viewOriginsBinding:f?Jt(f,f.length*e.viewOrigins.byteStride):void 0,colorsBinding:l?Jt(l,Xt(l,e.colors.byteStride)):void 0,widthsBinding:u?Jt(u,u.length*e.widths.byteStride):void 0,timestampsBinding:d?Jt(d,Xt(d,e.timestamps.byteStride)):void 0}),i+=a.length}return{batches:n}}function zt(e,t){_e(`PathStorageModel`,t,{paths:e.paths,colors:e.colors,widths:e.widths,timestamps:e.timestamps,viewOrigins:e.viewOrigins})}function Bt(e){let t=[[`paths`,e.paths],[`colors`,e.colors],[`widths`,e.widths],[`timestamps`,e.timestamps],[`viewOrigins`,e.viewOrigins]].filter(([,e])=>e!==void 0),[n,r]=t[0];for(let[e,i]of t.slice(1)){if(i.length!==r.length)throw Error(`PathStorageModel ${e} rows must match ${n} rows (${i.length} !== ${r.length})`);if(i.data.length!==r.data.length)throw Error(`PathStorageModel ${e} batch count must match ${n} batch count`);for(let t=0;t<i.data.length;t++)if(i.data[t].length!==r.data[t].length)throw Error(`PathStorageModel ${e} batch ${t} rows must match ${n}`)}e.timestamps&&Vt(e.paths,e.timestamps),e.colors&&qt(e.colors)&&Ht(e.paths,e.colors)}function Vt(e,t){for(let n=0;n<e.data.length;n++){let r=Wt(e.data[n]),i=t.data[n].valueOffsets;if(!i)throw Error(`PathStorageModel timestamps require copied variable-length offsets`);if(!Ut(r,i))throw Error(`PathStorageModel timestamps must align with path vertex offsets`)}}function Ht(e,t){for(let n=0;n<e.data.length;n++){let r=Wt(e.data[n]),i=t.data[n].valueOffsets;if(!i)throw Error(`PathStorageModel vertex colors require copied variable-length offsets`);if(!Ut(r,i))throw Error(`PathStorageModel vertex colors must align with path vertex offsets`)}}function Ut(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function Wt(e){if(!e.valueOffsets)throw Error(`PathStorageModel paths require copied variable-length offset metadata`);return e.valueOffsets}function Gt(e,t){let n=[0];for(let r=0;r<t;r++){let t=e[r]??0,i=e[r+1]??t,a=Math.max(0,i-t-1);n.push((n[n.length-1]??0)+a)}return n}function Kt(e){let t=e.format;if(!t)throw Error(`PathStorageModel paths require GPUVector.format`);return Ce(t).components}function qt(e){return e.format!==void 0&&we(e.format)}function Jt(e,t){return{buffer:Yt(e),offset:e.byteOffset,...t&&t>0?{size:t}:{}}}function Yt(e){return e.buffer instanceof A?e.buffer.buffer:e.buffer}function Xt(e,t){return e.valueByteLength??e.valueLength*t}var Zt=4,Qt=3,$t=6,en=`
@group(0) @binding(0) var<storage, read> pathValues : array<f32>;
@group(0) @binding(1) var<storage, read> pathRanges : array<vec4<u32>>;
@group(0) @binding(2) var<storage, read> pathExpansionConfig : array<u32>;
@group(0) @binding(3) var<storage, read_write> generatedPathVertices : array<u32>;

const PATH_SEGMENT_FIRST : u32 = 1u;
const PATH_SEGMENT_LAST : u32 = 2u;
const PATH_SEGMENT_CLOSED : u32 = 4u;
const COMPACT_PATH_RECORD_WORD_COUNT : u32 = ${Qt}u;

fn getPathComponentCount() -> u32 {
  return pathExpansionConfig[1];
}

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  if (componentIndex >= getPathComponentCount()) {
    return 0.0;
  }
  return pathValues[pointIndex * getPathComponentCount() + componentIndex];
}

fn pathIsClosed(pathStart: u32, pointCount: u32) -> bool {
  if (pointCount < 3u) {
    return false;
  }
  let lastPointIndex = pathStart + pointCount - 1u;
  var componentIndex = 0u;
  loop {
    if (componentIndex >= getPathComponentCount()) {
      break;
    }
    if (
      readPathComponent(pathStart, componentIndex) !=
      readPathComponent(lastPointIndex, componentIndex)
    ) {
      return false;
    }
    componentIndex += 1u;
  }
  return true;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let localRowIndex = globalInvocationId.x;
  let rowCount = pathExpansionConfig[0];
  if (localRowIndex >= rowCount) {
    return;
  }

  let rowStart = pathExpansionConfig[2];
  let generatedRecordStart = pathExpansionConfig[3];
  let recordWordCount = pathExpansionConfig[4];
  let pathRange = pathRanges[rowStart + localRowIndex];
  let pathStart = pathRange.x;
  let pathEnd = pathRange.y;
  let outputStart = pathRange.z - generatedRecordStart;
  let rowIndex = pathRange.w;
  let pointCount = select(0u, pathEnd - pathStart, pathEnd >= pathStart);
  let segmentCount = select(0u, pointCount - 1u, pointCount > 0u);
  let closedPath = pathIsClosed(pathStart, pointCount);

  var segmentOffset = 0u;
  loop {
    if (segmentOffset >= segmentCount) {
      break;
    }
    let segmentStartPointIndex = pathStart + segmentOffset;
    let segmentEndPointIndex = segmentStartPointIndex + 1u;
    var previousPointIndex = segmentStartPointIndex;
    if (segmentOffset > 0u) {
      previousPointIndex = segmentStartPointIndex - 1u;
    } else if (closedPath) {
      previousPointIndex = pathEnd - 2u;
    }
    var nextPointIndex = segmentEndPointIndex + 1u;
    if (segmentOffset == segmentCount - 1u) {
      nextPointIndex = segmentEndPointIndex;
      if (closedPath) {
        nextPointIndex = pathStart + 1u;
      }
    }

    var flags = select(0u, PATH_SEGMENT_CLOSED, closedPath);
    if (segmentOffset == 0u) {
      flags |= PATH_SEGMENT_FIRST;
    }
    if (segmentOffset == segmentCount - 1u) {
      flags |= PATH_SEGMENT_LAST;
    }
    let recordWordOffset = (outputStart + segmentOffset) * recordWordCount;
    if (recordWordCount == COMPACT_PATH_RECORD_WORD_COUNT) {
      generatedPathVertices[recordWordOffset] = segmentStartPointIndex;
      generatedPathVertices[recordWordOffset + 1u] = flags;
      generatedPathVertices[recordWordOffset + 2u] = rowIndex;
    } else {
      generatedPathVertices[recordWordOffset] = segmentStartPointIndex;
      generatedPathVertices[recordWordOffset + 1u] = segmentEndPointIndex;
      generatedPathVertices[recordWordOffset + 2u] = previousPointIndex;
      generatedPathVertices[recordWordOffset + 3u] = nextPointIndex;
      generatedPathVertices[recordWordOffset + 4u] = flags;
      generatedPathVertices[recordWordOffset + 5u] = rowIndex;
    }
    segmentOffset += 1u;
  }
}
`,tn={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathRanges`,type:`read-only-storage`,group:0,location:1},{name:`pathExpansionConfig`,type:`read-only-storage`,group:0,location:2},{name:`generatedPathVertices`,type:`storage`,group:0,location:3}],attributes:[]};function nn(e,t,n){let{valueOffsets:r,recordOffsets:i,batchRowIndexBase:a,rowCount:o}=n,s=new Uint32Array(Math.max(o,1)*Zt);for(let e=0;e<o;e++){let t=e*Zt;s[t]=Math.max(0,r[e]??0),s[t+1]=Math.max(s[t],r[e+1]??s[t]),s[t+2]=Math.max(0,i[e]??0),s[t+3]=a+e}let c=e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-path-ranges`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:s});return{pathRangesBuffer:c,byteLength:s.byteLength,destroy:()=>c.destroy()}}function rn(e,t,n){let{generatedBufferBatch:r,componentCount:i,recordWordCount:a}=n,o=r.rowEnd-r.rowStart;if(a!==Qt&&a!==$t)throw Error(`Unsupported GPU path record word count ${a}; expected ${Qt} or ${$t}`);let s=new Uint32Array([o,i,r.rowStart,r.recordStart,a]);return{expansionConfigBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-expansion-config`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:s}),byteLength:s.byteLength}}function an(e,t,n,r){if(r!==Qt&&r!==$t)throw Error(`Unsupported GPU path record word count ${r}; expected ${Qt} or ${$t}`);let i=Math.max(n,1),a=n*Uint32Array.BYTES_PER_ELEMENT*r;return{compactPathVertexData:e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-generated-path-vertices`,usage:M.VERTEX|M.STORAGE|M.COPY_DST|M.COPY_SRC,data:new Uint32Array(i*r)}),byteLength:a}}function on(e,t,n){let r=Be(e,{id:`${t.id||`gpu-expanded-path-model`}-compute`,source:en,shaderLayout:tn,bindings:{pathValues:n.pathValues,pathRanges:n.pathRanges,pathExpansionConfig:n.expansionInput.expansionConfigBuffer,generatedPathVertices:n.generated.compactPathVertexData}});if(n.rowCount>0&&n.segmentCount>0){let t=e.beginComputePass({});r.kernel.dispatch(t,{bindings:r.bindings,x:Math.ceil(n.rowCount/64)}),t.end(),e.submit()}r.kernel.destroy()}var sn=`segmentStartPointIndices`,cn=`segmentEndPointIndices`,ln=`segmentPreviousPointIndices`,un=`segmentNextPointIndices`,dn=`segmentFlags`,fn=`rowIndices`,G=`compactPathVertexData`,pn=`pathRanges`,mn=`pathViewOrigins`,hn=Uint32Array.BYTES_PER_ELEMENT*3,gn=Uint32Array.BYTES_PER_ELEMENT*6,_n=Uint32Array.BYTES_PER_ELEMENT,vn=Uint32Array.BYTES_PER_ELEMENT*2,yn=Uint32Array.BYTES_PER_ELEMENT*3,bn=Uint32Array.BYTES_PER_ELEMENT*4,xn=Uint32Array.BYTES_PER_ELEMENT*5,Sn=Uint32Array.BYTES_PER_ELEMENT,Cn=Uint32Array.BYTES_PER_ELEMENT*2,wn=[255,255,255,255],Tn=1,En=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`timestamps`,kind:`time`,required:!1,formats:[`vertex-list<float32>`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],Dn={attributes:[{name:sn,location:0,type:`u32`,stepMode:`instance`},{name:dn,location:1,type:`u32`,stepMode:`instance`},{name:fn,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},On=`
  @group(0) @binding(auto) var<storage, read> pathValues : array<f32>;
  @group(0) @binding(auto) var<storage, read> pathRanges : array<vec4<u32>>;
  @group(0) @binding(auto) var<storage, read> pathViewOrigins : array<vec4<f32>>;
  @group(0) @binding(auto) var<storage, read> pathRowColors : array<u32>;
  @group(0) @binding(auto) var<storage, read> pathVertexColors : array<u32>;
  @group(0) @binding(auto) var<storage, read> pathRowWidths : array<f32>;

struct PathStorageStyleConfig {
  constantColor : vec4<f32>,
  constantWidth : f32,
  useRowColors : u32,
  useRowWidths : u32,
  batchRowIndexBase : u32,
  pathComponentCount : u32,
  useViewOrigins : u32,
  useVertexColors : u32,
  _padding1 : u32,
};

@group(0) @binding(auto) var<uniform> pathStorageStyleConfig : PathStorageStyleConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @location(0) segmentStartPointIndices : u32,
  @location(1) segmentFlags : u32,
  @location(2) rowIndices : u32,
};

struct FragmentInputs {
  @builtin(position) position : vec4<f32>,
  @location(0) color : vec4<f32>,
};

fn unpackPathColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  if (componentIndex >= pathStorageStyleConfig.pathComponentCount) {
    return 0.0;
  }
  return pathValues[pointIndex * pathStorageStyleConfig.pathComponentCount + componentIndex];
}

fn readPathPoint(pointIndex: u32) -> vec4<f32> {
  return vec4<f32>(
    readPathComponent(pointIndex, 0u),
    readPathComponent(pointIndex, 1u),
    readPathComponent(pointIndex, 2u),
    readPathComponent(pointIndex, 3u)
  );
}

fn readPathRange(globalRowIndex: u32) -> vec4<u32> {
  return pathRanges[globalRowIndex - pathStorageStyleConfig.batchRowIndexBase];
}

fn readPathViewOrigin(rowIndex: u32) -> vec4<f32> {
  if (pathStorageStyleConfig.useViewOrigins == 0u) {
    return vec4<f32>(0.0);
  }
  return pathViewOrigins[rowIndex];
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  let rowIndex = inputs.rowIndices - pathStorageStyleConfig.batchRowIndexBase;
  let pathRange = readPathRange(inputs.rowIndices);
  let segmentEndPointIndex = min(inputs.segmentStartPointIndices + 1u, pathRange.y - 1u);
  let pathWidth = select(
    pathStorageStyleConfig.constantWidth,
    pathRowWidths[rowIndex],
    pathStorageStyleConfig.useRowWidths != 0u
  );
  let pathPosition = select(
    readPathPoint(inputs.segmentStartPointIndices),
    readPathPoint(segmentEndPointIndex),
    (inputs.vertexIndex & 1u) == 1u
  ) + readPathViewOrigin(rowIndex);
  var outputs : FragmentInputs;
  outputs.position = vec4<f32>(
    pathPosition.xyz + vec3<f32>(0.0, 0.0, pathWidth * 0.0),
    1.0
  );
  outputs.color = pathStorageStyleConfig.constantColor;
  if (pathStorageStyleConfig.useVertexColors != 0u) {
    outputs.color = mix(
      unpackPathColor(pathVertexColors[inputs.segmentStartPointIndices]),
      unpackPathColor(pathVertexColors[segmentEndPointIndex]),
      f32(inputs.vertexIndex & 1u)
    );
  } else if (pathStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackPathColor(pathRowColors[rowIndex]);
  }
  return outputs;
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  return inputs.color;
}
`,K=class extends r{static gpuInputSchema=En;segmentCount;pathRangeBuildTimeMs;pathRangeByteLength;pathRecordByteStride;compactPathVertexByteLength;generatedRenderBufferByteLength;rowStorageByteLength;transientComputeInputByteLength;batches;renderBatches;rowColorsBinding;vertexColorsBinding;rowWidthsBinding;styleConfigBuffer;compactPathVertexData;storageState;pathProps;ownsStorageState;constructor(e,t){if(e.type!==`webgpu`)throw Error(`PathStorageModel is WebGPU-only`);let n=!qn(t),r=n?Mn(e,t):t.storageState;super(e,Nn(t,r)),this.pathProps=t,this.storageState=r,this.ownsStorageState=n,this.applyStorageState(r)}setProps(e){let t={...this.pathProps,...e},n=qn(t),r=e,i=`storageState`in e&&e.storageState!==void 0||r.paths!==void 0||r.shaderLayout!==void 0||r.rowIndexBase!==void 0,a=!n&&(r.colors!==void 0||r.widths!==void 0||r.timestamps!==void 0||r.viewOrigins!==void 0||r.color!==void 0||r.width!==void 0);if(this.pathProps=t,!i){if(a){Hn(this.device,t,this.storageState),this.applyStorageState(this.storageState);let e=J(this.storageState);this.setBindings(q(t,e)),this.setNeedsRedraw(`Storage path row bindings updated`)}return}let o=n?t.storageState:Mn(this.device,t);this.ownsStorageState&&this.storageState.destroy(),this.storageState=o,this.ownsStorageState=!n,this.applyStorageState(o);let s=J(o),c=Y(o);this.setAttributes({[G]:c.compactPathVertexData}),this.setBindings(q(t,s)),this.setInstanceCount(c.segmentCount),this.setNeedsRedraw(`Storage path state updated`)}draw(e,t){return t?this._withDrawParameters(e,t,()=>this.drawPathStorageModelBatches(e)):this.drawPathStorageModelBatches(e)}drawPathStorageModelBatches(e){let t=!0;for(let n of this.storageState.renderBatches){if(n.segmentCount===0)continue;let r=this.storageState.batches[n.rowBindingBatchIndex];if(!r)throw Error(`PathStorageModel render batch is missing its row-binding batch`);this.setAttributes({[G]:n.compactPathVertexData}),this.setBindings(q(this.pathProps,r)),this.setInstanceCount(n.segmentCount),t=super.draw(e)&&t}let n=J(this.storageState),r=Y(this.storageState);return this.setAttributes({[G]:r.compactPathVertexData}),this.setBindings(q(this.pathProps,n)),this.setInstanceCount(this.storageState.segmentCount),t}destroy(){this.ownsStorageState&&this.storageState.destroy(),super.destroy()}applyStorageState(e){this.segmentCount=e.segmentCount,this.pathRangeBuildTimeMs=e.pathRangeBuildTimeMs,this.pathRangeByteLength=e.pathRangeByteLength,this.pathRecordByteStride=e.pathRecordByteStride,this.compactPathVertexByteLength=e.compactPathVertexByteLength,this.generatedRenderBufferByteLength=e.generatedRenderBufferByteLength,this.rowStorageByteLength=e.rowStorageByteLength,this.transientComputeInputByteLength=e.transientComputeInputByteLength,this.batches=e.batches,this.renderBatches=e.renderBatches,this.rowColorsBinding=e.rowColorsBinding,this.vertexColorsBinding=e.vertexColorsBinding,this.rowWidthsBinding=e.rowWidthsBinding,this.styleConfigBuffer=e.styleConfigBuffer,this.compactPathVertexData=e.compactPathVertexData}};function kn(e){return An(new Set(e.attributes.map(e=>e.name)))?`legacy`:`compact`}function An(e){return e.has(cn)||e.has(ln)||e.has(un)}function jn(e){return e===`legacy`?gn:hn}function Mn(e,t){if(e.type!==`webgpu`)throw Error(`createPathStorageState requires a WebGPU device`);let n=Jn(),r=jn(kn(t.shaderLayout??Dn)),i=r/Uint32Array.BYTES_PER_ELEMENT,a=Rt(t,K.gpuInputSchema),o=Fn(e,t),s=[...o.ownedResources],c=[],l=[],u=[],d=0,f=0,p=0,m=o.byteLength,h=0;for(let[n,g]of a.batches.entries()){let a=nn(e,{id:t.id},{valueOffsets:g.valueOffsets,recordOffsets:g.recordOffsets,batchRowIndexBase:g.batchRowIndexBase,rowCount:g.rowCount});c.push(a),f+=a.byteLength;let _=In(e,t,g,o),v=Ee({device:e,recordOffsets:g.recordOffsets,recordByteStride:r,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`PathStorageModel indexed generated path vertex data`});for(let r of v){let o=rn(e,{id:t.id},{generatedBufferBatch:r,componentCount:g.componentCount,recordWordCount:i}),s=an(e,{id:t.id},r.recordCount,i);on(e,{id:t.id},{pathValues:g.pathValuesBinding,pathRanges:a.pathRangesBuffer,expansionInput:o,generated:s,rowCount:r.rowEnd-r.rowStart,segmentCount:r.recordCount}),u.push({rowBindingBatchIndex:n,rowStart:r.rowStart,rowEnd:r.rowEnd,segmentCount:r.recordCount,compactPathVertexData:s.compactPathVertexData}),p+=s.byteLength,h+=o.byteLength,o.expansionConfigBuffer.destroy()}l.push({..._,batchRowIndexBase:g.batchRowIndexBase,rowCount:g.rowCount,segmentCount:g.segmentCount,pathValuesBinding:g.pathValuesBinding,pathRangesBinding:a.pathRangesBuffer,...g.timestampsBinding?{pathTimestampsBinding:g.timestampsBinding}:{},pathViewOriginsBinding:_.pathViewOriginsBinding}),s.push(..._.ownedResources),m+=_.ownedByteLength,d+=g.segmentCount}let g=J({batches:l}),_=Y({renderBatches:u}),v=!1;return{segmentCount:d,pathRangeBuildTimeMs:Jn()-n,pathRangeByteLength:f,pathRecordByteStride:r,compactPathVertexByteLength:p,generatedRenderBufferByteLength:p,rowStorageByteLength:m,transientComputeInputByteLength:h,batches:l,renderBatches:u,ownedRowBindingResources:s,rowColorsBinding:g.rowColorsBinding,vertexColorsBinding:g.vertexColorsBinding,rowWidthsBinding:g.rowWidthsBinding,styleConfigBuffer:g.styleConfigBuffer,compactPathVertexData:_.compactPathVertexData,destroy:()=>{if(!v){v=!0,Gn(s),Gn(c);for(let e of u)e.compactPathVertexData.destroy()}}}}function Nn(e,t){let n=e.shaderLayout??Dn,r=J(t),i=Y(t);return{...e,source:e.source??On,shaderLayout:n,bindings:q(e,r),attributes:{...e.attributes||{},[G]:i.compactPathVertexData},bufferLayout:[...e.bufferLayout||[],Pn(n,t.pathRecordByteStride)],topology:e.topology??`line-list`,vertexCount:e.vertexCount??2,instanceCount:i.segmentCount}}function q(e,t){return{...e.bindings||{},pathValues:t.pathValuesBinding,[pn]:t.pathRangesBinding,[mn]:t.pathViewOriginsBinding,pathRowColors:t.rowColorsBinding,pathVertexColors:t.vertexColorsBinding,pathRowWidths:t.rowWidthsBinding,...t.pathTimestampsBinding?{pathTimestamps:t.pathTimestampsBinding}:{},pathStorageStyleConfig:t.styleConfigBuffer}}function Pn(e,t){let n=new Set(e.attributes.map(e=>e.name)),r=t===gn,i=[];if(n.has(sn)&&i.push({attribute:sn,format:`uint32`,byteOffset:0}),!r&&An(n))throw Error(`PathStorageModel storageState uses compact path records, but the shader layout requests legacy segment neighbor attributes`);return r&&n.has(cn)&&i.push({attribute:cn,format:`uint32`,byteOffset:_n}),r&&n.has(ln)&&i.push({attribute:ln,format:`uint32`,byteOffset:vn}),r&&n.has(un)&&i.push({attribute:un,format:`uint32`,byteOffset:yn}),n.has(dn)&&i.push({attribute:dn,format:`uint32`,byteOffset:r?bn:Sn}),n.has(fn)&&i.push({attribute:fn,format:`uint32`,byteOffset:r?xn:Cn}),{name:G,stepMode:`instance`,byteStride:t,attributes:i}}function Fn(e,t){let n=t.id||`path-storage-model`,r=Ln(e,`${n}-default-row-colors`,`unorm8x4`,new Uint8Array(t.color??wn)),i=Ln(e,`${n}-default-row-widths`,`float32`,new Float32Array([t.width??Tn])),a=Ln(e,`${n}-default-view-origins`,`float32x4`,new Float32Array(4));return{colorsBinding:Rn(r),vertexColorsBinding:Rn(r),widthsBinding:Rn(i),viewOriginsBinding:Rn(a),byteLength:Uint8Array.BYTES_PER_ELEMENT*4+Float32Array.BYTES_PER_ELEMENT+Float32Array.BYTES_PER_ELEMENT*4,ownedResources:[r,i,a]}}function In(e,t,n,r){let i=Vn(t,n.batchRowIndexBase,n.componentCount),a=new A(e,{id:`${t.id||`path-storage-model`}-style-config-${n.batchRowIndexBase}`,usage:M.UNIFORM|M.COPY_DST|M.COPY_SRC,data:i});return{pathViewOriginsBinding:n.viewOriginsBinding??r.viewOriginsBinding,rowColorsBinding:t.colors&&zn(t.colors)&&n.colorsBinding?n.colorsBinding:r.colorsBinding,vertexColorsBinding:t.colors&&Bn(t.colors)&&n.colorsBinding?n.colorsBinding:r.vertexColorsBinding,rowWidthsBinding:n.widthsBinding??r.widthsBinding,styleConfigBuffer:a,ownedResources:[a],ownedByteLength:i.byteLength}}function Ln(e,t,n,r){return new j({type:`buffer`,name:t,buffer:e.createBuffer({id:t,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:r}),format:n,length:1,ownsBuffer:!0})}function Rn(e){let[t,...n]=e.data;if(!t||n.length>0)throw Error(`Storage path vector "${e.name}" requires exactly one GPUData chunk`);let r=t.buffer;return r instanceof A?r.buffer:r}function zn(e){return e.format===`unorm8x4`}function Bn(e){return e.format===`vertex-list<unorm8x4>`}function Vn(e,t,n){let r=new ArrayBuffer(48),i=new Float32Array(r),a=new Uint32Array(r),o=e.color??wn;return i[0]=o[0]/255,i[1]=o[1]/255,i[2]=o[2]/255,i[3]=o[3]/255,i[4]=e.width??Tn,a[5]=e.colors&&zn(e.colors)?1:0,a[6]=+!!e.widths,a[7]=t,a[8]=n,a[9]=+!!e.viewOrigins,a[10]=e.colors&&Bn(e.colors)?1:0,a}function Hn(e,t,n){let r=Rt(t,K.gpuInputSchema);Un(n,r.batches);let i=[],a=Fn(e,t);i.push(...a.ownedResources);let o=a.byteLength,s=r.batches.map((r,s)=>{let c=n.batches[s],l=In(e,t,r,a);return i.push(...l.ownedResources),o+=l.ownedByteLength,{...l,batchRowIndexBase:c.batchRowIndexBase,rowCount:c.rowCount,segmentCount:c.segmentCount,pathValuesBinding:c.pathValuesBinding,pathRangesBinding:c.pathRangesBinding,...r.timestampsBinding?{pathTimestampsBinding:r.timestampsBinding}:{},pathViewOriginsBinding:l.pathViewOriginsBinding}});Kn(n.ownedRowBindingResources,i),n.batches=s,n.rowStorageByteLength=o,Wn(n)}function Un(e,t){if(t.length!==e.batches.length)throw Error(`PathStorageModel row-binding updates must preserve path batch count`);for(let[n,r]of t.entries()){let t=e.batches[n];if(!t||t.batchRowIndexBase!==r.batchRowIndexBase||t.rowCount!==r.rowCount||t.segmentCount!==r.segmentCount)throw Error(`PathStorageModel row-binding updates must preserve path batch rows`)}}function Wn(e){let t=J(e),n=Y(e);e.rowColorsBinding=t.rowColorsBinding,e.vertexColorsBinding=t.vertexColorsBinding,e.rowWidthsBinding=t.rowWidthsBinding,e.styleConfigBuffer=t.styleConfigBuffer,e.compactPathVertexData=n.compactPathVertexData}function Gn(e){for(let t of e)t.destroy()}function Kn(e,t){Gn(e),e.splice(0,e.length,...t)}function J(e){let t=e.batches[0];if(!t)throw Error(`PathStorageState requires at least one row-binding batch`);return t}function Y(e){let t=e.renderBatches[0];if(!t)throw Error(`PathStorageState requires at least one render batch`);return t}function qn(e){return`storageState`in e&&e.storageState!==void 0}function Jn(){return typeof performance>`u`?Date.now():performance.now()}var Yn=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`timestamps`,kind:`time`,required:!0,formats:[`vertex-list<float32>`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],Xn=`
  @group(0) @binding(auto) var<storage, read> pathValues : array<f32>;
  @group(0) @binding(auto) var<storage, read> pathRanges : array<vec4<u32>>;
  @group(0) @binding(auto) var<storage, read> pathViewOrigins : array<vec4<f32>>;
  @group(0) @binding(auto) var<storage, read> pathRowColors : array<u32>;
  @group(0) @binding(auto) var<storage, read> pathVertexColors : array<u32>;
  @group(0) @binding(auto) var<storage, read> pathRowWidths : array<f32>;
  @group(0) @binding(auto) var<storage, read> pathTimestamps : array<f32>;

struct PathStorageStyleConfig {
  constantColor : vec4<f32>,
  constantWidth : f32,
  useRowColors : u32,
  useRowWidths : u32,
  batchRowIndexBase : u32,
  pathComponentCount : u32,
  useViewOrigins : u32,
  useVertexColors : u32,
  _padding1 : u32,
};

struct TripPathConfig {
  currentTime : f32,
  trailLength : f32,
  fadeTrail : u32,
  _padding0 : u32,
};

@group(0) @binding(auto) var<uniform> pathStorageStyleConfig : PathStorageStyleConfig;
@group(0) @binding(auto) var<uniform> tripPathConfig : TripPathConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @location(0) segmentStartPointIndices : u32,
  @location(1) segmentFlags : u32,
  @location(2) rowIndices : u32,
};

struct FragmentInputs {
  @builtin(position) position : vec4<f32>,
  @location(0) color : vec4<f32>,
  @location(1) time : f32,
};

fn unpackPathColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  if (componentIndex >= pathStorageStyleConfig.pathComponentCount) {
    return 0.0;
  }
  return pathValues[pointIndex * pathStorageStyleConfig.pathComponentCount + componentIndex];
}

fn readPathPoint(pointIndex: u32) -> vec4<f32> {
  return vec4<f32>(
    readPathComponent(pointIndex, 0u),
    readPathComponent(pointIndex, 1u),
    readPathComponent(pointIndex, 2u),
    readPathComponent(pointIndex, 3u)
  );
}

fn readPathRange(globalRowIndex: u32) -> vec4<u32> {
  return pathRanges[globalRowIndex - pathStorageStyleConfig.batchRowIndexBase];
}

fn readPathViewOrigin(rowIndex: u32) -> vec4<f32> {
  if (pathStorageStyleConfig.useViewOrigins == 0u) {
    return vec4<f32>(0.0);
  }
  return pathViewOrigins[rowIndex];
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  let rowIndex = inputs.rowIndices - pathStorageStyleConfig.batchRowIndexBase;
  let pathRange = readPathRange(inputs.rowIndices);
  let segmentEndPointIndex = min(inputs.segmentStartPointIndices + 1u, pathRange.y - 1u);
  let pathWidth = select(
    pathStorageStyleConfig.constantWidth,
    pathRowWidths[rowIndex],
    pathStorageStyleConfig.useRowWidths != 0u
  );
  let useSegmentEnd = (inputs.vertexIndex & 1u) == 1u;
  let pathPosition = select(
    readPathPoint(inputs.segmentStartPointIndices),
    readPathPoint(segmentEndPointIndex),
    useSegmentEnd
  ) + readPathViewOrigin(rowIndex);
  var outputs : FragmentInputs;
  outputs.position = vec4<f32>(
    pathPosition.xyz + vec3<f32>(0.0, 0.0, pathWidth * 0.0),
    1.0
  );
  outputs.color = pathStorageStyleConfig.constantColor;
  if (pathStorageStyleConfig.useVertexColors != 0u) {
    outputs.color = select(
      unpackPathColor(pathVertexColors[inputs.segmentStartPointIndices]),
      unpackPathColor(pathVertexColors[segmentEndPointIndex]),
      useSegmentEnd
    );
  } else if (pathStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackPathColor(pathRowColors[rowIndex]);
  }
  outputs.time = select(
    pathTimestamps[inputs.segmentStartPointIndices],
    pathTimestamps[segmentEndPointIndex],
    useSegmentEnd
  );
  return outputs;
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  if (
    inputs.time > tripPathConfig.currentTime ||
    (tripPathConfig.fadeTrail != 0u &&
      inputs.time < tripPathConfig.currentTime - tripPathConfig.trailLength)
  ) {
    discard;
  }
  var color = inputs.color;
  if (tripPathConfig.fadeTrail != 0u) {
    color.a *= 1.0 - (tripPathConfig.currentTime - inputs.time) / tripPathConfig.trailLength;
  }
  return color;
}
`,Zn=class e extends K{static gpuInputSchema=Yn;tripProps;tripConfigBuffer;constructor(t,n){Qn(n)&&_e(`PathTripsStorageModel`,e.gpuInputSchema,{paths:n.paths,colors:n.colors,widths:n.widths,timestamps:n.timestamps,viewOrigins:n.viewOrigins});let r=$n(t,n);super(t,{...n,source:n.source??Xn,bindings:{...n.bindings||{},tripPathConfig:r}}),this.tripProps=n,this.tripConfigBuffer=r}setProps(e){let t={...this.tripProps,...e};(e.currentTime!==void 0||e.trailLength!==void 0||e.fadeTrail!==void 0)&&this.tripConfigBuffer.write(er(t)),this.tripProps=t,super.setProps({...e,bindings:{...e.bindings||this.tripProps.bindings||{},tripPathConfig:this.tripConfigBuffer}})}destroy(){this.tripConfigBuffer.destroy(),super.destroy()}};function Qn(e){return`paths`in e}function $n(e,t){return new A(e,{id:`${t.id||`path-trips-storage-model`}-trip-config`,usage:M.UNIFORM|M.COPY_DST|M.COPY_SRC,data:er(t)})}function er(e){let t=new ArrayBuffer(16),n=new Float32Array(t),r=new Uint32Array(t);return n[0]=e.currentTime,n[1]=e.trailLength,r[2]=e.fadeTrail===!1?0:1,r}var tr=`
@group(0) @binding(0) var<storage, read> pathValues : array<f32>;
@group(0) @binding(1) var<storage, read> pathRanges : array<vec2<u32>>;
@group(0) @binding(2) var<storage, read> closedFlags : array<u32>;

struct PathClosureConfig {
  epsilon : f32,
  rowCount : u32,
  componentCount : u32,
  _padding0 : u32,
};

@group(0) @binding(3) var<uniform> pathClosureConfig : PathClosureConfig;
@group(0) @binding(4) var<storage, read_write> needsInjection : array<u32>;

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  return pathValues[pointIndex * pathClosureConfig.componentCount + componentIndex];
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  if (rowIndex >= pathClosureConfig.rowCount) {
    return;
  }

  needsInjection[rowIndex] = 0u;
  if (closedFlags[rowIndex] == 0u) {
    return;
  }

  let pathRange = pathRanges[rowIndex];
  let pathStart = pathRange.x;
  let pathEnd = pathRange.y;
  let pointCount = select(0u, pathEnd - pathStart, pathEnd >= pathStart);
  if (pointCount <= 1u) {
    return;
  }

  let lastPointIndex = pathStart + pointCount - 1u;
  var componentIndex = 0u;
  loop {
    if (componentIndex >= pathClosureConfig.componentCount) {
      break;
    }
    let firstComponent = readPathComponent(pathStart, componentIndex);
    let lastComponent = readPathComponent(lastPointIndex, componentIndex);
    if (!(abs(firstComponent - lastComponent) <= pathClosureConfig.epsilon)) {
      needsInjection[rowIndex] = 1u;
      return;
    }
    componentIndex += 1u;
  }
}
`,nr={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathRanges`,type:`read-only-storage`,group:0,location:1},{name:`closedFlags`,type:`read-only-storage`,group:0,location:2},{name:`pathClosureConfig`,type:`uniform`,group:0,location:3},{name:`needsInjection`,type:`storage`,group:0,location:4}],attributes:[]},rr=`
@group(0) @binding(0) var<storage, read> pathValues : array<f32>;
@group(0) @binding(1) var<storage, read> pathScatterRanges : array<vec4<u32>>;

struct PathScatterConfig {
  rowCount : u32,
  componentCount : u32,
  _padding0 : u32,
  _padding1 : u32,
};

@group(0) @binding(2) var<uniform> pathScatterConfig : PathScatterConfig;
@group(0) @binding(3) var<storage, read_write> outputPathValues : array<f32>;

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  return pathValues[pointIndex * pathScatterConfig.componentCount + componentIndex];
}

fn writePathComponent(pointIndex: u32, componentIndex: u32, value: f32) {
  outputPathValues[pointIndex * pathScatterConfig.componentCount + componentIndex] = value;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  if (rowIndex >= pathScatterConfig.rowCount) {
    return;
  }

  let pathRange = pathScatterRanges[rowIndex];
  let pathStart = pathRange.x;
  let pathEnd = pathRange.y;
  let outputStart = pathRange.z;
  let needsInjection = pathRange.w != 0u;
  let pointCount = select(0u, pathEnd - pathStart, pathEnd >= pathStart);

  var pointOffset = 0u;
  loop {
    if (pointOffset >= pointCount) {
      break;
    }
    var componentIndex = 0u;
    loop {
      if (componentIndex >= pathScatterConfig.componentCount) {
        break;
      }
      writePathComponent(
        outputStart + pointOffset,
        componentIndex,
        readPathComponent(pathStart + pointOffset, componentIndex)
      );
      componentIndex += 1u;
    }
    pointOffset += 1u;
  }

  if (needsInjection && pointCount > 0u) {
    var componentIndex = 0u;
    loop {
      if (componentIndex >= pathScatterConfig.componentCount) {
        break;
      }
      writePathComponent(
        outputStart + pointCount,
        componentIndex,
        readPathComponent(pathStart, componentIndex)
      );
      componentIndex += 1u;
    }
  }
}
`,ir={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathScatterRanges`,type:`read-only-storage`,group:0,location:1},{name:`pathScatterConfig`,type:`uniform`,group:0,location:2},{name:`outputPathValues`,type:`storage`,group:0,location:3}],attributes:[]};async function ar(e,t){let n=or(t),r=kr(t.paths),i=cr(t.paths,t.closed);if(e.type!==`webgpu`)return Cr(e,t,i,n);let a=await Promise.all(i.map((r,i)=>dr(e,t,r,i,n)));return new j({type:`data`,name:t.paths.name,dataType:r,format:t.paths.format,data:a,stride:t.paths.stride,byteStride:t.paths.byteStride,rowByteLength:t.paths.rowByteLength,ownsData:!0})}function or(e){if(sr(kr(e.paths)),!(e.closed.type instanceof je))throw Error(`closeArrowPaths closed flags must be Vector<Bool>`);if(e.closed.length!==e.paths.length)throw Error(`closeArrowPaths closed flag rows must match path rows (${e.closed.length} !== ${e.paths.length})`);if(e.closed.data.some(e=>e.nullCount>0))throw Error(`closeArrowPaths closed flags cannot contain null rows`);if(!Number.isFinite(e.epsilon)||e.epsilon<0)throw Error(`closeArrowPaths epsilon must be a finite non-negative number`);return Math.fround(e.epsilon)}function sr(e){if(!b(e)||!P.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<1||e.children[0].type.listSize>4||!(e.children[0].type.children[0]?.type instanceof R))throw Error(`closeArrowPaths paths must be GPUVector<List<FixedSizeList<Float32>[1..4]>>`)}function cr(e,t){let n=lr(t),r=[],i=0;for(let t of e.data){if(!t.valueOffsets||t.valueByteLength===void 0)throw Error(`closeArrowPaths paths require copied variable-length Arrow offset metadata`);ur(t.valueOffsets,t.length),r.push({pathData:t,valueOffsets:t.valueOffsets,valueByteLength:t.valueByteLength,closedFlags:n.subarray(i,i+t.length),rowIndexBase:i}),i+=t.length}return r}function lr(e){let t=new Uint32Array(e.length);for(let n=0;n<e.length;n++)t[n]=+!!e.get(n);return t}function ur(e,t){if(e.length!==t+1)throw Error(`closeArrowPaths path offsets must contain one trailing entry per path chunk`);let n=e[0]??0;if(n!==0)throw Error(`closeArrowPaths path offsets must be normalized to start at zero`);for(let t=1;t<e.length;t++){let r=e[t]??n;if(r<n)throw Error(`closeArrowPaths path offsets must be monotonically non-decreasing`);n=r}}async function dr(e,t,n,r,i){let a=kr(t.paths),o=Or(a),s=fr(e,t,n,r,o,i),c;try{pr(e,t,n,s),c=await mr(s.needsInjectionBuffer,n.pathData.length)}finally{s.pathRangesBuffer.destroy(),s.closedFlagsBuffer.destroy(),s.pathClosureConfigBuffer.destroy(),s.needsInjectionBuffer.destroy()}let l=xr(n.valueOffsets,c,n.pathData.length),u=hr(e,t,n,r,o,l,c);try{gr(e,t,n,u)}finally{u.pathScatterRangesBuffer.destroy(),u.pathScatterConfigBuffer.destroy()}let d=(l[l.length-1]??0)*o*Float32Array.BYTES_PER_ELEMENT;return new Te({buffer:u.outputPathValuesBuffer,dataType:a,format:n.pathData.format,length:n.pathData.length,stride:n.pathData.stride,byteStride:n.pathData.byteStride,rowByteLength:n.pathData.rowByteLength,readbackMetadata:Sr(l,d),valueOffsets:l,valueByteLength:d})}function fr(e,t,n,r,i,a){let o=n.pathData.length,s=new Uint32Array(Math.max(o,1)*2);for(let e=0;e<o;e++){let t=e*2,r=n.valueOffsets[e]??0,i=n.valueOffsets[e+1]??r;s[t]=r,s[t+1]=Math.max(r,i)}let c=yr(a,o,i),l=t.id||`closed-arrow-paths`;return{pathRangesBuffer:e.createBuffer({id:`${l}-ranges-${r}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:s}),closedFlagsBuffer:e.createBuffer({id:`${l}-closed-flags-${r}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:br(n.closedFlags)}),pathClosureConfigBuffer:new A(e,{id:`${l}-closure-config-${r}`,usage:M.UNIFORM|M.COPY_DST|M.COPY_SRC,data:c}),needsInjectionBuffer:e.createBuffer({id:`${l}-needs-injection-${r}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:new Uint32Array(Math.max(o,1))})}}function pr(e,t,n,r){let i={pathValues:_r(n),pathRanges:r.pathRangesBuffer,closedFlags:r.closedFlagsBuffer,pathClosureConfig:r.pathClosureConfigBuffer.buffer,needsInjection:r.needsInjectionBuffer},a=ne(e,{id:`${t.id||`closed-arrow-paths`}-classify`,source:tr,shaderLayout:nr});if(n.pathData.length>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.pathData.length/64),bindings:i}),t.end(),e.submit()}a.destroy()}async function mr(e,t){if(t===0)return new Uint32Array;let n=await e.readAsync(0,t*Uint32Array.BYTES_PER_ELEMENT);return new Uint32Array(n.buffer,n.byteOffset,t).slice()}function hr(e,t,n,r,i,a,o){let s=n.pathData.length,c=new Uint32Array(Math.max(s,1)*4);for(let e=0;e<s;e++){let t=e*4,r=n.valueOffsets[e]??0,i=n.valueOffsets[e+1]??r;c[t]=r,c[t+1]=Math.max(r,i),c[t+2]=a[e]??0,c[t+3]=o[e]??0}let l=(a[a.length-1]??0)*i*Float32Array.BYTES_PER_ELEMENT,u=t.id||`closed-arrow-paths`;return{pathScatterRangesBuffer:e.createBuffer({id:`${u}-scatter-ranges-${r}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:c}),pathScatterConfigBuffer:new A(e,{id:`${u}-scatter-config-${r}`,usage:M.UNIFORM|M.COPY_DST|M.COPY_SRC,data:new Uint32Array([s,i,0,0])}),outputPathValuesBuffer:new A(e,{id:`${u}-closed-values-${r}`,usage:M.VERTEX|M.STORAGE|M.COPY_DST|M.COPY_SRC,byteLength:Math.max(l,Float32Array.BYTES_PER_ELEMENT)})}}function gr(e,t,n,r){let i={pathValues:_r(n),pathScatterRanges:r.pathScatterRangesBuffer,pathScatterConfig:r.pathScatterConfigBuffer.buffer,outputPathValues:r.outputPathValuesBuffer.buffer},a=ne(e,{id:`${t.id||`closed-arrow-paths`}-scatter`,source:rr,shaderLayout:ir});if(n.pathData.length>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.pathData.length/64),bindings:i}),t.end(),e.submit()}a.destroy()}function _r(e){return{buffer:vr(e.pathData),offset:e.pathData.byteOffset,...e.valueByteLength>0?{size:e.valueByteLength}:{}}}function vr(e){return e.buffer instanceof A?e.buffer.buffer:e.buffer}function yr(e,t,n){let r=new ArrayBuffer(16),i=new Float32Array(r),a=new Uint32Array(r);return i[0]=e,a[1]=t,a[2]=n,a}function br(e){return e.length>0?e:new Uint32Array(1)}function xr(e,t,n){let r=new Int32Array(n+1);for(let i=0;i<n;i++){let n=e[i]??0,a=e[i+1]??n,o=Math.max(0,a-n);r[i+1]=r[i]+o+ +!!t[i]}return r}function Sr(e,t){return{kind:`variable-length-attribute`,valueOffsets:e,nullCount:0,valueByteLength:t}}async function Cr(e,t,n,r){let i=await Se(t.paths),a=Or(kr(t.paths)),o=i.data.map((e,t)=>wr(e,n[t],a,r)),s=new z(o);return t.paths.format?D(e,s,{name:t.paths.name,format:t.paths.format,...t.id?{id:`${t.id}-cpu-closed-paths`}:{}}):D(e,s,{name:t.paths.name,...t.id?{id:`${t.id}-cpu-closed-paths`}:{}})}function wr(e,t,n,r){if(!t)throw Error(`closeArrowPaths CPU fallback requires path chunk metadata`);let i=k(e),a=Tr(i,t.valueOffsets,t.closedFlags,n,r,e.length),o=xr(t.valueOffsets,a,e.length),s=Er(i,t.valueOffsets,o,a,n,e.length);return Dr(e.type,o,s)}function Tr(e,t,n,r,i,a){let o=new Uint32Array(a);for(let s=0;s<a;s++){if(!n[s])continue;let a=t[s]??0,c=t[s+1]??a,l=Math.max(0,c-a);if(l<=1)continue;let u=a+l-1;for(let t=0;t<r;t++){let n=e[a*r+t]??0,c=e[u*r+t]??0;if(!(Math.abs(n-c)<=i)){o[s]=1;break}}}return o}function Er(e,t,n,r,i,a){let o=n[n.length-1]??0,s=new Float32Array(o*i);for(let o=0;o<a;o++){let a=t[o]??0,c=t[o+1]??a,l=n[o]??0,u=Math.max(0,c-a),d=a*i,f=c*i;if(s.set(e.subarray(d,f),l*i),r[o]&&u>0){let t=e.subarray(d,d+i);s.set(t,(l+u)*i)}}return s}function Dr(e,t,n){let r=e.children[0].type,i=new W(new R,0,n.length,0,{[I.DATA]:n}),a=new W(r,0,r.listSize===0?0:n.length/r.listSize,0,{},[i]);return new W(e,0,t.length-1,0,{[I.OFFSET]:t},[a])}function Or(e){let t=e.children[0]?.type;if(!t||!P.isFixedSizeList(t))throw Error(`closeArrowPaths paths require FixedSizeList coordinate elements`);return t.listSize}function kr(e){return re(e)}function Ar(e,t){if(!t)return N(new R,4,e);let n=[],r=0;for(let i of t){let t=r+i;n.push(N(new R,4,e.slice(r*4,t*4)).data[0]),r=t}if(r*4!==e.length)throw Error(`Arrow path view-origin chunk rows must cover every source row`);return new z(n)}function jr(e,t){let n=0;for(let r of e.data){let e=n+r.length;r.buffer.write(t.subarray(n*4,e*4),r.byteOffset),n=e}if(n*4!==t.length)throw Error(`Arrow path view-origin GPU chunks must cover every source row`)}function Mr(e,t,n){if(n.length<16)throw Error(`convertArrowPathToGPUVectors updateViewOrigins requires a 4x4 modelViewMatrix`);for(let r=0;r<t.length/4;r++){let i=r*4,a=t[i]??0,o=t[i+1]??0,s=t[i+2]??0;e[i]=(n[0]??0)*a+(n[4]??0)*o+(n[8]??0)*s+(n[12]??0),e[i+1]=(n[1]??0)*a+(n[5]??0)*o+(n[9]??0)*s+(n[13]??0),e[i+2]=(n[2]??0)*a+(n[6]??0)*o+(n[10]??0)*s+(n[14]??0),e[i+3]=t[i+3]??0}}var Nr=`segmentStartPositions`,Pr=`segmentEndPositions`,Fr=`segmentPreviousPositions`,Ir=`segmentNextPositions`,Lr=`segmentStartColors`,Rr=`segmentEndColors`,zr=`segmentFlags`,Br=`rowIndices`,Vr=`pathViewOrigins`,Hr=1,Ur=2,Wr=4,Gr=Float32Array.BYTES_PER_ELEMENT*16+Uint32Array.BYTES_PER_ELEMENT*4,Kr=Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),qr={attributes:[{name:Nr,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:Pr,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:Lr,location:2,type:`u32`,stepMode:`instance`},{name:Rr,location:3,type:`u32`,stepMode:`instance`},{name:Vr,location:4,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]};function Jr(e){if(e.rowTable.schema.fields.length>0&&e.rowTable.numRows!==e.paths.length)throw Error(`PathAttributeModel requires rowTable rows to match path rows`);X(e.rowTable,Nr),X(e.rowTable,Pr),X(e.rowTable,Fr),X(e.rowTable,Ir),X(e.rowTable,Lr),X(e.rowTable,Rr),X(e.rowTable,zr),X(e.rowTable,Br),X(e.rowTable,Vr);let t=Ii(),n=ri(e.rowTable),r=ii(e.paths,e.viewOrigins,n),i=ji(r.startIndices,e.rowIndexBase),a=ji(r.startIndices),o=[],s={};for(let t of e.rowTable.schema.fields){let n=e.rowTable.getChild(t.name);n&&ie(n.type)&&(o.push(t),s[t.name]=E(n,a))}o.push(Mi(Nr,4)),o.push(Mi(Pr,4)),o.push(Mi(Fr,4)),o.push(Mi(Ir,4)),o.push(new H(zr,new Ae,!1)),o.push(new H(Br,new Ae,!1)),s[Nr]=N(new R,4,r.segmentStartPositions),s[Pr]=N(new R,4,r.segmentEndPositions),s[Fr]=N(new R,4,r.segmentPreviousPositions),s[Ir]=N(new R,4,r.segmentNextPositions),s[zr]=Ni(new Ae,r.segmentFlags),s[Br]=Ni(new Ae,i);let c=Ii()-t,l=Pi(s);return{table:new U(new Pe(o,e.rowTable.schema.metadata),s),segmentLayout:r,segmentAttributeBuildTimeMs:c,attributeByteLength:l}}function Yr(e,t){let n=Jr({rowTable:t.rowTable,paths:t.paths,viewOrigins:t.viewOrigins,rowIndexBase:t.rowIndexBase}),r=Ee({device:e,recordOffsets:n.segmentLayout.startIndices,recordByteStride:Gr,resourceLabel:`PathAttributeModel expanded path vertex data`}),i=r.map(r=>ki(e,{id:t.id},{segmentTable:n,generatedBufferBatch:r})),a=r.map(r=>Ai(e,{id:t.id},n,r)),o=i[0],s=a[0];if(!o||!s)throw Error(`PathAttributeModel requires at least one generated path render batch`);let c=r.map((e,t)=>({rowStart:e.rowStart,rowEnd:e.rowEnd,segmentCount:e.recordCount,expandedPathVertexData:i[t].buffer,pathViewOriginData:a[t].buffer})),l=!1;return{segmentTable:n,segmentLayout:n.segmentLayout,expandedPathVertexData:o.buffer,pathViewOriginData:s.buffer,renderBatches:c,generatedBufferBatches:r,destroy:()=>{l||(l=!0,Fi(c))}}}function Xr(e,t){if(!t.pathState)throw Error(`makePathAttributeModelProps requires pathState prepared by convertArrowPathToGPUVectors()`);let{allowWebGLOnlyFormats:n,...r}=t,i=t.shaderLayout??qr;return{...r,shaderLayout:i,ownsTable:!0,table:De(e,Oi(t.pathState.segmentTable.table,t.pathState.generatedBufferBatches),{shaderLayout:i,allowWebGLOnlyFormats:n})}}async function Zr(e,t,n={}){Qr(t),$r(t);let r=n.id||`arrow-path-model`,i=hi(t.paths),a=i.sourceOrigins,o=i.paths.data.map(e=>e.length),s=ci(i.paths.type),c=D(e,i.paths,{name:`paths`,id:`${r}-paths`,format:s}),l=i.paths;if(t.closed){let i=await ar(e,{paths:c,closed:t.closed,epsilon:n.closeEpsilon??0,id:`${r}-closed`});c.destroy(),c=i,l=await Se(c)}let u=t.colors?D(e,t.colors,{name:`colors`,id:`${r}-colors`,format:li(t.colors.type),preserveDataChunks:!0}):void 0,d=t.widths?D(e,t.widths,{name:`widths`,id:`${r}-widths`,format:`float32`,preserveDataChunks:!0}):void 0,f=new Float32Array(t.paths.length*4),p=a?Ar(f,o):void 0,m=a?D(e,p,{name:Vr,id:`${r}-view-origins`,format:`float32x4`,preserveDataChunks:!0}):void 0;a&&(Mr(f,a,Kr),jr(m,f));let h={};t.colors&&(h.colors=t.colors),t.widths&&(h.widths=t.widths);let g=Yr(e,{id:r,rowTable:new U(h),paths:l,viewOrigins:p,rowIndexBase:n.rowIndexBase}),_=!1,v=({modelViewMatrix:e})=>{a&&m&&(Mr(f,a,e),jr(m,f),vi(g,f))};return{id:r,paths:c,...u?{colors:u}:{},...d?{widths:d}:{},...m?{viewOrigins:m}:{},pathState:g,...a?{sourceOrigins:a}:{},updateViewOrigins:v,destroy:()=>{_||(_=!0,g.destroy(),c.destroy(),u?.destroy(),d?.destroy(),m?.destroy())}}}function Qr(e){if(ti(e.paths.type,`paths`),e.colors&&!si(e.colors.type))throw Error(`convertArrowPathToGPUVectors colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.widths&&!(e.widths.type instanceof R))throw Error(`convertArrowPathToGPUVectors widths must be Vector<Float32>`);if(e.closed&&!(e.closed.type instanceof je))throw Error(`convertArrowPathToGPUVectors closed flags must be Vector<Bool>`)}function $r(e){let t=[[`colors`,e.colors],[`widths`,e.widths],[`closed`,e.closed],[`timestamps`,e.timestamps]];for(let[n,r]of t)if(r&&r.length!==e.paths.length)throw Error(`convertArrowPathToGPUVectors ${n} rows must match paths rows (${r.length} !== ${e.paths.length})`);e.colors&&oi(e.colors.type)&&di(e.paths,e.colors)}function ei(e,t){if(!b(e)||!P.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(e.children[0].type.children[0]?.type instanceof R))throw Error(`PathAttributeModel ${t} must be GPUVector<List<FixedSizeList<Float32>[2..4]>>`)}function ti(e,t){let n=ni(e);if(!b(e)||!P.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(n instanceof R)&&!(n instanceof L))throw Error(`convertArrowPathToGPUVectors ${t} must be Vector<List<FixedSizeList<Float32|Float64>[2..4]>>`)}function ni(e){let t=e.children[0]?.type;return P.isFixedSizeList(t)?t.children[0]?.type:void 0}function ri(e){let t=e.getChild(`colors`);if(t)return si(t.type)?t:void 0}function ii(e,t,n){ei(e.type,`paths`),t&&pi(t,e.length),n&&ui(n,e);let r=mi(e.type),i=[0];for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`PathAttributeModel source path chunks require Arrow list offsets`);for(let n=0;n<t.length;n++){let t=e[n]??0,r=e[n+1]??t,a=Math.max(0,r-t-1);i.push((i[i.length-1]??0)+a)}}let a=i[i.length-1]??0,o=new Float32Array(a*4),s=new Float32Array(a*4),c=new Float32Array(a*4),l=new Float32Array(a*4),u=new Float32Array(a*4),d=new Uint32Array(a),f=new Uint32Array(a),p=new Uint32Array(a);f.fill(0xffffffff),p.fill(0xffffffff);let m=bi(t),h=xi(n),g=0,_=0;for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`PathAttributeModel source path chunks require Arrow list offsets`);let n=k(t),a=e[0]??0;for(let v=0;v<t.length;v++){let t=(e[v]??a)-a,y=(e[v+1]??t)-a,b=Math.max(0,y-t),x=Math.max(0,b-1),S=yi(n,r,t,b);Si(u,i[_]??g,x,m,_),wi(f,p,i[_]??g,x,h,_);for(let e=0;e<x;e++){let i=t+e,a=i+1,u=e===0?S?y-2:i:i-1,f=e===x-1?S?t+1:a:a+1;Di(o,g,n,i,r),Di(s,g,n,a,r),Di(c,g,n,u,r),Di(l,g,n,f,r);let p=S?Wr:0;e===0&&(p|=Hr),e===x-1&&(p|=Ur),d[g]=p,g++}_++}}return{startIndices:i,segmentCount:a,segmentStartPositions:o,segmentEndPositions:s,segmentPreviousPositions:c,segmentNextPositions:l,segmentViewOrigins:u,segmentFlags:d,segmentStartColors:f,segmentEndColors:p}}function ai(e){return P.isFixedSizeList(e)&&e.listSize===4&&e.children[0]?.type instanceof V}function oi(e){return P.isList(e)&&ai(e.children[0]?.type)}function si(e){return ai(e)||oi(e)}function ci(e){switch(mi(e)){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`PathAttributeModel paths require 2, 3, or 4 coordinate components`)}}function li(e){return oi(e)?`vertex-list<unorm8x4>`:`unorm8x4`}function ui(e,t){if(!si(e.type))throw Error(`PathAttributeModel colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.length!==t.length)throw Error(`PathAttributeModel color rows must match path rows (${e.length} !== ${t.length})`);oi(e.type)&&di(t,e)}function di(e,t){if(e.data.length!==t.data.length)throw Error(`PathAttributeModel vertex color batch count must match path batch count`);for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!fi(r,i))throw Error(`PathAttributeModel vertex colors must align with path vertex offsets`)}}function fi(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function pi(e,t){if(!P.isFixedSizeList(e.type)||e.type.listSize!==4||!(e.type.children[0]?.type instanceof R))throw Error(`PathAttributeModel view origins must be Vector<FixedSizeList<Float32>[4]>`);if(e.length!==t)throw Error(`PathAttributeModel view origin rows must match path rows (${e.length} !== ${t})`)}function mi(e){let t=e.children[0]?.type;if(!t||!P.isFixedSizeList(t))throw Error(`PathAttributeModel paths require FixedSizeList coordinate elements`);return t.listSize}function hi(e){let t=ni(e.type);if(t instanceof R)return{paths:e};if(!(t instanceof L))throw Error(`convertArrowPathToGPUVectors paths must contain Float32 or Float64 coordinates`);let n=mi(e.type),r=gi(n),i=new Float64Array(e.length*4),a=[],o=0;for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`convertArrowPathToGPUVectors Float64 paths require Arrow list offsets`);let s=k(t),c=e[0]??0,l=new Int32Array(e.length),u=new Float32Array(s.length);for(let t=0;t<e.length;t++)l[t]=(e[t]??c)-c;for(let r=0;r<t.length;r++){let t=o+r,a=(e[r]??c)-c,l=(e[r+1]??c)-c,d=Math.max(0,l-a),f=0,p=0,m=0,h=0;if(d>0){let e=a*n;f=s[e]??0,p=s[e+1]??0,n>2&&(m=s[e+2]??0),n>3&&(h=s[e+3]??0)}let g=t*4;i[g]=f,i[g+1]=p,i[g+2]=m,i[g+3]=h;for(let e=a;e<l;e++){let t=e*n;u[t]=(s[t]??0)-f,u[t+1]=(s[t+1]??0)-p,n>2&&(u[t+2]=(s[t+2]??0)-m),n>3&&(u[t+3]=(s[t+3]??0)-h)}}a.push(_i(r,l,u)),o+=t.length}return{paths:new z(a),sourceOrigins:i}}function gi(e){let t=new F(e,new H(`values`,new R,!1));return new B(new H(`coordinates`,t,!1))}function _i(e,t,n){let r=e.children[0].type,i=new W(new R,0,n.length,0,{[I.DATA]:n}),a=new W(r,0,r.listSize===0?0:n.length/r.listSize,0,{},[i]);return new W(e,0,t.length-1,0,{[I.OFFSET]:t},[a])}function vi(e,t){let{segmentLayout:n}=e.segmentTable;for(let e=0;e<n.startIndices.length-1;e++){let r=n.startIndices[e]??0,i=n.startIndices[e+1]??r,a=e*4;for(let e=r;e<i;e++)n.segmentViewOrigins.set(t.subarray(a,a+4),e*4)}for(let[t,r]of e.generatedBufferBatches.entries()){let i=e.renderBatches[t];if(!i)continue;let a=new Float32Array(Math.max(r.recordCount*4,4));a.set(n.segmentViewOrigins.subarray(r.recordStart*4,r.recordEnd*4)),i.pathViewOriginData.write(a)}}function yi(e,t,n,r){if(r<3)return!1;let i=n*t,a=(n+r-1)*t;for(let n=0;n<t;n++)if(e[i+n]!==e[a+n])return!1;return!0}function bi(e){if(!e)return;let t=[],n=0;for(let r of e.data){let e=n+r.length;t.push({rowStart:n,rowEnd:e,values:C(r)}),n=e}return{chunks:t,currentChunkIndex:0}}function xi(e){if(!e)return;let t=[],n=0;for(let r of e.data){let e=n+r.length;if(oi(r.type)){let i=r.valueOffsets;if(!i)throw Error(`PathAttributeModel vertex colors require Arrow list offsets`);t.push({kind:`vertex`,rowStart:n,rowEnd:e,valueOffsets:i,values:k(r)})}else t.push({kind:`row`,rowStart:n,rowEnd:e,values:C(r)});n=e}return{chunks:t,currentChunkIndex:0}}function Si(e,t,n,r,i){if(!r||n===0)return;let a=Ci(r,i),o=(i-a.rowStart)*4,s=a.values,c=s[o]??0,l=s[o+1]??0,u=s[o+2]??0,d=s[o+3]??0;for(let r=0;r<n;r++){let n=(t+r)*4;e[n]=c,e[n+1]=l,e[n+2]=u,e[n+3]=d}}function Ci(e,t){let n=e.chunks[e.currentChunkIndex];for(;n&&t>=n.rowEnd;)e.currentChunkIndex++,n=e.chunks[e.currentChunkIndex];if(n&&t>=n.rowStart&&t<n.rowEnd)return n;throw Error(`PathAttributeModel view origin row ${t} is missing`)}function wi(e,t,n,r,i,a){if(!i||r===0)return;let o=Ti(i,a),s=a-o.rowStart;if(o.kind===`row`){let i=s*4,a=Ei(o.values,i);e.fill(a,n,n+r),t.fill(a,n,n+r);return}let c=o.valueOffsets[0]??0,l=(o.valueOffsets[s]??c)-c;if((o.valueOffsets[s+1]??l)-c-l<r+1)throw Error(`PathAttributeModel vertex colors must provide one color per path vertex`);for(let i=0;i<r;i++){let r=n+i;e[r]=Ei(o.values,(l+i)*4),t[r]=Ei(o.values,(l+i+1)*4)}}function Ti(e,t){let n=e.chunks[e.currentChunkIndex];for(;n&&t>=n.rowEnd;)e.currentChunkIndex++,n=e.chunks[e.currentChunkIndex];if(n&&t>=n.rowStart&&t<n.rowEnd)return n;throw Error(`PathAttributeModel color row ${t} is missing`)}function Ei(e,t){return((e[t]??255)|(e[t+1]??255)<<8|(e[t+2]??255)<<16|(e[t+3]??255)<<24)>>>0}function Di(e,t,n,r,i){let a=t*4,o=r*i;for(let t=0;t<i;t++)e[a+t]=n[o+t]??0}function Oi(e,t){let n=new Set([Nr,Pr,Fr,Ir,Lr,Rr,zr,Br]),r=[],i={};for(let t of e.schema.fields){if(n.has(t.name))continue;let a=e.getChild(t.name);a&&(r.push(t),i[t.name]=a)}let a=new U(new Pe(r,new Map(e.schema.metadata)),i);if(!t||t.length<=1||r.length===0)return a;let o=t.flatMap(e=>a.slice(e.recordStart,e.recordEnd).batches);return new U(a.schema,o)}function ki(e,t,{segmentTable:n,generatedBufferBatch:r}){let{segmentLayout:i}=n,a=r.byteLength,o=new ArrayBuffer(Math.max(a,Gr)),s=new Float32Array(o),c=new Uint32Array(o),l=ji(i.startIndices);for(let e=r.recordStart;e<r.recordEnd;e++){let t=e-r.recordStart,n=t*Gr/Float32Array.BYTES_PER_ELEMENT,a=t*Gr/Uint32Array.BYTES_PER_ELEMENT,o=e*4;s.set(i.segmentStartPositions.subarray(o,o+4),n),s.set(i.segmentEndPositions.subarray(o,o+4),n+4),s.set(i.segmentPreviousPositions.subarray(o,o+4),n+8),s.set(i.segmentNextPositions.subarray(o,o+4),n+12),c[a+16]=i.segmentFlags[e],c[a+17]=l[e],c[a+18]=i.segmentStartColors[e],c[a+19]=i.segmentEndColors[e]}return{buffer:e.createBuffer({id:`${t.id||`arrow-path-model`}-expanded-path-vertex-data-${r.rowStart}`,usage:M.VERTEX|M.COPY_DST|M.COPY_SRC,data:new Uint8Array(o,0,Math.max(a,Gr))}),byteLength:a}}function Ai(e,t,n,r){let i=Float32Array.BYTES_PER_ELEMENT*4,a=r.recordCount*i,o=new Float32Array(Math.max(r.recordCount*4,4)),s=r.recordStart*4,c=r.recordEnd*4;return o.set(n.segmentLayout.segmentViewOrigins.subarray(s,c)),{buffer:e.createBuffer({id:`${t.id||`arrow-path-model`}-path-view-origin-data-${r.rowStart}`,usage:M.VERTEX|M.COPY_DST|M.COPY_SRC,data:o}),byteLength:a}}function ji(e,t=0){let n=e[e.length-1]??0,r=new Uint32Array(n);for(let n=0;n<e.length-1;n++)r.fill(t+n,e[n],e[n+1]);return r}function X(e,t){if(e.getChild(t))throw Error(`PathAttributeModel rowTable column "${t}" is reserved`)}function Mi(e,t){return new H(e,new F(t,new H(`value`,new R,!1)),!1)}function Ni(e,t){return Ie(Ne({type:e,length:t.length,data:t}))}function Pi(e){let t=0;for(let n of Object.values(e))ie(n.type)&&(t+=T(n).byteLength);return t}function Fi(e){let t=new Set(e.flatMap(e=>[e.expandedPathVertexData,e.pathViewOriginData]));for(let e of t)e.destroy()}function Ii(){return typeof performance>`u`?Date.now():performance.now()}var Li=`
@group(0) @binding(0) var<storage, read> sourcePathValues : array<vec2<u32>>;
@group(0) @binding(1) var<storage, read> sourcePathValueOffsets : array<u32>;
@group(0) @binding(2) var<storage, read> pathDeltaConfig : array<u32>;
@group(0) @binding(3) var<storage, read_write> pathDeltaValues : array<f32>;

fn readSourcePathValueBits(scalarIndex : u32) -> vec2<u32> {
  // Float64Array uploads preserve host word order. Browser and Node WebGPU
  // runtimes are little-endian, while fp64u32 helpers consume canonical hi/lo.
  return sourcePathValues[scalarIndex].yx;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId : vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  let rowCount = pathDeltaConfig[0];
  if (rowIndex >= rowCount) {
    return;
  }

  let componentCount = pathDeltaConfig[1];
  let pathStart = sourcePathValueOffsets[rowIndex];
  let pathEnd = sourcePathValueOffsets[rowIndex + 1u];
  if (pathEnd <= pathStart) {
    return;
  }

  var pointIndex = pathStart;
  loop {
    if (pointIndex >= pathEnd) {
      break;
    }
    var componentIndex = 0u;
    loop {
      if (componentIndex >= componentCount) {
        break;
      }
      let scalarIndex = pointIndex * componentCount + componentIndex;
      let originScalarIndex = pathStart * componentCount + componentIndex;
      pathDeltaValues[scalarIndex] = sub_fp64u32_to_f32(
        readSourcePathValueBits(scalarIndex),
        readSourcePathValueBits(originScalarIndex)
      );
      componentIndex += 1u;
    }
    pointIndex += 1u;
  }
}
`,Ri={bindings:[{name:`sourcePathValues`,type:`read-only-storage`,group:0,location:0},{name:`sourcePathValueOffsets`,type:`read-only-storage`,group:0,location:1},{name:`pathDeltaConfig`,type:`read-only-storage`,group:0,location:2},{name:`pathDeltaValues`,type:`storage`,group:0,location:3}],attributes:[]};async function zi(e,t,n={}){if(e.type!==`webgpu`)throw Error(`convertArrowPathFloat64ToGPUVector requires a WebGPU device`);let r=Vi(t.type),i=Ui(r),a=Hi(r),o=[],s=new Float64Array(t.length*4),c=[],l=0;for(let[u,d]of t.data.entries()){let t=k(d),f=Wi(d);Gi(s,l,t,f,r);let p=new A(e,{id:`${n.id||`arrow-path-storage-model`}-source-path-values-${u}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,...t.length>0?{data:t}:{byteLength:Float64Array.BYTES_PER_ELEMENT}}),m=e.createBuffer({id:`${n.id||`arrow-path-storage-model`}-source-path-value-offsets-${u}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:new Uint32Array(f)}),h=e.createBuffer({id:`${n.id||`arrow-path-storage-model`}-path-delta-config-${u}`,usage:M.STORAGE|M.COPY_DST|M.COPY_SRC,data:new Uint32Array([d.length,r])}),g=new A(e,{id:`${n.id||`arrow-path-storage-model`}-path-delta-values-${u}`,usage:M.VERTEX|M.STORAGE|M.COPY_DST|M.COPY_SRC,byteLength:Math.max(Float32Array.BYTES_PER_ELEMENT,t.length*Float32Array.BYTES_PER_ELEMENT)});Bi(e,n,{chunkIndex:u,rowCount:d.length,sourcePathValues:p,sourcePathValueOffsets:m,pathDeltaConfig:h,pathDeltaValues:g}),o.push(new Te({buffer:g,dataType:i,format:a,length:d.length,valueLength:t.length/r,stride:r,byteStride:r*Float32Array.BYTES_PER_ELEMENT,rowByteLength:r*Float32Array.BYTES_PER_ELEMENT,valueOffsets:f,readbackMetadata:{kind:`variable-length-attribute`,valueOffsets:f,nullCount:0,valueByteLength:t.length*Float32Array.BYTES_PER_ELEMENT}})),c.push(p,m,h),l+=d.length}await Ki(e);for(let e of c)e.destroy();return{paths:new j({type:`data`,name:`paths`,dataType:i,format:a,data:o,stride:r,byteStride:r*Float32Array.BYTES_PER_ELEMENT,rowByteLength:r*Float32Array.BYTES_PER_ELEMENT,ownsData:!0}),sourceOrigins:s}}function Bi(e,t,n){let r={sourcePathValues:n.sourcePathValues,sourcePathValueOffsets:n.sourcePathValueOffsets,pathDeltaConfig:n.pathDeltaConfig,pathDeltaValues:n.pathDeltaValues},a=ne(e,{id:`${t.id||`arrow-path-storage-model`}-path-delta-compute-${n.chunkIndex}`,source:Li,modules:[i],shaderLayout:Ri});if(n.rowCount>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.rowCount/64),bindings:r}),t.end(),e.submit()}a.destroy()}function Vi(e){let t=e.children[0]?.type;if(!t||!P.isFixedSizeList(t))throw Error(`Float64 path conversion requires FixedSizeList coordinate elements`);return t.listSize}function Hi(e){switch(e){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`convertArrowPathFloat64ToGPUVector paths require 2, 3, or 4 components`)}}function Ui(e){let t=new F(e,new H(`values`,new R,!1));return new B(new H(`coordinates`,t,!1))}function Wi(e){let t=e.valueOffsets;if(!t)throw Error(`Float64 path conversion requires Arrow list offsets`);let n=t[0]??0;return Int32Array.from(t,e=>e-n)}function Gi(e,t,n,r,i){for(let a=0;a<r.length-1;a++){let o=r[a]??0,s=r[a+1]??o,c=Math.max(0,s-o),l=(t+a)*4;if(c===0)continue;let u=o*i;e[l]=n[u]??0,e[l+1]=n[u+1]??0,i>2&&(e[l+2]=n[u+2]??0),i>3&&(e[l+3]=n[u+3]??0)}}async function Ki(e){await(e.handle?.queue)?.onSubmittedWorkDone?.()}async function qi(e,t,n={}){if(e.type!==`webgpu`)throw Error(`convertArrowPathStorageToGPUVectors requires a WebGPU device`);Qi(t),$i(t);let r=n.id||`arrow-path-storage-model`,i=await ia(e,t.paths,{id:r}),a=i.paths;if(t.closed){let i=await ar(e,{paths:a,closed:t.closed,epsilon:n.closeEpsilon??0,id:`${r}-closed`});a.destroy(),a=i}let o=t.colors?D(e,t.colors,{name:`colors`,id:`${r}-colors`,format:Zi(t.colors.type),preserveDataChunks:!0}):void 0,s=t.widths?D(e,t.widths,{name:`widths`,id:`${r}-widths`,preserveDataChunks:!0}):void 0,c=t.timestamps?await x(e,t.timestamps,{name:`timestamps`,id:`${r}-timestamps`}):void 0,l=c?.temporal,u=i.sourceOrigins,d=new Float32Array(t.paths.length*4),f=u?Ar(d,i.paths.data.map(e=>e.length)):void 0,p=u?D(e,f,{name:`pathViewOrigins`,id:`${r}-view-origins`,format:`float32x4`,preserveDataChunks:!0}):void 0;u&&p&&(Mr(d,u,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),jr(p,d));let m=!1,h=({modelViewMatrix:e})=>{u&&p&&(Mr(d,u,e),jr(p,d))};return{id:r,paths:a,...o?{colors:o}:{},...s?{widths:s}:{},...l?{timestamps:l}:{},...p?{viewOrigins:p}:{},rowIndexBase:n.rowIndexBase,...u?{sourceOrigins:u}:{},updateViewOrigins:h,destroy:()=>{m||(m=!0,a.destroy(),o?.destroy(),s?.destroy(),c?.destroy(),p?.destroy())}}}function Ji(e){return P.isFixedSizeList(e)&&e.listSize===4&&e.children[0]?.type instanceof V}function Yi(e){return P.isList(e)&&Ji(e.children[0]?.type)}function Xi(e){return Ji(e)||Yi(e)}function Zi(e){return Yi(e)?`vertex-list<unorm8x4>`:`unorm8x4`}function Qi(e){if(ea(e.paths.type,`paths`),e.colors&&!Xi(e.colors.type))throw Error(`convertArrowPathStorageToGPUVectors colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.widths&&!(e.widths.type instanceof R))throw Error(`convertArrowPathStorageToGPUVectors widths must be Vector<Float32>`);if(e.closed&&!(e.closed.type instanceof je))throw Error(`convertArrowPathStorageToGPUVectors closed flags must be Vector<Bool>`);if(e.timestamps&&!(P.isList(e.timestamps.type)&&e.timestamps.type.children[0]?.type&&(P.isDate(e.timestamps.type.children[0].type)||P.isTime(e.timestamps.type.children[0].type)||P.isTimestamp(e.timestamps.type.children[0].type)||P.isDuration(e.timestamps.type.children[0].type))))throw Error(`convertArrowPathStorageToGPUVectors timestamps must be Vector<List<Date|Time|Timestamp|Duration>>`)}function $i(e){let t=[[`colors`,e.colors],[`widths`,e.widths],[`closed`,e.closed],[`timestamps`,e.timestamps]];for(let[n,r]of t)if(r&&r.length!==e.paths.length)throw Error(`convertArrowPathStorageToGPUVectors ${n} rows must match paths rows (${r.length} !== ${e.paths.length})`);e.colors&&Yi(e.colors.type)&&ta(e.paths,e.colors)}function ea(e,t){let n=ra(e);if(!b(e)||!P.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(n instanceof R)&&!(n instanceof L))throw Error(`convertArrowPathStorageToGPUVectors ${t} must be Vector<List<FixedSizeList<Float32|Float64>[2..4]>>`)}function ta(e,t){if(e.data.length!==t.data.length)throw Error(`convertArrowPathStorageToGPUVectors vertex color batch count must match paths`);for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!na(r,i))throw Error(`convertArrowPathStorageToGPUVectors vertex colors must align with paths`)}}function na(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function ra(e){let t=e.children[0]?.type;return P.isFixedSizeList(t)?t.children[0]?.type:void 0}async function ia(e,t,n){let r=ra(t.type);if(r instanceof R)return{paths:D(e,t,{name:`paths`,id:`${n.id||`arrow-path-storage-model`}-paths`,format:aa(t.type),preserveDataChunks:!0})};if(!(r instanceof L))throw Error(`convertArrowPathStorageToGPUVectors paths must contain Float32 or Float64`);return zi(e,t,n)}function aa(e){switch(oa(e)){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`convertArrowPathStorageToGPUVectors paths require 2, 3, or 4 components`)}}function oa(e){let t=e.children[0]?.type;if(!t||!P.isFixedSizeList(t))throw Error(`convertArrowPathStorageToGPUVectors paths require FixedSizeList coordinates`);return t.listSize}function sa(e,t,n={}){return Zr(e,t,n)}function ca(e,t,n={}){return qi(e,t,n)}function la(e,t,n={}){if(!t.timestamps)throw Error(`convertArrowTripsToStorage requires a timestamps column`);return qi(e,t,n)}var ua=class{static async convertToGPUVectors(e,t,n={}){let{model:r=`attribute`,...i}=n;switch(r){case`storage`:return ca(e,t,i);case`trips`:return la(e,t,i);case`attribute`:return sa(e,t,i)}}static makeModelProps(e,t){return Xr(e,t)}static createModel(e,t){switch(t.model){case`storage`:{let{model:n,...r}=t;return new K(e,r)}case`trips`:{let{model:n,...r}=t;return new Zn(e,r)}case`attribute`:case void 0:{let{model:n,...r}=t;return new wt(e,Xr(e,r))}}throw Error(`ArrowPathRenderer received unsupported model`)}},da=[199,219,245,255],fa=.0035,pa=`constantPathColor`,ma=`constantPathWidth`,ha=`constantPathTemporal`,ga=`#version 300 es
precision highp float;

in vec4 vColor;
in float vVisible;
in vec3 vTimeWindow;
out vec4 fragColor;

void main() {
  if (vVisible < 0.5 || vTimeWindow.x < vTimeWindow.y || vTimeWindow.x > vTimeWindow.z) discard;
  fragColor = vColor;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`,_a={attributes:[{name:`segmentStartPositions`,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:`segmentEndPositions`,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`},{name:`segmentStartColors`,location:3,type:`u32`,stepMode:`instance`},{name:`segmentEndColors`,location:4,type:`u32`,stepMode:`instance`},{name:`widths`,location:5,type:`f32`,stepMode:`instance`},{name:`pathViewOrigins`,location:6,type:`vec4<f32>`,stepMode:`instance`},{name:`currentTime`,location:7,type:`f32`,stepMode:`instance`},{name:`trailLength`,location:8,type:`f32`,stepMode:`instance`},{name:`temporalEnabled`,location:9,type:`f32`,stepMode:`instance`}],bindings:[]},va=`#version 300 es
precision highp float;
precision highp int;

in vec4 segmentStartPositions;
in vec4 segmentEndPositions;
in uint rowIndices;
in uint segmentStartColors;
in uint segmentEndColors;
in float widths;
in vec4 pathViewOrigins;
in float currentTime;
in float trailLength;
in float temporalEnabled;

out vec4 vColor;
out float vVisible;
out vec3 vTimeWindow;

vec3 encodeDeckPickingColor(int objectIndex) {
  int colorIndex = objectIndex + 1;
  return vec3(
    float(colorIndex % 256),
    float((colorIndex / 256) % 256),
    float((colorIndex / 65536) % 256)
  );
}

vec4 unpackPathColor(uint colorWord) {
  return vec4(
    float(colorWord & 255u),
    float((colorWord >> 8u) & 255u),
    float((colorWord >> 16u) & 255u),
    float((colorWord >> 24u) & 255u)
  ) / 255.0;
}

vec2 getTriangleCorner(int vertexIndex) {
  if (vertexIndex == 0) return vec2(0.0, -1.0);
  if (vertexIndex == 1) return vec2(1.0, -1.0);
  if (vertexIndex == 2) return vec2(1.0, 1.0);
  if (vertexIndex == 3) return vec2(0.0, -1.0);
  if (vertexIndex == 4) return vec2(1.0, 1.0);
  return vec2(0.0, 1.0);
}

void main() {
  vec2 corner = getTriangleCorner(gl_VertexID % 6);
  vec4 startPosition = pathViewOrigins + segmentStartPositions;
  vec4 endPosition = pathViewOrigins + segmentEndPositions;
  vec2 direction = normalize(endPosition.xy - startPosition.xy);
  if (any(isnan(direction))) direction = vec2(1.0, 0.0);
  vec2 normal = vec2(-direction.y, direction.x);
  vec4 pathPosition = mix(startPosition, endPosition, corner.x);
  pathPosition.xy += normal * corner.y * widths;
  gl_Position = project_position_to_clipspace(pathPosition.xyz, vec3(0.0), vec3(0.0));
  float startMeasure = segmentStartPositions.w + pathViewOrigins.w;
  float endMeasure = segmentEndPositions.w + pathViewOrigins.w;
  vVisible = temporalEnabled < 0.5 ||
    (endMeasure >= currentTime - trailLength && startMeasure <= currentTime) ? 1.0 : 0.0;
  vTimeWindow = vec3(
    mix(startMeasure, endMeasure, corner.x),
    temporalEnabled < 0.5 ? -1e30 : currentTime - trailLength,
    temporalEnabled < 0.5 ? 1e30 : currentTime
  );
  geometry.position = gl_Position;
  geometry.pickingColor = encodeDeckPickingColor(int(rowIndices));
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vColor = mix(
    unpackPathColor(segmentStartColors),
    unpackPathColor(segmentEndColors),
    corner.x
  );
  DECKGL_FILTER_COLOR(vColor, geometry);
}
`,ya=`
${ye}

struct PathVertexInputs {
  @location(0) segmentStartPositions: vec4<f32>,
  @location(1) segmentEndPositions: vec4<f32>,
  @location(2) rowIndices: u32,
  @location(3) segmentStartColors: u32,
  @location(4) segmentEndColors: u32,
  @location(5) widths: f32,
  @location(6) pathViewOrigins: vec4<f32>,
  @location(7) currentTime: f32,
  @location(8) trailLength: f32,
  @location(9) temporalEnabled: f32,
};

struct PathVertexOutputs {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
  @location(1) @interpolate(flat) pickingColor: vec3<f32>,
  @location(2) @interpolate(flat) visible: f32,
  @location(3) timeWindow: vec3<f32>,
};

fn unpackPathColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 255u),
    f32((colorWord >> 8u) & 255u),
    f32((colorWord >> 16u) & 255u),
    f32((colorWord >> 24u) & 255u)
  ) / 255.0;
}

fn getTriangleCorner(vertexIndex: u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, -1.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, -1.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, -1.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

@vertex
fn vertexMain(inputs: PathVertexInputs, @builtin(vertex_index) vertexIndex: u32) -> PathVertexOutputs {
  var outputs: PathVertexOutputs;
  let corner = getTriangleCorner(vertexIndex % 6u);
  let startPosition = inputs.pathViewOrigins + inputs.segmentStartPositions;
  let endPosition = inputs.pathViewOrigins + inputs.segmentEndPositions;
  let delta = endPosition.xy - startPosition.xy;
  var direction = vec2<f32>(1.0, 0.0);
  if (length(delta) > 0.000001) {
    direction = normalize(delta);
  }
  let normal = vec2<f32>(-direction.y, direction.x);
  var pathPosition = mix(startPosition, endPosition, corner.x);
  pathPosition.x += normal.x * corner.y * inputs.widths;
  pathPosition.y += normal.y * corner.y * inputs.widths;
  outputs.position = deck_projectPosition(pathPosition.xyz);
  outputs.color = mix(
    unpackPathColor(inputs.segmentStartColors),
    unpackPathColor(inputs.segmentEndColors),
    corner.x
  );
  outputs.pickingColor = deck_encodePickingColor(inputs.rowIndices);
  let startMeasure = inputs.segmentStartPositions.w + inputs.pathViewOrigins.w;
  let endMeasure = inputs.segmentEndPositions.w + inputs.pathViewOrigins.w;
  outputs.visible = select(
    0.0,
    1.0,
    inputs.temporalEnabled < 0.5 ||
      (endMeasure >= inputs.currentTime - inputs.trailLength && startMeasure <= inputs.currentTime)
  );
  outputs.timeWindow = vec3<f32>(
    mix(startMeasure, endMeasure, corner.x),
    select(inputs.currentTime - inputs.trailLength, -1e30, inputs.temporalEnabled < 0.5),
    select(inputs.currentTime, 1e30, inputs.temporalEnabled < 0.5)
  );
  return outputs;
}

@fragment
fn fragmentMain(inputs: PathVertexOutputs) -> @location(0) vec4<f32> {
  if (inputs.visible < 0.5 || inputs.timeWindow.x < inputs.timeWindow.y || inputs.timeWindow.x > inputs.timeWindow.z) { discard; }
  return deck_filterColor(inputs.color, inputs.pickingColor);
}
`,ba={attributes:[{name:`segmentStartPointIndices`,location:0,type:`u32`,stepMode:`instance`},{name:`segmentFlags`,location:1,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`},{name:`currentTime`,location:3,type:`f32`,stepMode:`instance`},{name:`trailLength`,location:4,type:`f32`,stepMode:`instance`},{name:`temporalEnabled`,location:5,type:`f32`,stepMode:`instance`},{name:`fadeTrail`,location:6,type:`f32`,stepMode:`instance`}],bindings:[]},xa=`
${ye}

@group(0) @binding(auto) var<storage, read> pathValues: array<f32>;
@group(0) @binding(auto) var<storage, read> pathRanges: array<vec4<u32>>;
@group(0) @binding(auto) var<storage, read> pathViewOrigins: array<vec4<f32>>;
@group(0) @binding(auto) var<storage, read> pathRowColors: array<u32>;
@group(0) @binding(auto) var<storage, read> pathVertexColors: array<u32>;
@group(0) @binding(auto) var<storage, read> pathRowWidths: array<f32>;
@group(0) @binding(auto) var<storage, read> pathTimestamps: array<f32>;

struct PathStorageStyleConfig {
  constantColor: vec4<f32>,
  constantWidth: f32,
  useRowColors: u32,
  useRowWidths: u32,
  batchRowIndexBase: u32,
  pathComponentCount: u32,
  useViewOrigins: u32,
  useVertexColors: u32,
  _padding1: u32,
};

@group(0) @binding(auto) var<uniform> pathStorageStyleConfig: PathStorageStyleConfig;

struct PathStorageVertexInputs {
  @location(0) segmentStartPointIndex: u32,
  @location(1) segmentFlags: u32,
  @location(2) rowIndex: u32,
  @location(3) currentTime: f32,
  @location(4) trailLength: f32,
  @location(5) temporalEnabled: f32,
  @location(6) fadeTrail: f32,
};

struct PathStorageVertexOutputs {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
  @location(1) @interpolate(flat) pickingColor: vec3<f32>,
  @location(2) @interpolate(flat) visible: f32,
  @location(3) timeWindow: vec3<f32>,
  @location(4) @interpolate(flat) fadeTrail: f32,
};

fn unpackStoragePathColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 255u),
    f32((colorWord >> 8u) & 255u),
    f32((colorWord >> 16u) & 255u),
    f32((colorWord >> 24u) & 255u)
  ) / 255.0;
}

fn readStoragePathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  if (componentIndex >= pathStorageStyleConfig.pathComponentCount) { return 0.0; }
  return pathValues[pointIndex * pathStorageStyleConfig.pathComponentCount + componentIndex];
}

fn readStoragePathPoint(pointIndex: u32) -> vec4<f32> {
  return vec4<f32>(
    readStoragePathComponent(pointIndex, 0u),
    readStoragePathComponent(pointIndex, 1u),
    readStoragePathComponent(pointIndex, 2u),
    readStoragePathComponent(pointIndex, 3u)
  );
}

fn readStoragePathViewOrigin(rowIndex: u32) -> vec4<f32> {
  if (pathStorageStyleConfig.useViewOrigins == 0u) { return vec4<f32>(0.0); }
  return pathViewOrigins[rowIndex];
}

fn getStoragePathCorner(vertexIndex: u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, -1.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, -1.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, -1.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

@vertex
fn vertexMain(
  inputs: PathStorageVertexInputs,
  @builtin(vertex_index) vertexIndex: u32
) -> PathStorageVertexOutputs {
  let localRowIndex = inputs.rowIndex - pathStorageStyleConfig.batchRowIndexBase;
  let pathRange = pathRanges[localRowIndex];
  let segmentEndPointIndex = min(inputs.segmentStartPointIndex + 1u, pathRange.y - 1u);
  let viewOrigin = readStoragePathViewOrigin(localRowIndex);
  let startPosition = readStoragePathPoint(inputs.segmentStartPointIndex) + viewOrigin;
  let endPosition = readStoragePathPoint(segmentEndPointIndex) + viewOrigin;
  let delta = endPosition.xy - startPosition.xy;
  var direction = vec2<f32>(1.0, 0.0);
  if (length(delta) > 0.000001) { direction = normalize(delta); }
  let normal = vec2<f32>(-direction.y, direction.x);
  let corner = getStoragePathCorner(vertexIndex % 6u);
  let pathWidth = select(
    pathStorageStyleConfig.constantWidth,
    pathRowWidths[localRowIndex],
    pathStorageStyleConfig.useRowWidths != 0u
  );
  var pathPosition = mix(startPosition, endPosition, corner.x);
  pathPosition.x += normal.x * corner.y * pathWidth;
  pathPosition.y += normal.y * corner.y * pathWidth;

  var outputs: PathStorageVertexOutputs;
  outputs.position = deck_projectPosition(pathPosition.xyz);
  outputs.color = pathStorageStyleConfig.constantColor;
  if (pathStorageStyleConfig.useVertexColors != 0u) {
    outputs.color = mix(
      unpackStoragePathColor(pathVertexColors[inputs.segmentStartPointIndex]),
      unpackStoragePathColor(pathVertexColors[segmentEndPointIndex]),
      corner.x
    );
  } else if (pathStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackStoragePathColor(pathRowColors[localRowIndex]);
  }
  outputs.pickingColor = deck_encodePickingColor(inputs.rowIndex);
  let usesTimestampColumn = inputs.temporalEnabled > 1.5;
  let startMeasure = select(
    startPosition.w,
    pathTimestamps[inputs.segmentStartPointIndex],
    usesTimestampColumn
  );
  let endMeasure = select(
    endPosition.w,
    pathTimestamps[segmentEndPointIndex],
    usesTimestampColumn
  );
  outputs.visible = select(
    0.0,
    1.0,
    inputs.temporalEnabled < 0.5 ||
      (endMeasure >= inputs.currentTime - inputs.trailLength && startMeasure <= inputs.currentTime)
  );
  outputs.timeWindow = vec3<f32>(
    mix(startMeasure, endMeasure, corner.x),
    select(inputs.currentTime - inputs.trailLength, -1e30, inputs.temporalEnabled < 0.5),
    select(inputs.currentTime, 1e30, inputs.temporalEnabled < 0.5)
  );
  outputs.fadeTrail = select(0.0, 1.0, usesTimestampColumn && inputs.fadeTrail > 0.5);
  return outputs;
}

@fragment
fn fragmentMain(inputs: PathStorageVertexOutputs) -> @location(0) vec4<f32> {
  if (inputs.visible < 0.5 || inputs.timeWindow.x < inputs.timeWindow.y || inputs.timeWindow.x > inputs.timeWindow.z) { discard; }
  var color = inputs.color;
  color.a *= select(
    1.0,
    clamp((inputs.timeWindow.x - inputs.timeWindow.y) / max(inputs.timeWindow.z - inputs.timeWindow.y, 0.000001), 0.0, 1.0),
    inputs.fadeTrail > 0.5
  );
  return deck_filterColor(color, inputs.pickingColor);
}
`,Sa=class extends u{static{this.layerName=`ArrowPathRendererLayer`}static{this.defaultProps={data:{type:`object`,value:null,optional:!0},parameters:ae}}getAttributeManager(){return null}setShaderModuleProps(e){super.setShaderModuleProps(this.context.device.type===`webgpu`?{layer:e.layer,picking:e.picking}:{layer:e.layer,project:e.project,picking:e.picking})}initializeState(){this.setState({batches:[],loadVersion:0,sourceInitialized:!1,gpuVectorSourceCache:new Map})}updateState({props:e,oldProps:t,changeFlags:n}){let r=this.state,i=!r.sourceInitialized||n.dataChanged||e.paths!==t.paths||e.model!==t.model||e.colors!==t.colors||e.widths!==t.widths,a=e.timestamps!==t.timestamps;if(i||a)r.sourceInitialized=!0,this.loadSource(e);else if(e.currentTime!==t.currentTime||e.trailLength!==t.trailLength||e.temporalEnabled!==t.temporalEnabled||e.fadeTrail!==t.fadeTrail){for(let t of r.batches)Aa(t,e);this.setNeedsRedraw()}}getModels(){return this.state?.batches.map(e=>e.model)??[]}draw(e){let{renderPass:t,context:n}=e;for(let{model:r}of this.state.batches)r.device.type===`webgpu`&&be(r,n.viewport),r.draw(t,this.getModelDrawOptions(r,e))}getPickingInfo({info:e}){let t=e,n=t.index,r=this.state.batches.find(e=>n>=e.rowIndexOffset&&n<e.rowIndexOffset+e.rowCount);return r&&(t.arrow={rowIndex:n,batchIndex:r.batchIndex,batchRowIndex:n-r.rowIndexOffset}),t}finalizeState(e){let t=this.state;t.cancelLoad?.(),t.loadVersion++,Fa(t.batches),this.setState({batches:[],loadVersion:t.loadVersion,sourceInitialized:!0,gpuVectorSourceCache:new Map}),super.finalizeState(e)}async loadSource(e){let t=this.state;t.cancelLoad?.();let n=t.loadVersion+1;t.loadVersion=n;let r=t.batches;this.setState({batches:[],loadVersion:n,sourceInitialized:!0}),Fa(r),this.setNeedsRedraw();try{e.data?await this.loadRecordBatchSource(e,e.data,n):e.paths&&typeof e.paths!=`string`&&await this.appendSourceBatch(e,void 0,0,0,n)}catch(t){this.isActiveLoad(n)&&(e.onDataError?e.onDataError(t):this.raiseError(Ia(t),`loading Arrow data in ${this}`))}}async loadRecordBatchSource(e,t,n){if(!this.isActiveLoad(n))return;let r=S(t),i,a=()=>i??=(async()=>{await r.return?.()})(),o,s=new Promise(e=>{o=()=>e({done:!0,value:void 0})}),c=()=>{o(),a().catch(()=>{})},l=this.state;l.cancelLoad=c;let u=0,d=0;try{for(;this.isActiveLoad(n);){let t=await Promise.race([r.next(),s]);if(t.done||!this.isActiveLoad(n))return;await this.appendSourceBatch(e,t.value,u,d,n),d+=t.value.numRows,u++}}finally{l.cancelLoad===c&&(l.cancelLoad=void 0),await a()}}async appendSourceBatch(e,t,r,i,s){let c=Ma(this.context.device,e.model),l=ve(e.colors,he),u=ve(e.widths,de),d=pe(e.colors,da,he),f=pe(e.widths,fa,de),p=this.resolveNamedBatchStyleSource(l,t,`color`,d),m=this.resolveNamedBatchStyleSource(u,t,`width`,f);O(p)&&oe(`ArrowPathLayer color`,p),O(m)&&me(`ArrowPathLayer width`,m,[`float32`]);let h=c===`storage`&&O(p)?void 0:await this.resolvePathStyleSource(p,i,t?.numRows,!0),g=c===`storage`&&O(m)?void 0:await this.resolvePathStyleSource(m,i,t?.numRows,!1),_=Je(c===`storage`?K:wt,{data:t,selectors:{paths:e.paths,colors:h??null,widths:g??null,...c===`storage`&&e.timestamps!==void 0?{timestamps:e.timestamps}:{}}});_.colors&&!P.isList(_.colors.type)&&(_={..._,colors:await se(this.context.device,_.colors,`${e.id}-batch-${r}-arrow-colors`)}),_=Ca(_,d,f);let v=await ua.convertToGPUVectors(this.context.device,_,{model:c,id:`${e.id}-batch-${r}`,rowIndexBase:i});if(!this.isActiveLoad(s)){v.destroy();return}let y=null,b=v.colors;if(c===`storage`&&O(p)){try{let t=Oa(p,r,_.paths.length),n=await ge(this.context.device,t,`${e.id}-batch-${r}-colors`);b=n.vector,y=n.converted?n.vector:null}catch(e){throw v.destroy(),e}if(!this.isActiveLoad(s)){y?.destroy(),v.destroy();return}}let x=c===`storage`&&O(m)?Oa(m,r,_.paths.length):v.widths,S=b??new a({format:`unorm8x4`,value:new Uint8Array(d)}),C=x??new a({format:`float32`,value:new Float32Array([f])}),w=ka(this.context.device,{id:`${e.id}-batch-${r}`,hasColors:c===`storage`||!!_.colors,hasWidths:c===`storage`||!!_.widths,color:d,width:f,currentTime:e.currentTime??0,trailLength:e.trailLength??0,temporalEnabled:e.temporalEnabled??!1,timestampColumnEnabled:!!_.timestamps,fadeTrail:e.fadeTrail??!1}),T;try{T=c===`storage`?ua.createModel(this.context.device,{...v,model:`storage`,id:`${e.id}-batch-${r}`,...this.getShaders({modules:[xe,o],source:xa}),shaderLayout:ba,bufferLayout:w.bufferLayout,attributes:w.attributes,bindings:{pathTimestamps:w.defaultTimestampBuffer},...S instanceof j?{colors:S}:{color:d},...C instanceof j?{widths:C}:{width:f},topology:`triangle-list`,vertexCount:6}):ua.createModel(this.context.device,{...v,model:`attribute`,id:`${e.id}-batch-${r}`,...this.getShaders(this.context.device.type===`webgpu`?{modules:[xe,o],source:ya}:{modules:[n,o],vs:va,fs:ga}),shaderLayout:_a,...S instanceof j?{colors:S}:{},...C instanceof j?{widths:C}:{},bufferLayout:w.bufferLayout,attributes:w.attributes,constantAttributes:w.constantAttributes,topology:`triangle-list`,vertexCount:6})}catch(e){throw Pa(w.buffers),y?.destroy(),v.destroy(),e}if(!this.isActiveLoad(s)){T.destroy(),Pa(w.buffers),y?.destroy(),v.destroy();return}let E=_.paths.length,D={model:T,prepared:v,constantBuffers:w.buffers,batchIndex:r,rowIndexOffset:i,rowCount:E,temporalBuffer:w.temporalBuffer,timestampColumnEnabled:!!_.timestamps,convertedColorVector:y},te=[...this.state.batches,D];this.setState({batches:te,loadVersion:s,sourceInitialized:!0}),this.setNeedsRedraw(),ee(T,()=>{this.isActiveLoad(s)&&this.setNeedsRedraw()},t=>{this.isActiveLoad(s)&&(e.onDataError?e.onDataError(t):this.raiseError(t,`linking Arrow shaders in ${this}`))}),e.onDataBatch?.({loadedBatchCount:te.length,isFirstBatch:r===0,batchIndex:r,rowIndexOffset:i,rowCount:E})}isActiveLoad(e){return this.state.loadVersion===e}async resolvePathStyleSource(e,t,n,r){if(!O(e))return e;let i=this.state.gpuVectorSourceCache,a=i.get(e);a||(a=ue(this.context.device,e,`${this.id}-${r?`colors`:`values`}`,r),i.set(e,a));let o=await a;return n===void 0?o:o.slice(t,t+n)}resolveNamedBatchStyleSource(e,t,n,r){if(typeof e!=`string`||ce(t,e))return e;s.warn(`${this.id}: ArrowPathLayer ${n} column "${e}" is missing; using ${n} default ${JSON.stringify(r)}`)()}};function Ca(e,t,n){let r=e.colors,i=e.widths;return{...e,...r&&Ea(r)?{colors:wa(e.paths,r,t)}:{},...i&&Ea(i)?{widths:Fe(Array.from({length:i.length},(e,t)=>i.get(t)??n),i.type)}:{}}}function wa(e,t,n){let r=Array.from({length:t.length},(r,i)=>{let a=t.get(i);if(P.isList(t.type)){let t=e.get(i),r=t?Array.from(t).length:0;return a?Array.from(a,e=>Ta(e,n)):Array.from({length:r},()=>n)}return Ta(a,n)});return Fe(r,t.type)}function Ta(e,t){if(!e||typeof e!=`object`||!(Symbol.iterator in e))return t;let n=Array.from(e);return[n[0]??t[0],n[1]??t[1],n[2]??t[2],n[3]??t[3]]}function Ea(e){return e.data.some(e=>Da(e))}function Da(e){return e.nullCount>0||e.children.some(Da)}function Oa(e,t,n){let r=e.data.length===1&&t===0&&e.length===n,i=r?e.data[0]:e.data[t];if(!i||i.length!==n)throw Error(`ArrowPathLayer GPUVector "${e.name}" batch ${t} rows must match paths rows`);return r?e:new j({type:`data`,name:`${e.name}-batch-${t}`,format:e.format,data:[i],ownsData:!1})}function ka(e,{id:t,hasColors:n,hasWidths:r,color:i,width:a,currentTime:o,trailLength:s,temporalEnabled:c,timestampColumnEnabled:l,fadeTrail:u}){let d=[],f={},p={},m=[],h=null,g=null;if(!n){let n=new Uint32Array([Na(i),0,0,0]);if(d.push({name:pa,byteStride:0,stepMode:`instance`,attributes:[{attribute:`segmentStartColors`,format:`uint32`,byteOffset:0},{attribute:`segmentEndColors`,format:`uint32`,byteOffset:0}]}),e.type===`webgl`)p.segmentStartColors=n,p.segmentEndColors=n;else{let r=e.createBuffer({id:`${t}-constant-color`,data:n});f[pa]=r,m.push(r)}}if(!r){let n=new Float32Array([a]);if(d.push({name:ma,byteStride:0,stepMode:`instance`,attributes:[{attribute:`widths`,format:`float32`,byteOffset:0}]}),e.type===`webgl`)p.widths=n;else{let r=e.createBuffer({id:`${t}-constant-width`,data:n});f[ma]=r,m.push(r)}}let _=ja({currentTime:o,trailLength:s,temporalEnabled:c,timestampColumnEnabled:l,fadeTrail:u});return d.push({name:ha,byteStride:0,stepMode:`instance`,attributes:[{attribute:`currentTime`,format:`float32`,byteOffset:0},{attribute:`trailLength`,format:`float32`,byteOffset:4},{attribute:`temporalEnabled`,format:`float32`,byteOffset:8},{attribute:`fadeTrail`,format:`float32`,byteOffset:12}]}),e.type===`webgl`?(p.currentTime=_.subarray(0,1),p.trailLength=_.subarray(1,2),p.temporalEnabled=_.subarray(2,3),p.fadeTrail=_.subarray(3,4)):(h=e.createBuffer({id:`${t}-constant-temporal`,data:_}),f[ha]=h,m.push(h),g=e.createBuffer({id:`${t}-default-timestamp`,data:new Float32Array([0]),usage:M.STORAGE}),m.push(g)),{bufferLayout:d,attributes:f,constantAttributes:p,buffers:m,temporalBuffer:h,defaultTimestampBuffer:g}}function Aa(e,t){let n=ja({currentTime:t.currentTime??0,trailLength:t.trailLength??0,temporalEnabled:t.temporalEnabled??!1,timestampColumnEnabled:e.timestampColumnEnabled,fadeTrail:t.fadeTrail??!1});e.model.device.type===`webgl`?e.model.setConstantAttributes({currentTime:n.subarray(0,1),trailLength:n.subarray(1,2),temporalEnabled:n.subarray(2,3),fadeTrail:n.subarray(3,4)}):e.temporalBuffer?.write(n)}function ja({currentTime:e,trailLength:t,temporalEnabled:n,timestampColumnEnabled:r,fadeTrail:i}){return new Float32Array([e,t,r?2:+!!n,+!!i])}function Ma(e,t=`auto`){if(t===`storage`&&e.type!==`webgpu`)throw Error(`ArrowPathLayer storage rendering requires WebGPU`);return t===`auto`?e.type===`webgpu`?`storage`:`attribute`:t}function Na(e){let[t,n,r,i]=e.map(e=>Math.max(0,Math.min(255,Math.round(e))));return(t|n<<8|r<<16|i<<24)>>>0}function Pa(e){for(let t of e)t.destroy()}function Fa(e){for(let t of e)t.model.destroy(),Pa(t.constantBuffers),t.convertedColorVector?.destroy(),t.prepared.destroy()}function Ia(e){return e instanceof Error?e:Error(String(e))}function La(e,t){let n=0;for(let[r,i]of e.data.entries()){if(t<n+i.length)return{rowIndex:t,batchIndex:r,batchRowIndex:t-n};n+=i.length}return{rowIndex:t,batchIndex:-1,batchRowIndex:-1}}var Ra=class extends He{static{this.layerName=`StoragePathLayer`}static{this.defaultProps={data:Sa.defaultProps.data}}renderLayers(){let{data:e,paths:t,colors:n,widths:r,...i}=this.props;return Ua(t)?new Va({...i,...this.getSubLayerProps({id:`storage`}),paths:t,colors:n,widths:r}):new Sa({...i,...this.getSubLayerProps({id:`arrow`}),data:e,parameters:{...Sa.defaultProps.parameters,...this.props.parameters},paths:t,colors:n,widths:r})}getModels(){return this.getSubLayers().flatMap(e=>e.getModels())}},za={attributes:[{name:`segmentStartPointIndices`,location:0,type:`u32`,stepMode:`instance`},{name:`segmentFlags`,location:1,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},Ba=We({vertexEntry:`
@group(0) @binding(auto) var<storage, read> pathValues: array<f32>;
@group(0) @binding(auto) var<storage, read> pathRanges: array<vec4<u32>>;
@group(0) @binding(auto) var<storage, read> pathViewOrigins: array<vec4<f32>>;
@group(0) @binding(auto) var<storage, read> pathRowColors: array<u32>;
@group(0) @binding(auto) var<storage, read> pathVertexColors: array<u32>;
@group(0) @binding(auto) var<storage, read> pathRowWidths: array<f32>;
@group(0) @binding(auto) var<storage, read> pathTimestamps: array<f32>;

struct PathStorageStyleConfig {
  constantColor: vec4<f32>,
  constantWidth: f32,
  useRowColors: u32,
  useRowWidths: u32,
  batchRowIndexBase: u32,
  pathComponentCount: u32,
  useViewOrigins: u32,
  useVertexColors: u32,
  _padding1: u32,
};
@group(0) @binding(auto) var<uniform> pathStorageStyleConfig: PathStorageStyleConfig;

struct PathLayerStyle {
  currentTime: f32,
  trailLength: f32,
  temporalMode: u32,
  fadeTrail: u32,
};
@group(0) @binding(auto) var<uniform> pathLayerStyle: PathLayerStyle;

fn unpackPathColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 255u),
    f32((colorWord >> 8u) & 255u),
    f32((colorWord >> 16u) & 255u),
    f32((colorWord >> 24u) & 255u)
  ) / 255.0;
}

fn readPathComponent(pointIndex: u32, componentIndex: u32) -> f32 {
  if (componentIndex >= pathStorageStyleConfig.pathComponentCount) { return 0.0; }
  return pathValues[pointIndex * pathStorageStyleConfig.pathComponentCount + componentIndex];
}

fn readPathPoint(pointIndex: u32) -> vec4<f32> {
  return vec4<f32>(
    readPathComponent(pointIndex, 0u),
    readPathComponent(pointIndex, 1u),
    readPathComponent(pointIndex, 2u),
    readPathComponent(pointIndex, 3u)
  );
}

@vertex fn vertexMain(
  @location(0) start: u32,
  @location(1) flags: u32,
  @location(2) rowIndex: u32,
  @builtin(vertex_index) vertexIndex: u32
) -> Varyings
`,vertexSetup:`
  let corners = array(vec2<f32>(0, 0), vec2<f32>(0, -1), vec2<f32>(0, 1),
                      vec2<f32>(1, -1), vec2<f32>(1, 1), vec2<f32>(1, 0));
  let indices = array(0u, 1u, 2u, 1u, 4u, 2u, 1u, 3u, 4u, 3u, 5u, 4u);
  let corner = corners[indices[vertexIndex]];
  let row = rowIndex - pathStorageStyleConfig.batchRowIndexBase;
  let range = pathRanges[row];
  let first = range.x;
  let last = range.y - 1u;
  let end = min(start + 1u, last);
  let closed = last > first + 2u && all(readPathPoint(first).xyz == readPathPoint(last).xyz);
  let left = select(max(start, first + 1u) - 1u, last - 1u, start == first && closed);
  let right = select(min(end + 1u, last), first + 1u, end == last && closed);
  let segmentType = select(0.0, 1.0, start == first && !closed) +
                    select(0.0, 2.0, end == last && !closed);
  let origin = select(vec4<f32>(0.0), pathViewOrigins[row], pathStorageStyleConfig.useViewOrigins != 0u);
  let startPoint = readPathPoint(start) + origin;
  let endPoint = readPathPoint(end) + origin;
  let width = select(pathStorageStyleConfig.constantWidth, pathRowWidths[row], pathStorageStyleConfig.useRowWidths != 0u);
  var strokeColor = pathStorageStyleConfig.constantColor;
  if (pathStorageStyleConfig.useVertexColors != 0u) {
    strokeColor = unpackPathColor(pathVertexColors[select(start, end, corner.x > 0.0)]);
  } else if (pathStorageStyleConfig.useRowColors != 0u) {
    strokeColor = unpackPathColor(pathRowColors[row]);
  }
  let zero = vec3<f32>(0.0);
  let attributes = Attributes(
    corner, segmentType, (readPathPoint(left) + origin).xyz, startPoint.xyz,
    endPoint.xyz, (readPathPoint(right) + origin).xyz, zero, zero, zero, zero,
    width, strokeColor, rowIndex
  );
`,vertexOutput:`
  varyings.pathPickingColor = picking_getPickingColorFromIndex(rowIndex);
  let timestamp = pathLayerStyle.temporalMode == 2u;
  varyings.measure = select(
    mix(startPoint.w, endPoint.w, corner.x),
    pathTimestamps[select(start, end, corner.x > 0.0)],
    timestamp
  );
`,pickingFilter:``,extraVaryings:`@location(9) measure: f32, @location(10) @interpolate(flat) pathPickingColor: vec3<f32>,`,fragmentFilter:`
    let trailStart = pathLayerStyle.currentTime - pathLayerStyle.trailLength;
    if (pathLayerStyle.temporalMode != 0u &&
        (varyings.measure < trailStart || varyings.measure > pathLayerStyle.currentTime)) { discard; }
    if (picking.isActive > 0.5) {
      if (!picking_isColorValid(varyings.pathPickingColor)) { discard; }
      return vec4<f32>(varyings.pathPickingColor, 1.0);
    }
  `,colorFilter:`
    if (pathLayerStyle.temporalMode == 2u && pathLayerStyle.fadeTrail != 0u) {
      color.a *= clamp((varyings.measure - trailStart) / max(pathLayerStyle.trailLength, 0.000001), 0.0, 1.0);
    }
  `}),Va=class extends u{static{this.layerName=`PreparedPathLayer`}getAttributeManager(){return null}initializeState({device:e}){if(e.type!==`webgpu`)throw Error(`StoragePathLayer requires WebGPU`);this.setState({model:null,temporalBuffer:null,defaultTimestampBuffer:null}),this.createModel()}updateState({props:e}){let t=this.state.model?.userData.boundInputs??[];(e.paths!==t[0]||e.colors!==t[1]||e.widths!==t[2]||e.timestamps!==t[3]||e.viewOrigins!==t[4]||!!e.antialiasing!==t[5])&&(this.destroyModel(),this.createModel())}getModels(){let e=this.state?.model;return e?[e]:[]}draw(e){let{renderPass:t}=e,{model:n,temporalBuffer:r}=this.state;if(!n||!r)return;let i=new ArrayBuffer(16),a=new Float32Array(i),o=new Uint32Array(i);a.set([this.props.currentTime??0,this.props.trailLength??0]),o.set([this.props.timestamps?2:this.props.currentTime===void 0?0:1,+!!this.props.fadeTrail],2),n.shaderInputs.setProps({path:{widthScale:this.props.widthScale??1,widthMinPixels:this.props.widthMinPixels??0,widthMaxPixels:this.props.widthMaxPixels??2**53-1,miterLimit:this.props.miterLimit??4,widthUnits:_[this.props.widthUnits??`pixels`],jointType:Number(!!this.props.jointRounded),capType:Number(!!this.props.capRounded),billboard:this.props.billboard??!0}}),r.write(new Uint8Array(i)),n.draw(t,this.getModelDrawOptions(n,e))}getPickingInfo({info:e}){let t=e;return t.gpuVector=La(this.props.paths,t.index),t}finalizeState(e){this.destroyModel(),super.finalizeState(e)}createModel(){let{device:e}=this.context,t=e.createBuffer({id:`${this.id}-temporal-style`,byteLength:16,usage:M.UNIFORM|M.COPY_DST}),r=e.createBuffer({id:`${this.id}-default-timestamp`,data:new Float32Array([0]),usage:M.STORAGE|M.COPY_DST}),i=Ua(this.props.colors)?void 0:Ha(this.props.colors??[0,0,0,255]),a=new K(e,{...this.getShaders({modules:[n,ze,o,qe],plugins:[Ue],defines:this.props.antialiasing?{ANTIALIASING:1}:{},source:Ba}),id:`${this.id}-model`,shaderLayout:za,paths:this.props.paths,...Ua(this.props.colors)?{colors:this.props.colors}:{color:i},...Ua(this.props.widths)?{widths:this.props.widths}:{width:typeof this.props.widths==`number`?this.props.widths:1},...this.props.timestamps?{timestamps:this.props.timestamps}:{},...this.props.viewOrigins?{viewOrigins:this.props.viewOrigins}:{},bindings:{pathLayerStyle:t,pathTimestamps:r},topology:`triangle-list`,vertexCount:12});a.userData.boundInputs=[this.props.paths,this.props.colors,this.props.widths,this.props.timestamps,this.props.viewOrigins,!!this.props.antialiasing],this.setState({model:a,temporalBuffer:t,defaultTimestampBuffer:r})}destroyModel(){let e=this.state;e.model?.destroy(),e.temporalBuffer?.destroy(),e.defaultTimestampBuffer?.destroy(),this.setState({model:null,temporalBuffer:null,defaultTimestampBuffer:null})}};function Ha(e){return[e[0],e[1],e[2],e[3]??255]}function Ua(e){return!!(e&&typeof e==`object`&&`data`in e&&`format`in e)}var Wa=class extends He{static{this.layerName=`ArrowPathLayer`}static{this.defaultProps=Sa.defaultProps}renderLayers(){return new Ra({...this.props,...this.getSubLayerProps({id:`path`}),data:this.props.data})}getModels(){return this.getSubLayers().flatMap(e=>e.getModels())}},Ga=1700000000000n,Ka=1e3,qa=1.48,Ja=1e3,Ya=12,Xa=13,Za=15,Qa=3,$a=6,eo=24,to={240:{pathCount:240,pointCount:18,label:`240 paths, 4.1K segments`},960:{pathCount:960,pointCount:22,label:`960 paths, 20K segments`},2400:{pathCount:2400,pointCount:26,label:`2.4K paths, 60K segments`}};function no(e,t,n,r,i,a=null){let o=Fo(),s=t===`polygons`?`dense-union`:n,c=t===`polygons`&&r!==`none`?`row-colors`:r,l=t===`polygons`?`none`:i,u=t===`polygons`||c!==`vertex-colors`&&l!==`timestamps`,d=oo(e.pathCount,e.pointCount,t,s,u,a),f=l===`timestamps`?go(e.pathCount,e.pointCount,a):void 0,p=c===`none`?void 0:c===`vertex-colors`?_o(e.pathCount,e.pointCount,a):vo(e.pathCount,a),m=yo(e.pathCount,a),h=Fo()-o,g=fe(d)+(f?fe(f):0),_=(p?fe(p):0)+fe(m);return{sourceVectors:{paths:d,...p?{colors:p}:{},widths:m,...f?{timestamps:f}:{}},pathArrowByteLength:g,styleArrowByteLength:_,arrowVectorBuildTimeMs:h}}function ro(e){return new U(e.sourceVectors).batches}async function*io(e){for(let t=0;t<e.length;t++){t>0&&await ao();let n=e[t];n&&(yield n)}}function ao(){return new Promise(e=>{setTimeout(e,Ja)})}function oo(e,t,n,r,i,a=null){if(r===`dense-union`)return n===`polygons`?co(e,a):so(e,t,i,a);let o=r===`float64`?new L:new R,s=[];return Q(e,a,(n,r)=>{s.push(po(ho(n,r),e,t,o,4))}),new z(s)}function so(e,t,n,r=null){let i=[];return Q(e,r,(r,a)=>{let o=new Int8Array(a),s=new Int32Array(a),c=[],l=[],u=[];for(let e=0;e<a;e++){let t=r+e,i=n?t%3:t%2;i===0?(o[e]=Ya,s[e]=c.length,c.push(t)):i===1?(o[e]=Xa,s[e]=l.length,l.push(t)):(o[e]=Za,s[e]=u.length,u.push(t))}let d=po(c,e,t,new R,3),f=po(l,e,t,new L,4),p=lo(u,e,t,new R,3),m=new ke([Ya,Xa,Za],[new H(`LineStringXYM`,d.type,!0),new H(`LineStringXYZM`,f.type,!0),new H(`MultiLineStringXYM`,p.type,!0)]);i.push(Ne({type:m,length:a,nullCount:0,typeIds:o,valueOffsets:s,children:[d,f,p]}))}),new z(i)}function co(e,t=null){let n=[];return Q(e,t,(t,r)=>{let i=new Int8Array(r),a=new Int32Array(r),o=[],s=[];for(let e=0;e<r;e++){let n=t+e;n%4==0?(i[e]=$a,a[e]=s.length,s.push(n)):(i[e]=Qa,a[e]=o.length,o.push(n))}let c=uo(o,e),l=fo(s,e),u=new ke([Qa,$a],[new H(`Polygon`,c.type,!0),new H(`MultiPolygon`,l.type,!0)]);n.push(Ne({type:u,length:r,nullCount:0,typeIds:i,valueOffsets:a,children:[c,l]}))}),new z(n)}function lo(e,t,n,r,i){let a=e.length*2,o=new Int32Array(e.length+1),s=new Int32Array(a+1),c=r instanceof L?new Float64Array(a*n*i):new Float32Array(a*n*i);for(let r=0;r<e.length;r++){let a=e[r];o[r]=r*2;for(let e=0;e<2;e++){let o=r*2+e;s[o]=o*n;for(let r=0;r<n;r++){let s=(o*n+r)*i;bo(c,s,a,t,r,n,i),c[s]=c[s]*.43+(e===0?-.38:.38),c[s+1]+=e===0?-.036:.036}}}return o[e.length]=a,s[a]=a*n,Z(Z(mo(r,i,c),s),o)}function uo(e,t){let n=new Int32Array(e.length+1),r=new Int32Array(So(e)+1),i=Co(e),a=new Float32Array(i*2),o=0,s=0;for(let i=0;i<e.length;i++){let c=e[i];n[i]=o,r[o++]=s,s=xo(a,s,c,t,0),Do(c)&&(r[o++]=s,s=xo(a,s,c,t,1))}return n[e.length]=o,r[o]=s,Z(Z(mo(new R,2,a),r),n)}function fo(e,t){let n=new Int32Array(e.length+1),r=new Int32Array(e.length*2+1),i=new Int32Array(wo(e)+1),a=To(e),o=new Float32Array(a*2),s=0,c=0,l=0;for(let a=0;a<e.length;a++){let u=e[a];n[a]=s;for(let e=0;e<2;e++)r[s++]=c,i[c++]=l,l=xo(o,l,u+e*17,t,e+2)}return n[e.length]=s,r[s]=c,i[c]=l,Z(Z(Z(mo(new R,2,o),i),r),n)}function po(e,t,n,r,i){let a=new F(i,new H(`values`,r,!1)),o=new B(new H(`coordinates`,a,!1)),s=new Int32Array(e.length+1),c=r instanceof L?new Float64Array(e.length*n*i):new Float32Array(e.length*n*i);for(let r=0;r<e.length;r++){let a=e[r];s[r]=r*n;for(let e=0;e<n;e++)bo(c,(r*n+e)*i,a,t,e,n,i)}s[e.length]=e.length*n;let l=new W(r,0,c.length,0,{[I.DATA]:c}),u=new W(a,0,c.length/i,0,{},[l]);return new W(o,0,e.length,0,{[I.OFFSET]:s},[u])}function mo(e,t,n){let r=new W(e,0,n.length,0,{[I.DATA]:n}),i=new F(t,new H(`values`,e,!1));return new W(i,0,n.length/t,0,{},[r])}function Z(e,t){let n=new B(new H(`values`,e.type,!1));return new W(n,0,t.length-1,0,{[I.OFFSET]:t},[e])}function ho(e,t){let n=[];for(let r=0;r<t;r++)n.push(e+r);return n}function go(e,t,n=null){let r=new Me,i=new B(new H(`timestamps`,r,!1)),a=[];return Q(e,n,(e,n)=>{let o=new Int32Array(n+1),s=new BigInt64Array(n*t);for(let r=0;r<n;r++){let n=e+r;o[r]=r*t;for(let e=0;e<t;e++){let i=r*t+e;s[i]=Ga+BigInt(Math.round(ko(n,e,t)*Ka))}}o[n]=n*t;let c=new W(r,0,s.length,0,{[I.DATA]:s});a.push(new W(i,0,n,0,{[I.OFFSET]:o},[c]))}),new z(a)}function _o(e,t,n=null){let r=new F(4,new H(`values`,new V,!1)),i=new B(new H(`colors`,r,!1)),a=[];return Q(e,n,(e,n)=>{let o=new Int32Array(n+1),s=Ao(e,n,t);for(let e=0;e<n;e++)o[e]=e*t;o[n]=n*t;let c=new W(new V,0,s.length,0,{[I.DATA]:s}),l=new W(r,0,s.length/4,0,{},[c]);a.push(new W(i,0,n,0,{[I.OFFSET]:o},[l]))}),new z(a)}function vo(e,t=null){let n=[];return Q(e,t,(e,t)=>{n.push(N(new V,4,jo(e,t)).data[0])}),new z(n)}function yo(e,t=null){let n=[];return Q(e,t,(e,t)=>{let r=Mo(e,t);n.push(Ne({type:new R,length:r.length,data:r}))}),new z(n)}function Q(e,t,n){let r=t&&t>0&&t<e?t:e;for(let t=0;t<e;t+=r)n(t,Math.min(r,e-t))}function bo(e,t,n,r,i,a,o){let s=a<=1?0:i/(a-1),c=-.92+(r<=1?0:n/(r-1))*1.84,l=n*.13;e[t]=-1.24+s*2.48,e[t+1]=c+Math.sin(s*11.5+l)*.028+Math.cos(s*4.2-l*.55)*.014,o===3?e[t+2]=ko(n,i,a):(e[t+2]=0,e[t+3]=ko(n,i,a))}function xo(e,t,n,r,i){let{x:a,y:o,radius:s,cellWidth:c}=Oo(n,r),l=Eo(n,i),u=i===1,d=i>=2,f=i%2==0?-1:1,p=a+(d?f*c*.22:0),m=o+(u?s*.1:d?f*s*.16:0),h=s*(u?.38:d?.58:.92),g=-Math.PI/2+$(n,19+i)*.42,_=.84+$(n,31+i)*.12,v=.86+$(n,43+i)*.12;for(let r=0;r<l;r++){let i=g+(u?l-r:r)/l*Math.PI*2,a=h*(1+Math.sin(i*3+n*.17)*.08),o=(t+r)*2;e[o]=p+Math.cos(i)*a*_,e[o+1]=m+Math.sin(i)*a*v}return t+l}function So(e){return e.reduce((e,t)=>e+(Do(t)?2:1),0)}function Co(e){return e.reduce((e,t)=>e+Eo(t,0)+(Do(t)?Eo(t,1):0),0)}function wo(e){return e.length*2}function To(e){return e.reduce((e,t)=>e+Eo(t,2)+Eo(t+17,3),0)}function Eo(e,t){return t===1?5+e%3:6+(e+t)%5}function Do(e){return e%5==0}function Oo(e,t){let n=eo,r=Math.ceil(t/n),i=1.86/n,a=1.76/r,o=e%n,s=Math.floor(e/n),c=$(e,61)*i*.15,l=$(e,73)*a*.15;return{x:-.93+(o+.5)*i+c,y:.88-(s+.5)*a+l,radius:Math.min(i,a)*.46,cellWidth:i}}function $(e,t){let n=Math.sin((e+1)*(t+29)*12.9898)*43758.5453;return n-Math.floor(n)-.5}function ko(e,t,n){let r=n<=1?0:t/(n-1),i=.58+e%5*.16,a=Math.floor(e/5)%4*.08;return r*i+a}function Ao(e,t,n){let r=new Uint8Array(t*n*4);for(let i=0;i<t;i++){let t=e+i,a=No(t),o=No(t+2),s=No(t+4),c=[42,116,255];for(let e=0;e<n;e++){let t=n<=1?0:e/(n-1),l=e%2==0?a:o,u=e%4==0?s:l,d=Math.min(1,Math.max(0,(t-.18)/.72)),f=e%2==0?72:-28,p=(i*n+e)*4;r[p]=Po(u[0]*(1-d)+c[0]*d+f),r[p+1]=Po(u[1]*(1-d)+c[1]*d+f),r[p+2]=Po(u[2]*(1-d)+c[2]*d+f),r[p+3]=e%2==0?242:202}}return r}function jo(e,t){let n=new Uint8Array(t*4);for(let r=0;r<t;r++){let t=No(e+r),i=r*4;n[i]=t[0],n[i+1]=t[1],n[i+2]=t[2],n[i+3]=220}return n}function Mo(e,t){return Float32Array.from({length:t},(t,n)=>.0022+(e+n)%7*72e-5)}function No(e){switch(e%5){case 0:return[72,205,217];case 1:return[255,186,73];case 2:return[255,111,97];case 3:return[120,177,255];default:return[152,221,132]}}function Po(e){return Math.min(255,Math.max(0,Math.round(e)))}function Fo(){return typeof performance>`u`?Date.now():performance.now()}var Io=class{state={rowCountKind:`240-stream`,coordinateKind:`float32`,colorKind:`row-colors`,widthKind:`row-widths`,timeKind:`none`,animate:!0,modelKind:`storage`};panel=null;onDataUpdated;isFinalized=!1;activeUpdate=null;constructor({onDataUpdated:e}){this.onDataUpdated=e}initialize(e){let t=e.type===`webgpu`;t||(this.state.modelKind=`attribute`),this.panel=new Re({id:`deck-arrow-paths`,description:`Variable-length Arrow paths stream progressively from an async iterable of RecordBatch values while preserving source batch boundaries.`,schema:Lo(t),initialState:this.state,onSettingsChange:e=>{let t=Object.keys(e).every(t=>t===`animate`||e[t]===this.state[t]);this.state=e,t&&this.activeUpdate?(this.activeUpdate={...this.activeUpdate,animate:e.animate},this.onDataUpdated(this.activeUpdate)):this.emitDataSource()}}),this.panel.initialize(),this.emitDataSource()}finalize(){this.isFinalized||(this.isFinalized=!0,this.panel?.finalize())}emitDataSource(){let e=this.panel;if(!e)return;let t=ro(no(to[this.state.rowCountKind===`240-stream`?`240`:`2400`],`lines`,this.state.coordinateKind,this.state.colorKind,this.state.timeKind,240)).slice(0,10),n=e.beginTableStream(t);this.activeUpdate={asyncIterator:io(t),model:this.state.modelKind,currentTime:this.state.animate?qa*.25:qa,trailLength:220/Ka,temporalEnabled:this.state.timeKind===`xyzm`,animate:this.state.animate,colorColumn:this.state.colorKind!==`none`,widthColumn:this.state.widthKind!==`constant`,layerProps:{onDataBatch:e=>{this.isFinalized||n.setLoadedBatchCount(e.loadedBatchCount)}}},this.onDataUpdated(this.activeUpdate)}};function Lo(e){return{title:`Settings`,sections:[{id:`data`,name:`Data`,initiallyCollapsed:!1,settings:[{name:`rowCountKind`,label:`Rows`,type:`select`,persist:`none`,options:[{label:to[240].label,value:`240-stream`},{label:to[2400].label,value:`2400-stream`}]},{name:`coordinateKind`,label:`Coordinates`,type:`select`,persist:`none`,options:[{label:`Float32 XY(ZM)`,value:`float32`},{label:`Float64 XY(ZM)`,value:`float64`}]},{name:`colorKind`,label:`Colors`,type:`select`,persist:`none`,options:[{label:`Constant`,value:`none`},{label:`Row colors`,value:`row-colors`},{label:`Vertex colors`,value:`vertex-colors`}]},{name:`widthKind`,label:`Widths`,type:`select`,persist:`none`,options:[{label:`Constant`,value:`constant`},{label:`Row widths`,value:`row-widths`}]},{name:`timeKind`,label:`Time`,type:`select`,persist:`none`,options:[{label:`None`,value:`none`},{label:`XYZM coordinate`,value:`xyzm`}]},{name:`animate`,label:`Animate`,type:`boolean`,persist:`none`}]},{id:`renderer`,name:`Renderer`,initiallyCollapsed:!1,settings:[{name:`modelKind`,label:`Model`,type:`select`,persist:`none`,options:[...e?[{label:`Storage (WebGPU)`,value:`storage`}]:[],{label:`Attribute`,value:`attribute`}]}]}]}}var Ro=[199,219,245,235],zo={source:`colors`,nullValue:[199,219,245,235]},Bo={source:`widths`,nullValue:.0035};function Vo(e,t={}){let n=null,r=null,i=0,a=new p({parent:e,...h(t),views:new y({id:`main`}),initialViewState:{target:[0,0],zoom:8},controller:!0,getTooltip:Le,layers:[],onLoad:({device:e})=>o.initialize(e),onBeforeRender:({deck:e})=>{let t=n;if(t?.animate&&t.temporalEnabled){let n=performance.now(),a=(n-(r??n))/1e3;r=n,i=(i+a*.24)%qa,Ho(e,t,i)}},onFinalize:()=>o.finalize()}),o=new Io({onDataUpdated:e=>{e.asyncIterator!==n?.asyncIterator&&(i=e.currentTime),n=e,r=null,Ho(a,e,i)}});return a}function Ho(e,t,n){e.setProps({layers:[new Wa({id:`arrow-paths`,pickable:!0,model:t.model??`auto`,data:t.asyncIterator,paths:`paths`,colors:t.colorColumn?zo:Ro,widths:t.widthColumn?Bo:.0035,currentTime:n,trailLength:t.trailLength,temporalEnabled:t.temporalEnabled,...t.layerProps})]})}var Uo=document.querySelector(`#deck-device`);Uo.value=await f(new URLSearchParams(location.search).get(`backend`));var Wo=Vo(void 0,{deviceType:Uo.value});Uo.addEventListener(`change`,()=>{Wo.finalize(),Wo=Vo(void 0,{deviceType:Uo.value})});