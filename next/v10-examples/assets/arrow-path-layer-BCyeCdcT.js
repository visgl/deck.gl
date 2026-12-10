import{A as e,B as t,C as n,D as r,I as i,P as a,S as o,V as s,_ as c,b as l,i as u,j as d,n as f,r as p,s as m,t as h,v as g,w as _,y as v}from"./deck-example-device-DbBXioOL.js";import{t as y}from"./orthographic-view-D0NHrL-_.js";import{$ as b,A as x,C as S,G as C,H as w,J as T,O as ee,R as E,S as te,U as ne,W as re,Y as ie,Z as ae,_ as oe,a as se,c as ce,d as le,et as ue,g as de,h as fe,k as pe,l as me,m as D,o as he,p as ge,q as _e,s as ve,tt as ye,u as be,v as xe,x as Se,y as Ce,z as we}from"./arrow-example-panels-RDhV2nio.js";import{_ as Te,b as Ee,h as De,l as O,p as k}from"./expression-ByqPCrBS.js";import{p as A}from"./render-pipeline-BhEEdgWm.js";import{i as Oe,r as ke,t as j}from"./arrow-shader-layout-CSAMsi3N.js";import{h as Ae}from"./webgpu-MQbWiWJf.js";import{Bt as je,Dn as Me,Ft as M,Jt as N,Ln as P,Pt as Ne,Qt as F,Sn as Pe,Zt as I,_t as L,bt as Fe,dn as R,ht as Ie,kn as Le,mt as z,r as B,u as Re,vt as ze,yt as V}from"./recordbatch-Bq-8QsUM.js";import{t as Be}from"./arrow-layer-tooltip-B4n_nGHS.js";import{t as Ve}from"./arrow-example-source-panel-DQ-Ak4Ke.js";var He={name:`color`,dependencies:[],source:`

@must_use
fn deckgl_premultiplied_alpha(fragColor: vec4<f32>) -> vec4<f32> {
    return vec4(fragColor.rgb * fragColor.a, fragColor.a); 
};
`,getUniforms:e=>({})};function Ue(e,t){let{bindings:n={},...r}=t;return{kernel:new Ae(e,r),bindings:{...n}}}var We=`compositeLayer.renderLayers`,Ge=class extends u{static{this.layerName=`CompositeLayer`}get isComposite(){return!0}get isDrawable(){return!1}get isLoaded(){return super.isLoaded&&this.getSubLayers().every(e=>e.isLoaded)}getSubLayers(){return this.internalState&&this.internalState.subLayers||[]}initializeState(e){}setState(e){super.setState(e),this.setNeedsUpdate()}getPickingInfo({info:e}){let{object:t}=e;return t&&t.__source&&t.__source.parent&&t.__source.parent.id===this.id&&(e.object=t.__source.object,e.index=t.__source.index),e}filterSubLayer(e){return!0}shouldRenderSubLayer(e,t){return t&&t.length}getSubLayerClass(e,t){let{_subLayerProps:n}=this.props;return n&&n[e]&&n[e].type||t}getSubLayerRow(e,t,n){return e.__source={parent:this,object:t,index:n},e}getSubLayerAccessor(e){if(typeof e==`function`){let t={index:-1,data:this.props.data,target:[]};return(n,r)=>n&&n.__source?(t.index=n.__source.index,e(n.__source.object,t)):e(n,r)}return e}getSubLayerColorAccessor(e,t,n=4){if(!this.usesNormalizedColors()||e===t)return e;let r=e=>{if(!Array.isArray(e))return e;let t=n===3?[0,0,0]:[0,0,0,0];return m(e,t,0,n),t};return typeof e==`function`?(t,n)=>r(e(t,n)):r(e)}getSubLayerProps(e={}){let{opacity:t,pickable:n,visible:r,parameters:i,getPolygonOffset:a,highlightedObjectIndex:o,autoHighlight:s,highlightColor:c,coordinateSystem:u,coordinateOrigin:d,wrapLongitude:f,positionFormat:p,modelMatrix:m,extensions:h,fetch:_,operation:y,_subLayerProps:b}=this.props,x={id:``,updateTriggers:{},opacity:t,pickable:n,visible:r,parameters:i,getPolygonOffset:a,highlightedObjectIndex:o,autoHighlight:s,highlightColor:c,coordinateSystem:u,coordinateOrigin:d,wrapLongitude:f,positionFormat:p,modelMatrix:m,extensions:h,fetch:_,operation:y},S=b&&e.id&&b[e.id],C=S&&S.updateTriggers,w=e.id||`sublayer`;if(S){let t=this.props[v],n=e.type?e.type._propTypes:{};for(let e in S){let r=n[e]||t[e];r&&r.type===`accessor`&&(S[e]=this.getSubLayerAccessor(S[e]))}}Object.assign(x,e,S),x.id=`${this.props.id}-${w}`,x.updateTriggers={all:this.props.updateTriggers?.all,...e.updateTriggers,...C};for(let e of h){let t=e.getSubLayerProps.call(this,e);t&&Object.assign(x,t,{updateTriggers:Object.assign(x.updateTriggers,t.updateTriggers)})}let T=Object.entries(this.props[l]??{});for(let[e,t]of Object.entries(this.props[g]??{})){let n=this.props[v][e];n&&`arrow`in n&&typeof n.arrow==`string`&&t.column&&T.push([e,t.column])}if(T.length){let e=x.updateTriggers.all,t=e&&typeof e==`object`?Object.entries(e).flat():[e];x.updateTriggers={...x.updateTriggers,all:[...t,...T.flat()]}}return x}_updateAutoHighlight(e){for(let t of this.getSubLayers())t.updateAutoHighlight(e)}_getAttributeManager(){return null}_postUpdate(e,n){let r=this.internalState.subLayers,i=!r||this.needsUpdate();if(i){let e=this.renderLayers();r=c(e,Boolean),this.internalState.subLayers=r}t(We,this,i,r);for(let e of r)e.parent=this}},Ke={name:`pathShaderPlugin`,injectionTargets:[{name:`DECKGL_FILTER_PATH_COLOR_VERTEX`,stage:`vertex`,wgsl:{parameters:`color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathLength: f32`}},{name:`DECKGL_FILTER_PATH_COLOR`,stage:`fragment`,wgsl:{parameters:``}},{name:`DECKGL_PATH_STYLE_COORDINATES`,stage:`vertex`,wgsl:{parameters:`pathPosition: ptr<function, vec2<f32>>, pathLength: ptr<function, f32>, dashSegment: ptr<function, vec2<f32>>, halfWidth: f32`}},{name:`DECKGL_PATH_STYLE_COLOR`,stage:`fragment`,wgsl:{parameters:`color: ptr<function, vec4<f32>>, pathPosition: vec2<f32>, pathCoverage: f32`}}]};function qe({vertexEntry:e=`@vertex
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
`}qe();var Je=`struct PathUniforms {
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
`,Ye=`layout(std140) uniform pathUniforms {
  float widthScale;
  float widthMinPixels;
  float widthMaxPixels;
  float jointType;
  float capType;
  float miterLimit;
  bool billboard;
  highp int widthUnits;
} path;
`,Xe={name:`path`,source:Je,vs:Ye,fs:Ye,uniformTypes:{widthScale:`f32`,widthMinPixels:`f32`,widthMaxPixels:`f32`,jointType:`f32`,capType:`f32`,miterLimit:`f32`,billboard:`f32`,widthUnits:`i32`}};function Ze(e,t={}){let n=e.name||`PathModel`,r=t.selectors||{},i=Qe(t.data),a=new Set(i?w(i):[]),o=$e(e.gpuInputSchema);et(n,o,r);let s={};for(let e of o){if(!nt(e.columnName))throw Error(`${n} source mapping does not support GPU input "${e.columnName}"`);let t=tt(n,e,r[e.columnName],i,a);t&&rt(s,e.columnName,t)}if(!s.paths)throw Error(`${n} source mapping requires paths`);return s}function Qe(e){if(e)return e instanceof B?e:new B([e])}function $e(e){return e.filter(e=>!e.internal)}function et(e,t,n){let r=new Set(t.map(e=>e.columnName));for(let[t,i]of Object.entries(n))if(i!==void 0&&!r.has(t))throw Error(`${e} source selector "${t}" is not declared as source-mappable`)}function tt(e,t,n,r,i){if(n===null){if(t.required)throw Error(`${e} source selector "${t.columnName}" cannot be null`);return}if(n instanceof L)return n;let a=n??t.columnName;if(!r){if(n===void 0&&!t.required)return;throw Error(`${e} source selector "${t.columnName}" requires data to resolve column "${a}"`)}if(!i.has(a)){if(n===void 0&&!t.required)return;throw Error(`${e} source column "${a}" for "${t.columnName}" is missing`)}return ne(r,a)}function nt(e){return e===`paths`||e===`colors`||e===`widths`||e===`timestamps`}function rt(e,t,n){e[t]=n}var it=`segmentStartPositions`,at=`segmentEndPositions`,ot=`segmentPreviousPositions`,st=`segmentNextPositions`,ct=`segmentStartColors`,lt=`segmentEndColors`,ut=`segmentFlags`,dt=`rowIndices`,ft=`expandedPathVertexData`,pt=`pathViewOrigins`,mt=`pathViewOriginData`,ht=Float32Array.BYTES_PER_ELEMENT*16+Uint32Array.BYTES_PER_ELEMENT*4,gt=Float32Array.BYTES_PER_ELEMENT*4,_t=Float32Array.BYTES_PER_ELEMENT*8,vt=Float32Array.BYTES_PER_ELEMENT*12,yt=Float32Array.BYTES_PER_ELEMENT*16,bt=yt+Uint32Array.BYTES_PER_ELEMENT,xt=bt+Uint32Array.BYTES_PER_ELEMENT,St=xt+Uint32Array.BYTES_PER_ELEMENT,Ct=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],wt={attributes:[{name:it,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:at,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:ct,location:2,type:`u32`,stepMode:`instance`},{name:lt,location:3,type:`u32`,stepMode:`instance`},{name:pt,location:4,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]},Tt=`#version 300 es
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
`,Et=`#version 300 es
precision highp float;

out vec4 fragColor;

void main() {
  fragColor = vec4(1.0);
}
`,Dt=class extends ue{static gpuInputSchema=Ct;segmentLayout;expandedPathVertexData;pathViewOriginData;renderBatches;pathProps;pathShaderLayout;pathTable;ownsPathTable;constructor(e,t){let n=kt(t);super(e,n.modelProps),this.pathTable=t.table,this.ownsPathTable=t.ownsTable??!1,this.pathProps=t,this.pathShaderLayout=n.modelProps.shaderLayout,this.segmentLayout=n.segmentLayout,this.expandedPathVertexData=n.expandedPathVertexData,this.pathViewOriginData=n.pathViewOriginData,this.renderBatches=n.renderBatches}setProps(e){let t={...this.pathProps,...e},n=e.pathState!==void 0||e.table!==void 0||e.ownsTable!==void 0;if(this.pathProps=t,!n){super.setProps({});return}let r=kt(t);this.segmentLayout=r.segmentLayout,this.expandedPathVertexData=r.expandedPathVertexData,this.pathViewOriginData=r.pathViewOriginData,this.renderBatches=r.renderBatches,this.pathShaderLayout=r.modelProps.shaderLayout;let i=this.pathTable,a=this.ownsPathTable;this.pathTable=t.table,this.ownsPathTable=t.ownsTable??!1,super.setProps({table:this.pathTable}),a&&i!==this.pathTable&&i.destroy(),this.setAttributes(zt(r.modelProps.shaderLayout,r)),this.setInstanceCount(r.segmentLayout.segmentCount),this.setNeedsRedraw(`Path segment state updated`)}draw(e,t){return t?this._withDrawParameters(e,t,()=>this.drawPathAttributeModelBatches(e)):this.drawPathAttributeModelBatches(e)}drawPathAttributeModelBatches(t){let n=this.table?.batches||[];if(n.length>0&&n.length!==this.renderBatches.length)throw Error(`PathAttributeModel draw batches must align with generated path render batches`);let r=!0;try{for(let[i,a]of this.renderBatches.entries()){let o=n[i];this.setAttributes({...o?e(o.bufferLayout,o.gpuData):{},...Bt(this.pathShaderLayout,a)},{byteOffsets:o?d(o.bufferLayout,o.gpuData):{}}),this.setInstanceCount(a.segmentCount),r=super.draw(t)&&r}}finally{let e=this.table?.batches[0];this.setAttributes({...Ot(this.table),...zt(this.pathShaderLayout,{expandedPathVertexData:this.expandedPathVertexData,pathViewOriginData:this.pathViewOriginData})},{byteOffsets:e?d(e.bufferLayout,e.gpuData):{}}),this.setInstanceCount(this.segmentLayout.segmentCount)}return r}destroy(){super.destroy(),this.ownsPathTable&&=(this.pathTable.destroy(),!1)}};function Ot(t){let n=t?.batches[0];return n?e(n.bufferLayout,n.gpuData):{}}function kt(e){At(e),jt(e),Pt(e);let t=e.shaderLayout??wt,n=e.pathState.renderBatches[0];if(!n)throw Error(`PathAttributeModel requires at least one prepared path render batch`);let r=Lt(e);return{modelProps:{...e,vs:e.vs??Tt,fs:e.fs??Et,shaderLayout:t,attributes:{...e.attributes||{},...Bt(t,n)},bufferLayout:[...e.bufferLayout||[],...Rt(t,r)],topology:e.topology??`line-list`,vertexCount:e.vertexCount??2,instanceCount:e.pathState.segmentLayout.segmentCount,table:e.table,tableCount:`none`},segmentLayout:e.pathState.segmentLayout,expandedPathVertexData:n.expandedPathVertexData,pathViewOriginData:n.pathViewOriginData,renderBatches:e.pathState.renderBatches}}function At(e){ye(`PathAttributeModel`,Dt.gpuInputSchema,{paths:e.paths,colors:e.colors,widths:e.widths,viewOrigins:e.viewOrigins})}function jt(e){let t=Mt(e),[n,r]=t[0];for(let[e,i]of t.slice(1)){if(i.length!==r.length)throw Error(`PathAttributeModel ${e} rows must match ${n} rows (${i.length} !== ${r.length})`);if(i.data.length!==r.data.length)throw Error(`PathAttributeModel ${e} batch count must match ${n} batch count`);for(let t=0;t<i.data.length;t++)if(i.data[t].length!==r.data[t].length)throw Error(`PathAttributeModel ${e} batch ${t} rows must match ${n}`)}e.colors&&Nt(e.colors)&&Ft(e.paths,e.colors)}function Mt(e){return[[`paths`,e.paths],[`colors`,e.colors],[`widths`,e.widths],[`viewOrigins`,e.viewOrigins]].filter(([,e])=>e!==void 0)}function Nt(e){return e.format!==void 0&&Ee(e.format)}function Pt(e){if(!e.pathState)throw Error(`PathAttributeModel requires prepared pathState`);let t=e.pathState.segmentLayout.startIndices.length-1;if(t!==e.paths.length)throw Error(`PathAttributeModel prepared path rows must match path GPU rows (${t} !== ${e.paths.length})`)}function Ft(e,t){for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!It(r,i))throw Error(`PathAttributeModel vertex colors must align with path vertex offsets`)}}function It(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function Lt(e){let t=new Set(Object.keys(e.constantAttributes||{}));for(let n of e.bufferLayout||[])if(n.attributes)for(let e of n.attributes)t.add(e.attribute);else t.add(n.name);return t}function Rt(e,t){let n=new Set(e.attributes.map(e=>e.name).filter(e=>!t.has(e))),r=[];n.has(it)&&r.push({attribute:it,format:`float32x4`,byteOffset:0}),n.has(at)&&r.push({attribute:at,format:`float32x4`,byteOffset:gt}),n.has(ot)&&r.push({attribute:ot,format:`float32x4`,byteOffset:_t}),n.has(st)&&r.push({attribute:st,format:`float32x4`,byteOffset:vt}),n.has(ut)&&r.push({attribute:ut,format:`uint32`,byteOffset:yt}),n.has(dt)&&r.push({attribute:dt,format:`uint32`,byteOffset:bt}),n.has(ct)&&r.push({attribute:ct,format:`uint32`,byteOffset:xt}),n.has(lt)&&r.push({attribute:lt,format:`uint32`,byteOffset:St});let i=[{name:ft,byteStride:ht,stepMode:`instance`,attributes:r}];return n.has(pt)&&i.push({name:mt,byteStride:Float32Array.BYTES_PER_ELEMENT*4,stepMode:`instance`,attributes:[{attribute:pt,format:`float32x4`,byteOffset:0}]}),i}function zt(e,t){let n=new Set(e.attributes.map(e=>e.name));return{[ft]:t.expandedPathVertexData,...n.has(pt)?{[mt]:t.pathViewOriginData}:{}}}function Bt(e,t){return zt(e,t)}function Vt(e,t){Ht(e,t),Ut(e);let n=[],r=Yt(e.paths),i=e.rowIndexBase??0;for(let t=0;t<e.paths.data.length;t++){let a=e.paths.data[t],o=qt(a),s=Jt(o,a.length),c=s[s.length-1]??0,l=e.colors?.data[t],u=e.widths?.data[t],d=e.timestamps?.data[t],f=e.viewOrigins?.data[t];n.push({batchRowIndexBase:i,rowCount:a.length,componentCount:r,valueOffsets:o,recordOffsets:s,segmentCount:c,pathValuesBinding:H(a,Qt(a,e.paths.byteStride)),viewOriginsBinding:f?H(f,f.length*e.viewOrigins.byteStride):void 0,colorsBinding:l?H(l,Qt(l,e.colors.byteStride)):void 0,widthsBinding:u?H(u,u.length*e.widths.byteStride):void 0,timestampsBinding:d?H(d,Qt(d,e.timestamps.byteStride)):void 0}),i+=a.length}return{batches:n}}function Ht(e,t){ye(`PathStorageModel`,t,{paths:e.paths,colors:e.colors,widths:e.widths,timestamps:e.timestamps,viewOrigins:e.viewOrigins})}function Ut(e){let t=[[`paths`,e.paths],[`colors`,e.colors],[`widths`,e.widths],[`timestamps`,e.timestamps],[`viewOrigins`,e.viewOrigins]].filter(([,e])=>e!==void 0),[n,r]=t[0];for(let[e,i]of t.slice(1)){if(i.length!==r.length)throw Error(`PathStorageModel ${e} rows must match ${n} rows (${i.length} !== ${r.length})`);if(i.data.length!==r.data.length)throw Error(`PathStorageModel ${e} batch count must match ${n} batch count`);for(let t=0;t<i.data.length;t++)if(i.data[t].length!==r.data[t].length)throw Error(`PathStorageModel ${e} batch ${t} rows must match ${n}`)}e.timestamps&&Wt(e.paths,e.timestamps),e.colors&&Xt(e.colors)&&Gt(e.paths,e.colors)}function Wt(e,t){for(let n=0;n<e.data.length;n++){let r=qt(e.data[n]),i=t.data[n].valueOffsets;if(!i)throw Error(`PathStorageModel timestamps require copied variable-length offsets`);if(!Kt(r,i))throw Error(`PathStorageModel timestamps must align with path vertex offsets`)}}function Gt(e,t){for(let n=0;n<e.data.length;n++){let r=qt(e.data[n]),i=t.data[n].valueOffsets;if(!i)throw Error(`PathStorageModel vertex colors require copied variable-length offsets`);if(!Kt(r,i))throw Error(`PathStorageModel vertex colors must align with path vertex offsets`)}}function Kt(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function qt(e){if(!e.valueOffsets)throw Error(`PathStorageModel paths require copied variable-length offset metadata`);return e.valueOffsets}function Jt(e,t){let n=[0];for(let r=0;r<t;r++){let t=e[r]??0,i=e[r+1]??t,a=Math.max(0,i-t-1);n.push((n[n.length-1]??0)+a)}return n}function Yt(e){let t=e.format;if(!t)throw Error(`PathStorageModel paths require GPUVector.format`);return Te(t).components}function Xt(e){return e.format!==void 0&&Ee(e.format)}function H(e,t){return{buffer:Zt(e),offset:e.byteOffset,...t&&t>0?{size:t}:{}}}function Zt(e){return e.buffer instanceof O?e.buffer.buffer:e.buffer}function Qt(e,t){return e.valueByteLength??e.valueLength*t}var $t=4,U=3,en=6,tn=`
@group(0) @binding(0) var<storage, read> pathValues : array<f32>;
@group(0) @binding(1) var<storage, read> pathRanges : array<vec4<u32>>;
@group(0) @binding(2) var<storage, read> pathExpansionConfig : array<u32>;
@group(0) @binding(3) var<storage, read_write> generatedPathVertices : array<u32>;

const PATH_SEGMENT_FIRST : u32 = 1u;
const PATH_SEGMENT_LAST : u32 = 2u;
const PATH_SEGMENT_CLOSED : u32 = 4u;
const COMPACT_PATH_RECORD_WORD_COUNT : u32 = ${U}u;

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
`,nn={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathRanges`,type:`read-only-storage`,group:0,location:1},{name:`pathExpansionConfig`,type:`read-only-storage`,group:0,location:2},{name:`generatedPathVertices`,type:`storage`,group:0,location:3}],attributes:[]};function rn(e,t,n){let{valueOffsets:r,recordOffsets:i,batchRowIndexBase:a,rowCount:o}=n,s=new Uint32Array(Math.max(o,1)*$t);for(let e=0;e<o;e++){let t=e*$t;s[t]=Math.max(0,r[e]??0),s[t+1]=Math.max(s[t],r[e+1]??s[t]),s[t+2]=Math.max(0,i[e]??0),s[t+3]=a+e}let c=e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-path-ranges`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:s});return{pathRangesBuffer:c,byteLength:s.byteLength,destroy:()=>c.destroy()}}function an(e,t,n){let{generatedBufferBatch:r,componentCount:i,recordWordCount:a}=n,o=r.rowEnd-r.rowStart;if(a!==U&&a!==en)throw Error(`Unsupported GPU path record word count ${a}; expected ${U} or ${en}`);let s=new Uint32Array([o,i,r.rowStart,r.recordStart,a]);return{expansionConfigBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-expansion-config`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:s}),byteLength:s.byteLength}}function on(e,t,n,r){if(r!==U&&r!==en)throw Error(`Unsupported GPU path record word count ${r}; expected ${U} or ${en}`);let i=Math.max(n,1),a=n*Uint32Array.BYTES_PER_ELEMENT*r;return{compactPathVertexData:e.createBuffer({id:`${t.id||`gpu-expanded-path-model`}-generated-path-vertices`,usage:A.VERTEX|A.STORAGE|A.COPY_DST|A.COPY_SRC,data:new Uint32Array(i*r)}),byteLength:a}}function sn(e,t,n){let r=Ue(e,{id:`${t.id||`gpu-expanded-path-model`}-compute`,source:tn,shaderLayout:nn,bindings:{pathValues:n.pathValues,pathRanges:n.pathRanges,pathExpansionConfig:n.expansionInput.expansionConfigBuffer,generatedPathVertices:n.generated.compactPathVertexData}});if(n.rowCount>0&&n.segmentCount>0){let t=e.beginComputePass({});r.kernel.dispatch(t,{bindings:r.bindings,x:Math.ceil(n.rowCount/64)}),t.end(),e.submit()}r.kernel.destroy()}var cn=`segmentStartPointIndices`,ln=`segmentEndPointIndices`,un=`segmentPreviousPointIndices`,dn=`segmentNextPointIndices`,fn=`segmentFlags`,pn=`rowIndices`,W=`compactPathVertexData`,mn=`pathRanges`,hn=`pathViewOrigins`,gn=Uint32Array.BYTES_PER_ELEMENT*3,_n=Uint32Array.BYTES_PER_ELEMENT*6,vn=Uint32Array.BYTES_PER_ELEMENT,yn=Uint32Array.BYTES_PER_ELEMENT*2,bn=Uint32Array.BYTES_PER_ELEMENT*3,xn=Uint32Array.BYTES_PER_ELEMENT*4,Sn=Uint32Array.BYTES_PER_ELEMENT*5,Cn=Uint32Array.BYTES_PER_ELEMENT,wn=Uint32Array.BYTES_PER_ELEMENT*2,Tn=[255,255,255,255],En=1,Dn=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`timestamps`,kind:`time`,required:!1,formats:[`vertex-list<float32>`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],On={attributes:[{name:cn,location:0,type:`u32`,stepMode:`instance`},{name:fn,location:1,type:`u32`,stepMode:`instance`},{name:pn,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},kn=`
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
`,G=class extends r{static gpuInputSchema=Dn;segmentCount;pathRangeBuildTimeMs;pathRangeByteLength;pathRecordByteStride;compactPathVertexByteLength;generatedRenderBufferByteLength;rowStorageByteLength;transientComputeInputByteLength;batches;renderBatches;rowColorsBinding;vertexColorsBinding;rowWidthsBinding;styleConfigBuffer;compactPathVertexData;storageState;pathProps;ownsStorageState;constructor(e,t){if(e.type!==`webgpu`)throw Error(`PathStorageModel is WebGPU-only`);let n=!Jn(t),r=n?Nn(e,t):t.storageState;super(e,Pn(t,r)),this.pathProps=t,this.storageState=r,this.ownsStorageState=n,this.applyStorageState(r)}setProps(e){let t={...this.pathProps,...e},n=Jn(t),r=e,i=`storageState`in e&&e.storageState!==void 0||r.paths!==void 0||r.shaderLayout!==void 0||r.rowIndexBase!==void 0,a=!n&&(r.colors!==void 0||r.widths!==void 0||r.timestamps!==void 0||r.viewOrigins!==void 0||r.color!==void 0||r.width!==void 0);if(this.pathProps=t,!i){if(a){Un(this.device,t,this.storageState),this.applyStorageState(this.storageState);let e=q(this.storageState);this.setBindings(K(t,e)),this.setNeedsRedraw(`Storage path row bindings updated`)}return}let o=n?t.storageState:Nn(this.device,t);this.ownsStorageState&&this.storageState.destroy(),this.storageState=o,this.ownsStorageState=!n,this.applyStorageState(o);let s=q(o),c=J(o);this.setAttributes({[W]:c.compactPathVertexData}),this.setBindings(K(t,s)),this.setInstanceCount(c.segmentCount),this.setNeedsRedraw(`Storage path state updated`)}draw(e,t){return t?this._withDrawParameters(e,t,()=>this.drawPathStorageModelBatches(e)):this.drawPathStorageModelBatches(e)}drawPathStorageModelBatches(e){let t=!0;for(let n of this.storageState.renderBatches){if(n.segmentCount===0)continue;let r=this.storageState.batches[n.rowBindingBatchIndex];if(!r)throw Error(`PathStorageModel render batch is missing its row-binding batch`);this.setAttributes({[W]:n.compactPathVertexData}),this.setBindings(K(this.pathProps,r)),this.setInstanceCount(n.segmentCount),t=super.draw(e)&&t}let n=q(this.storageState),r=J(this.storageState);return this.setAttributes({[W]:r.compactPathVertexData}),this.setBindings(K(this.pathProps,n)),this.setInstanceCount(this.storageState.segmentCount),t}destroy(){this.ownsStorageState&&this.storageState.destroy(),super.destroy()}applyStorageState(e){this.segmentCount=e.segmentCount,this.pathRangeBuildTimeMs=e.pathRangeBuildTimeMs,this.pathRangeByteLength=e.pathRangeByteLength,this.pathRecordByteStride=e.pathRecordByteStride,this.compactPathVertexByteLength=e.compactPathVertexByteLength,this.generatedRenderBufferByteLength=e.generatedRenderBufferByteLength,this.rowStorageByteLength=e.rowStorageByteLength,this.transientComputeInputByteLength=e.transientComputeInputByteLength,this.batches=e.batches,this.renderBatches=e.renderBatches,this.rowColorsBinding=e.rowColorsBinding,this.vertexColorsBinding=e.vertexColorsBinding,this.rowWidthsBinding=e.rowWidthsBinding,this.styleConfigBuffer=e.styleConfigBuffer,this.compactPathVertexData=e.compactPathVertexData}};function An(e){return jn(new Set(e.attributes.map(e=>e.name)))?`legacy`:`compact`}function jn(e){return e.has(ln)||e.has(un)||e.has(dn)}function Mn(e){return e===`legacy`?_n:gn}function Nn(e,t){if(e.type!==`webgpu`)throw Error(`createPathStorageState requires a WebGPU device`);let n=Yn(),r=Mn(An(t.shaderLayout??On)),i=r/Uint32Array.BYTES_PER_ELEMENT,a=Vt(t,G.gpuInputSchema),o=In(e,t),s=[...o.ownedResources],c=[],l=[],u=[],d=0,f=0,p=0,m=o.byteLength,h=0;for(let[n,g]of a.batches.entries()){let a=rn(e,{id:t.id},{valueOffsets:g.valueOffsets,recordOffsets:g.recordOffsets,batchRowIndexBase:g.batchRowIndexBase,rowCount:g.rowCount});c.push(a),f+=a.byteLength;let _=Ln(e,t,g,o),v=Oe({device:e,recordOffsets:g.recordOffsets,recordByteStride:r,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`PathStorageModel indexed generated path vertex data`});for(let r of v){let o=an(e,{id:t.id},{generatedBufferBatch:r,componentCount:g.componentCount,recordWordCount:i}),s=on(e,{id:t.id},r.recordCount,i);sn(e,{id:t.id},{pathValues:g.pathValuesBinding,pathRanges:a.pathRangesBuffer,expansionInput:o,generated:s,rowCount:r.rowEnd-r.rowStart,segmentCount:r.recordCount}),u.push({rowBindingBatchIndex:n,rowStart:r.rowStart,rowEnd:r.rowEnd,segmentCount:r.recordCount,compactPathVertexData:s.compactPathVertexData}),p+=s.byteLength,h+=o.byteLength,o.expansionConfigBuffer.destroy()}l.push({..._,batchRowIndexBase:g.batchRowIndexBase,rowCount:g.rowCount,segmentCount:g.segmentCount,pathValuesBinding:g.pathValuesBinding,pathRangesBinding:a.pathRangesBuffer,...g.timestampsBinding?{pathTimestampsBinding:g.timestampsBinding}:{},pathViewOriginsBinding:_.pathViewOriginsBinding}),s.push(..._.ownedResources),m+=_.ownedByteLength,d+=g.segmentCount}let g=q({batches:l}),_=J({renderBatches:u}),v=!1;return{segmentCount:d,pathRangeBuildTimeMs:Yn()-n,pathRangeByteLength:f,pathRecordByteStride:r,compactPathVertexByteLength:p,generatedRenderBufferByteLength:p,rowStorageByteLength:m,transientComputeInputByteLength:h,batches:l,renderBatches:u,ownedRowBindingResources:s,rowColorsBinding:g.rowColorsBinding,vertexColorsBinding:g.vertexColorsBinding,rowWidthsBinding:g.rowWidthsBinding,styleConfigBuffer:g.styleConfigBuffer,compactPathVertexData:_.compactPathVertexData,destroy:()=>{if(!v){v=!0,Kn(s),Kn(c);for(let e of u)e.compactPathVertexData.destroy()}}}}function Pn(e,t){let n=e.shaderLayout??On,r=q(t),i=J(t);return{...e,source:e.source??kn,shaderLayout:n,bindings:K(e,r),attributes:{...e.attributes||{},[W]:i.compactPathVertexData},bufferLayout:[...e.bufferLayout||[],Fn(n,t.pathRecordByteStride)],topology:e.topology??`line-list`,vertexCount:e.vertexCount??2,instanceCount:i.segmentCount}}function K(e,t){return{...e.bindings||{},pathValues:t.pathValuesBinding,[mn]:t.pathRangesBinding,[hn]:t.pathViewOriginsBinding,pathRowColors:t.rowColorsBinding,pathVertexColors:t.vertexColorsBinding,pathRowWidths:t.rowWidthsBinding,...t.pathTimestampsBinding?{pathTimestamps:t.pathTimestampsBinding}:{},pathStorageStyleConfig:t.styleConfigBuffer}}function Fn(e,t){let n=new Set(e.attributes.map(e=>e.name)),r=t===_n,i=[];if(n.has(cn)&&i.push({attribute:cn,format:`uint32`,byteOffset:0}),!r&&jn(n))throw Error(`PathStorageModel storageState uses compact path records, but the shader layout requests legacy segment neighbor attributes`);return r&&n.has(ln)&&i.push({attribute:ln,format:`uint32`,byteOffset:vn}),r&&n.has(un)&&i.push({attribute:un,format:`uint32`,byteOffset:yn}),r&&n.has(dn)&&i.push({attribute:dn,format:`uint32`,byteOffset:bn}),n.has(fn)&&i.push({attribute:fn,format:`uint32`,byteOffset:r?xn:Cn}),n.has(pn)&&i.push({attribute:pn,format:`uint32`,byteOffset:r?Sn:wn}),{name:W,stepMode:`instance`,byteStride:t,attributes:i}}function In(e,t){let n=t.id||`path-storage-model`,r=Rn(e,`${n}-default-row-colors`,`unorm8x4`,new Uint8Array(t.color??Tn)),i=Rn(e,`${n}-default-row-widths`,`float32`,new Float32Array([t.width??En])),a=Rn(e,`${n}-default-view-origins`,`float32x4`,new Float32Array(4));return{colorsBinding:zn(r),vertexColorsBinding:zn(r),widthsBinding:zn(i),viewOriginsBinding:zn(a),byteLength:Uint8Array.BYTES_PER_ELEMENT*4+Float32Array.BYTES_PER_ELEMENT+Float32Array.BYTES_PER_ELEMENT*4,ownedResources:[r,i,a]}}function Ln(e,t,n,r){let i=Hn(t,n.batchRowIndexBase,n.componentCount),a=new O(e,{id:`${t.id||`path-storage-model`}-style-config-${n.batchRowIndexBase}`,usage:A.UNIFORM|A.COPY_DST|A.COPY_SRC,data:i});return{pathViewOriginsBinding:n.viewOriginsBinding??r.viewOriginsBinding,rowColorsBinding:t.colors&&Bn(t.colors)&&n.colorsBinding?n.colorsBinding:r.colorsBinding,vertexColorsBinding:t.colors&&Vn(t.colors)&&n.colorsBinding?n.colorsBinding:r.vertexColorsBinding,rowWidthsBinding:n.widthsBinding??r.widthsBinding,styleConfigBuffer:a,ownedResources:[a],ownedByteLength:i.byteLength}}function Rn(e,t,n,r){return new k({type:`buffer`,name:t,buffer:e.createBuffer({id:t,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:r}),format:n,length:1,ownsBuffer:!0})}function zn(e){let[t,...n]=e.data;if(!t||n.length>0)throw Error(`Storage path vector "${e.name}" requires exactly one GPUData chunk`);let r=t.buffer;return r instanceof O?r.buffer:r}function Bn(e){return e.format===`unorm8x4`}function Vn(e){return e.format===`vertex-list<unorm8x4>`}function Hn(e,t,n){let r=new ArrayBuffer(48),i=new Float32Array(r),a=new Uint32Array(r),o=e.color??Tn;return i[0]=o[0]/255,i[1]=o[1]/255,i[2]=o[2]/255,i[3]=o[3]/255,i[4]=e.width??En,a[5]=e.colors&&Bn(e.colors)?1:0,a[6]=+!!e.widths,a[7]=t,a[8]=n,a[9]=+!!e.viewOrigins,a[10]=e.colors&&Vn(e.colors)?1:0,a}function Un(e,t,n){let r=Vt(t,G.gpuInputSchema);Wn(n,r.batches);let i=[],a=In(e,t);i.push(...a.ownedResources);let o=a.byteLength,s=r.batches.map((r,s)=>{let c=n.batches[s],l=Ln(e,t,r,a);return i.push(...l.ownedResources),o+=l.ownedByteLength,{...l,batchRowIndexBase:c.batchRowIndexBase,rowCount:c.rowCount,segmentCount:c.segmentCount,pathValuesBinding:c.pathValuesBinding,pathRangesBinding:c.pathRangesBinding,...r.timestampsBinding?{pathTimestampsBinding:r.timestampsBinding}:{},pathViewOriginsBinding:l.pathViewOriginsBinding}});qn(n.ownedRowBindingResources,i),n.batches=s,n.rowStorageByteLength=o,Gn(n)}function Wn(e,t){if(t.length!==e.batches.length)throw Error(`PathStorageModel row-binding updates must preserve path batch count`);for(let[n,r]of t.entries()){let t=e.batches[n];if(!t||t.batchRowIndexBase!==r.batchRowIndexBase||t.rowCount!==r.rowCount||t.segmentCount!==r.segmentCount)throw Error(`PathStorageModel row-binding updates must preserve path batch rows`)}}function Gn(e){let t=q(e),n=J(e);e.rowColorsBinding=t.rowColorsBinding,e.vertexColorsBinding=t.vertexColorsBinding,e.rowWidthsBinding=t.rowWidthsBinding,e.styleConfigBuffer=t.styleConfigBuffer,e.compactPathVertexData=n.compactPathVertexData}function Kn(e){for(let t of e)t.destroy()}function qn(e,t){Kn(e),e.splice(0,e.length,...t)}function q(e){let t=e.batches[0];if(!t)throw Error(`PathStorageState requires at least one row-binding batch`);return t}function J(e){let t=e.renderBatches[0];if(!t)throw Error(`PathStorageState requires at least one render batch`);return t}function Jn(e){return`storageState`in e&&e.storageState!==void 0}function Yn(){return typeof performance>`u`?Date.now():performance.now()}var Xn=[{columnName:`paths`,kind:`positions`,required:!0,formats:[`vertex-list<float32x2>`,`vertex-list<float32x3>`,`vertex-list<float32x4>`]},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`widths`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`timestamps`,kind:`time`,required:!0,formats:[`vertex-list<float32>`]},{columnName:`viewOrigins`,kind:`positions`,required:!1,formats:[`float32x4`],internal:!0}],Zn=`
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
`,Qn=class e extends G{static gpuInputSchema=Xn;tripProps;tripConfigBuffer;constructor(t,n){$n(n)&&ye(`PathTripsStorageModel`,e.gpuInputSchema,{paths:n.paths,colors:n.colors,widths:n.widths,timestamps:n.timestamps,viewOrigins:n.viewOrigins});let r=er(t,n);super(t,{...n,source:n.source??Zn,bindings:{...n.bindings||{},tripPathConfig:r}}),this.tripProps=n,this.tripConfigBuffer=r}setProps(e){let t={...this.tripProps,...e};(e.currentTime!==void 0||e.trailLength!==void 0||e.fadeTrail!==void 0)&&this.tripConfigBuffer.write(tr(t)),this.tripProps=t,super.setProps({...e,bindings:{...e.bindings||this.tripProps.bindings||{},tripPathConfig:this.tripConfigBuffer}})}destroy(){this.tripConfigBuffer.destroy(),super.destroy()}};function $n(e){return`paths`in e}function er(e,t){return new O(e,{id:`${t.id||`path-trips-storage-model`}-trip-config`,usage:A.UNIFORM|A.COPY_DST|A.COPY_SRC,data:tr(t)})}function tr(e){let t=new ArrayBuffer(16),n=new Float32Array(t),r=new Uint32Array(t);return n[0]=e.currentTime,n[1]=e.trailLength,r[2]=e.fadeTrail===!1?0:1,r}var nr=`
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
`,rr={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathRanges`,type:`read-only-storage`,group:0,location:1},{name:`closedFlags`,type:`read-only-storage`,group:0,location:2},{name:`pathClosureConfig`,type:`uniform`,group:0,location:3},{name:`needsInjection`,type:`storage`,group:0,location:4}],attributes:[]},ir=`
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
`,ar={bindings:[{name:`pathValues`,type:`read-only-storage`,group:0,location:0},{name:`pathScatterRanges`,type:`read-only-storage`,group:0,location:1},{name:`pathScatterConfig`,type:`uniform`,group:0,location:2},{name:`outputPathValues`,type:`storage`,group:0,location:3}],attributes:[]};async function or(e,t){let n=sr(t),r=Ar(t.paths),i=lr(t.paths,t.closed);if(e.type!==`webgpu`)return wr(e,t,i,n);let a=await Promise.all(i.map((r,i)=>fr(e,t,r,i,n)));return new k({type:`data`,name:t.paths.name,dataType:r,format:t.paths.format,data:a,stride:t.paths.stride,byteStride:t.paths.byteStride,rowByteLength:t.paths.rowByteLength,ownsData:!0})}function sr(e){if(cr(Ar(e.paths)),!(e.closed.type instanceof Ne))throw Error(`closeArrowPaths closed flags must be Vector<Bool>`);if(e.closed.length!==e.paths.length)throw Error(`closeArrowPaths closed flag rows must match path rows (${e.closed.length} !== ${e.paths.length})`);if(e.closed.data.some(e=>e.nullCount>0))throw Error(`closeArrowPaths closed flags cannot contain null rows`);if(!Number.isFinite(e.epsilon)||e.epsilon<0)throw Error(`closeArrowPaths epsilon must be a finite non-negative number`);return Math.fround(e.epsilon)}function cr(e){if(!b(e)||!M.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<1||e.children[0].type.listSize>4||!(e.children[0].type.children[0]?.type instanceof I))throw Error(`closeArrowPaths paths must be GPUVector<List<FixedSizeList<Float32>[1..4]>>`)}function lr(e,t){let n=ur(t),r=[],i=0;for(let t of e.data){if(!t.valueOffsets||t.valueByteLength===void 0)throw Error(`closeArrowPaths paths require copied variable-length Arrow offset metadata`);dr(t.valueOffsets,t.length),r.push({pathData:t,valueOffsets:t.valueOffsets,valueByteLength:t.valueByteLength,closedFlags:n.subarray(i,i+t.length),rowIndexBase:i}),i+=t.length}return r}function ur(e){let t=new Uint32Array(e.length);for(let n=0;n<e.length;n++)t[n]=+!!e.get(n);return t}function dr(e,t){if(e.length!==t+1)throw Error(`closeArrowPaths path offsets must contain one trailing entry per path chunk`);let n=e[0]??0;if(n!==0)throw Error(`closeArrowPaths path offsets must be normalized to start at zero`);for(let t=1;t<e.length;t++){let r=e[t]??n;if(r<n)throw Error(`closeArrowPaths path offsets must be monotonically non-decreasing`);n=r}}async function fr(e,t,n,r,i){let a=Ar(t.paths),o=kr(a),s=pr(e,t,n,r,o,i),c;try{mr(e,t,n,s),c=await hr(s.needsInjectionBuffer,n.pathData.length)}finally{s.pathRangesBuffer.destroy(),s.closedFlagsBuffer.destroy(),s.pathClosureConfigBuffer.destroy(),s.needsInjectionBuffer.destroy()}let l=Sr(n.valueOffsets,c,n.pathData.length),u=gr(e,t,n,r,o,l,c);try{_r(e,t,n,u)}finally{u.pathScatterRangesBuffer.destroy(),u.pathScatterConfigBuffer.destroy()}let d=(l[l.length-1]??0)*o*Float32Array.BYTES_PER_ELEMENT;return new De({buffer:u.outputPathValuesBuffer,dataType:a,format:n.pathData.format,length:n.pathData.length,stride:n.pathData.stride,byteStride:n.pathData.byteStride,rowByteLength:n.pathData.rowByteLength,readbackMetadata:Cr(l,d),valueOffsets:l,valueByteLength:d})}function pr(e,t,n,r,i,a){let o=n.pathData.length,s=new Uint32Array(Math.max(o,1)*2);for(let e=0;e<o;e++){let t=e*2,r=n.valueOffsets[e]??0,i=n.valueOffsets[e+1]??r;s[t]=r,s[t+1]=Math.max(r,i)}let c=br(a,o,i),l=t.id||`closed-arrow-paths`;return{pathRangesBuffer:e.createBuffer({id:`${l}-ranges-${r}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:s}),closedFlagsBuffer:e.createBuffer({id:`${l}-closed-flags-${r}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:xr(n.closedFlags)}),pathClosureConfigBuffer:new O(e,{id:`${l}-closure-config-${r}`,usage:A.UNIFORM|A.COPY_DST|A.COPY_SRC,data:c}),needsInjectionBuffer:e.createBuffer({id:`${l}-needs-injection-${r}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:new Uint32Array(Math.max(o,1))})}}function mr(e,t,n,r){let i={pathValues:vr(n),pathRanges:r.pathRangesBuffer,closedFlags:r.closedFlagsBuffer,pathClosureConfig:r.pathClosureConfigBuffer.buffer,needsInjection:r.needsInjectionBuffer},a=re(e,{id:`${t.id||`closed-arrow-paths`}-classify`,source:nr,shaderLayout:rr});if(n.pathData.length>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.pathData.length/64),bindings:i}),t.end(),e.submit()}a.destroy()}async function hr(e,t){if(t===0)return new Uint32Array;let n=await e.readAsync(0,t*Uint32Array.BYTES_PER_ELEMENT);return new Uint32Array(n.buffer,n.byteOffset,t).slice()}function gr(e,t,n,r,i,a,o){let s=n.pathData.length,c=new Uint32Array(Math.max(s,1)*4);for(let e=0;e<s;e++){let t=e*4,r=n.valueOffsets[e]??0,i=n.valueOffsets[e+1]??r;c[t]=r,c[t+1]=Math.max(r,i),c[t+2]=a[e]??0,c[t+3]=o[e]??0}let l=(a[a.length-1]??0)*i*Float32Array.BYTES_PER_ELEMENT,u=t.id||`closed-arrow-paths`;return{pathScatterRangesBuffer:e.createBuffer({id:`${u}-scatter-ranges-${r}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:c}),pathScatterConfigBuffer:new O(e,{id:`${u}-scatter-config-${r}`,usage:A.UNIFORM|A.COPY_DST|A.COPY_SRC,data:new Uint32Array([s,i,0,0])}),outputPathValuesBuffer:new O(e,{id:`${u}-closed-values-${r}`,usage:A.VERTEX|A.STORAGE|A.COPY_DST|A.COPY_SRC,byteLength:Math.max(l,Float32Array.BYTES_PER_ELEMENT)})}}function _r(e,t,n,r){let i={pathValues:vr(n),pathScatterRanges:r.pathScatterRangesBuffer,pathScatterConfig:r.pathScatterConfigBuffer.buffer,outputPathValues:r.outputPathValuesBuffer.buffer},a=re(e,{id:`${t.id||`closed-arrow-paths`}-scatter`,source:ir,shaderLayout:ar});if(n.pathData.length>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.pathData.length/64),bindings:i}),t.end(),e.submit()}a.destroy()}function vr(e){return{buffer:yr(e.pathData),offset:e.pathData.byteOffset,...e.valueByteLength>0?{size:e.valueByteLength}:{}}}function yr(e){return e.buffer instanceof O?e.buffer.buffer:e.buffer}function br(e,t,n){let r=new ArrayBuffer(16),i=new Float32Array(r),a=new Uint32Array(r);return i[0]=e,a[1]=t,a[2]=n,a}function xr(e){return e.length>0?e:new Uint32Array(1)}function Sr(e,t,n){let r=new Int32Array(n+1);for(let i=0;i<n;i++){let n=e[i]??0,a=e[i+1]??n,o=Math.max(0,a-n);r[i+1]=r[i]+o+ +!!t[i]}return r}function Cr(e,t){return{kind:`variable-length-attribute`,valueOffsets:e,nullCount:0,valueByteLength:t}}async function wr(e,t,n,r){let i=await we(t.paths),a=kr(Ar(t.paths)),o=i.data.map((e,t)=>Tr(e,n[t],a,r)),s=new L(o);return t.paths.format?E(e,s,{name:t.paths.name,format:t.paths.format,...t.id?{id:`${t.id}-cpu-closed-paths`}:{}}):E(e,s,{name:t.paths.name,...t.id?{id:`${t.id}-cpu-closed-paths`}:{}})}function Tr(e,t,n,r){if(!t)throw Error(`closeArrowPaths CPU fallback requires path chunk metadata`);let i=_e(e),a=Er(i,t.valueOffsets,t.closedFlags,n,r,e.length),o=Sr(t.valueOffsets,a,e.length),s=Dr(i,t.valueOffsets,o,a,n,e.length);return Or(e.type,o,s)}function Er(e,t,n,r,i,a){let o=new Uint32Array(a);for(let s=0;s<a;s++){if(!n[s])continue;let a=t[s]??0,c=t[s+1]??a,l=Math.max(0,c-a);if(l<=1)continue;let u=a+l-1;for(let t=0;t<r;t++){let n=e[a*r+t]??0,c=e[u*r+t]??0;if(!(Math.abs(n-c)<=i)){o[s]=1;break}}}return o}function Dr(e,t,n,r,i,a){let o=n[n.length-1]??0,s=new Float32Array(o*i);for(let o=0;o<a;o++){let a=t[o]??0,c=t[o+1]??a,l=n[o]??0,u=Math.max(0,c-a),d=a*i,f=c*i;if(s.set(e.subarray(d,f),l*i),r[o]&&u>0){let t=e.subarray(d,d+i);s.set(t,(l+u)*i)}}return s}function Or(e,t,n){let r=e.children[0].type,i=new V(new I,0,n.length,0,{[P.DATA]:n}),a=new V(r,0,r.listSize===0?0:n.length/r.listSize,0,{},[i]);return new V(e,0,t.length-1,0,{[P.OFFSET]:t},[a])}function kr(e){let t=e.children[0]?.type;if(!t||!M.isFixedSizeList(t))throw Error(`closeArrowPaths paths require FixedSizeList coordinate elements`);return t.listSize}function Ar(e){return ie(e)}function jr(e,t){if(!t)return j(new I,4,e);let n=[],r=0;for(let i of t){let t=r+i;n.push(j(new I,4,e.slice(r*4,t*4)).data[0]),r=t}if(r*4!==e.length)throw Error(`Arrow path view-origin chunk rows must cover every source row`);return new L(n)}function Mr(e,t){let n=0;for(let r of e.data){let e=n+r.length;r.buffer.write(t.subarray(n*4,e*4),r.byteOffset),n=e}if(n*4!==t.length)throw Error(`Arrow path view-origin GPU chunks must cover every source row`)}function Nr(e,t,n){if(n.length<16)throw Error(`convertArrowPathToGPUVectors updateViewOrigins requires a 4x4 modelViewMatrix`);for(let r=0;r<t.length/4;r++){let i=r*4,a=t[i]??0,o=t[i+1]??0,s=t[i+2]??0;e[i]=(n[0]??0)*a+(n[4]??0)*o+(n[8]??0)*s+(n[12]??0),e[i+1]=(n[1]??0)*a+(n[5]??0)*o+(n[9]??0)*s+(n[13]??0),e[i+2]=(n[2]??0)*a+(n[6]??0)*o+(n[10]??0)*s+(n[14]??0),e[i+3]=t[i+3]??0}}var Y=`segmentStartPositions`,X=`segmentEndPositions`,Pr=`segmentPreviousPositions`,Fr=`segmentNextPositions`,Ir=`segmentStartColors`,Lr=`segmentEndColors`,Rr=`segmentFlags`,zr=`rowIndices`,Br=`pathViewOrigins`,Vr=1,Hr=2,Ur=4,Wr=Float32Array.BYTES_PER_ELEMENT*16+Uint32Array.BYTES_PER_ELEMENT*4,Gr=Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),Kr={attributes:[{name:Y,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:X,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:Ir,location:2,type:`u32`,stepMode:`instance`},{name:Lr,location:3,type:`u32`,stepMode:`instance`},{name:Br,location:4,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]};function qr(e){if(e.rowTable.schema.fields.length>0&&e.rowTable.numRows!==e.paths.length)throw Error(`PathAttributeModel requires rowTable rows to match path rows`);Z(e.rowTable,Y),Z(e.rowTable,X),Z(e.rowTable,Pr),Z(e.rowTable,Fr),Z(e.rowTable,Ir),Z(e.rowTable,Lr),Z(e.rowTable,Rr),Z(e.rowTable,zr),Z(e.rowTable,Br);let t=Fi(),n=ni(e.rowTable),r=ri(e.paths,e.viewOrigins,n),i=Ai(r.startIndices,e.rowIndexBase),a=Ai(r.startIndices),o=[],s={};for(let t of e.rowTable.schema.fields){let n=e.rowTable.getChild(t.name);n&&ae(n.type)&&(o.push(t),s[t.name]=ee(n,a))}o.push(ji(Y,4)),o.push(ji(X,4)),o.push(ji(Pr,4)),o.push(ji(Fr,4)),o.push(new z(Rr,new Me,!1)),o.push(new z(zr,new Me,!1)),s[Y]=j(new I,4,r.segmentStartPositions),s[X]=j(new I,4,r.segmentEndPositions),s[Pr]=j(new I,4,r.segmentPreviousPositions),s[Fr]=j(new I,4,r.segmentNextPositions),s[Rr]=Mi(new Me,r.segmentFlags),s[zr]=Mi(new Me,i);let c=Fi()-t,l=Ni(s);return{table:new B(new Ie(o,e.rowTable.schema.metadata),s),segmentLayout:r,segmentAttributeBuildTimeMs:c,attributeByteLength:l}}function Jr(e,t){let n=qr({rowTable:t.rowTable,paths:t.paths,viewOrigins:t.viewOrigins,rowIndexBase:t.rowIndexBase}),r=Oe({device:e,recordOffsets:n.segmentLayout.startIndices,recordByteStride:Wr,resourceLabel:`PathAttributeModel expanded path vertex data`}),i=r.map(r=>Oi(e,{id:t.id},{segmentTable:n,generatedBufferBatch:r})),a=r.map(r=>ki(e,{id:t.id},n,r)),o=i[0],s=a[0];if(!o||!s)throw Error(`PathAttributeModel requires at least one generated path render batch`);let c=r.map((e,t)=>({rowStart:e.rowStart,rowEnd:e.rowEnd,segmentCount:e.recordCount,expandedPathVertexData:i[t].buffer,pathViewOriginData:a[t].buffer})),l=!1;return{segmentTable:n,segmentLayout:n.segmentLayout,expandedPathVertexData:o.buffer,pathViewOriginData:s.buffer,renderBatches:c,generatedBufferBatches:r,destroy:()=>{l||(l=!0,Pi(c))}}}function Yr(e,t){if(!t.pathState)throw Error(`makePathAttributeModelProps requires pathState prepared by convertArrowPathToGPUVectors()`);let{allowWebGLOnlyFormats:n,...r}=t,i=t.shaderLayout??Kr;return{...r,shaderLayout:i,ownsTable:!0,table:ke(e,Di(t.pathState.segmentTable.table,t.pathState.generatedBufferBatches),{shaderLayout:i,allowWebGLOnlyFormats:n})}}async function Xr(e,t,n={}){Zr(t),Qr(t);let r=n.id||`arrow-path-model`,i=mi(t.paths),a=i.sourceOrigins,o=i.paths.data.map(e=>e.length),s=si(i.paths.type),c=E(e,i.paths,{name:`paths`,id:`${r}-paths`,format:s}),l=i.paths;if(t.closed){let i=await or(e,{paths:c,closed:t.closed,epsilon:n.closeEpsilon??0,id:`${r}-closed`});c.destroy(),c=i,l=await we(c)}let u=t.colors?E(e,t.colors,{name:`colors`,id:`${r}-colors`,format:ci(t.colors.type),preserveDataChunks:!0}):void 0,d=t.widths?E(e,t.widths,{name:`widths`,id:`${r}-widths`,format:`float32`,preserveDataChunks:!0}):void 0,f=new Float32Array(t.paths.length*4),p=a?jr(f,o):void 0,m=a?E(e,p,{name:Br,id:`${r}-view-origins`,format:`float32x4`,preserveDataChunks:!0}):void 0;a&&(Nr(f,a,Gr),Mr(m,f));let h={};t.colors&&(h.colors=t.colors),t.widths&&(h.widths=t.widths);let g=Jr(e,{id:r,rowTable:new B(h),paths:l,viewOrigins:p,rowIndexBase:n.rowIndexBase}),_=!1,v=({modelViewMatrix:e})=>{a&&m&&(Nr(f,a,e),Mr(m,f),_i(g,f))};return{id:r,paths:c,...u?{colors:u}:{},...d?{widths:d}:{},...m?{viewOrigins:m}:{},pathState:g,...a?{sourceOrigins:a}:{},updateViewOrigins:v,destroy:()=>{_||(_=!0,g.destroy(),c.destroy(),u?.destroy(),d?.destroy(),m?.destroy())}}}function Zr(e){if(ei(e.paths.type,`paths`),e.colors&&!oi(e.colors.type))throw Error(`convertArrowPathToGPUVectors colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.widths&&!(e.widths.type instanceof I))throw Error(`convertArrowPathToGPUVectors widths must be Vector<Float32>`);if(e.closed&&!(e.closed.type instanceof Ne))throw Error(`convertArrowPathToGPUVectors closed flags must be Vector<Bool>`)}function Qr(e){let t=[[`colors`,e.colors],[`widths`,e.widths],[`closed`,e.closed],[`timestamps`,e.timestamps]];for(let[n,r]of t)if(r&&r.length!==e.paths.length)throw Error(`convertArrowPathToGPUVectors ${n} rows must match paths rows (${r.length} !== ${e.paths.length})`);e.colors&&ai(e.colors.type)&&ui(e.paths,e.colors)}function $r(e,t){if(!b(e)||!M.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(e.children[0].type.children[0]?.type instanceof I))throw Error(`PathAttributeModel ${t} must be GPUVector<List<FixedSizeList<Float32>[2..4]>>`)}function ei(e,t){let n=ti(e);if(!b(e)||!M.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(n instanceof I)&&!(n instanceof F))throw Error(`convertArrowPathToGPUVectors ${t} must be Vector<List<FixedSizeList<Float32|Float64>[2..4]>>`)}function ti(e){let t=e.children[0]?.type;return M.isFixedSizeList(t)?t.children[0]?.type:void 0}function ni(e){let t=e.getChild(`colors`);if(t)return oi(t.type)?t:void 0}function ri(e,t,n){$r(e.type,`paths`),t&&fi(t,e.length),n&&li(n,e);let r=pi(e.type),i=[0];for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`PathAttributeModel source path chunks require Arrow list offsets`);for(let n=0;n<t.length;n++){let t=e[n]??0,r=e[n+1]??t,a=Math.max(0,r-t-1);i.push((i[i.length-1]??0)+a)}}let a=i[i.length-1]??0,o=new Float32Array(a*4),s=new Float32Array(a*4),c=new Float32Array(a*4),l=new Float32Array(a*4),u=new Float32Array(a*4),d=new Uint32Array(a),f=new Uint32Array(a),p=new Uint32Array(a);f.fill(0xffffffff),p.fill(0xffffffff);let m=yi(t),h=bi(n),g=0,_=0;for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`PathAttributeModel source path chunks require Arrow list offsets`);let n=_e(t),a=e[0]??0;for(let v=0;v<t.length;v++){let t=(e[v]??a)-a,y=(e[v+1]??t)-a,b=Math.max(0,y-t),x=Math.max(0,b-1),S=vi(n,r,t,b);xi(u,i[_]??g,x,m,_),Ci(f,p,i[_]??g,x,h,_);for(let e=0;e<x;e++){let i=t+e,a=i+1,u=e===0?S?y-2:i:i-1,f=e===x-1?S?t+1:a:a+1;Ei(o,g,n,i,r),Ei(s,g,n,a,r),Ei(c,g,n,u,r),Ei(l,g,n,f,r);let p=S?Ur:0;e===0&&(p|=Vr),e===x-1&&(p|=Hr),d[g]=p,g++}_++}}return{startIndices:i,segmentCount:a,segmentStartPositions:o,segmentEndPositions:s,segmentPreviousPositions:c,segmentNextPositions:l,segmentViewOrigins:u,segmentFlags:d,segmentStartColors:f,segmentEndColors:p}}function ii(e){return M.isFixedSizeList(e)&&e.listSize===4&&e.children[0]?.type instanceof Le}function ai(e){return M.isList(e)&&ii(e.children[0]?.type)}function oi(e){return ii(e)||ai(e)}function si(e){switch(pi(e)){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`PathAttributeModel paths require 2, 3, or 4 coordinate components`)}}function ci(e){return ai(e)?`vertex-list<unorm8x4>`:`unorm8x4`}function li(e,t){if(!oi(e.type))throw Error(`PathAttributeModel colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.length!==t.length)throw Error(`PathAttributeModel color rows must match path rows (${e.length} !== ${t.length})`);ai(e.type)&&ui(t,e)}function ui(e,t){if(e.data.length!==t.data.length)throw Error(`PathAttributeModel vertex color batch count must match path batch count`);for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!di(r,i))throw Error(`PathAttributeModel vertex colors must align with path vertex offsets`)}}function di(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function fi(e,t){if(!M.isFixedSizeList(e.type)||e.type.listSize!==4||!(e.type.children[0]?.type instanceof I))throw Error(`PathAttributeModel view origins must be Vector<FixedSizeList<Float32>[4]>`);if(e.length!==t)throw Error(`PathAttributeModel view origin rows must match path rows (${e.length} !== ${t})`)}function pi(e){let t=e.children[0]?.type;if(!t||!M.isFixedSizeList(t))throw Error(`PathAttributeModel paths require FixedSizeList coordinate elements`);return t.listSize}function mi(e){let t=ti(e.type);if(t instanceof I)return{paths:e};if(!(t instanceof F))throw Error(`convertArrowPathToGPUVectors paths must contain Float32 or Float64 coordinates`);let n=pi(e.type),r=hi(n),i=new Float64Array(e.length*4),a=[],o=0;for(let t of e.data){let e=t.valueOffsets;if(!e)throw Error(`convertArrowPathToGPUVectors Float64 paths require Arrow list offsets`);let s=_e(t),c=e[0]??0,l=new Int32Array(e.length),u=new Float32Array(s.length);for(let t=0;t<e.length;t++)l[t]=(e[t]??c)-c;for(let r=0;r<t.length;r++){let t=o+r,a=(e[r]??c)-c,l=(e[r+1]??c)-c,d=Math.max(0,l-a),f=0,p=0,m=0,h=0;if(d>0){let e=a*n;f=s[e]??0,p=s[e+1]??0,n>2&&(m=s[e+2]??0),n>3&&(h=s[e+3]??0)}let g=t*4;i[g]=f,i[g+1]=p,i[g+2]=m,i[g+3]=h;for(let e=a;e<l;e++){let t=e*n;u[t]=(s[t]??0)-f,u[t+1]=(s[t+1]??0)-p,n>2&&(u[t+2]=(s[t+2]??0)-m),n>3&&(u[t+3]=(s[t+3]??0)-h)}}a.push(gi(r,l,u)),o+=t.length}return{paths:new L(a),sourceOrigins:i}}function hi(e){let t=new N(e,new z(`values`,new I,!1));return new R(new z(`coordinates`,t,!1))}function gi(e,t,n){let r=e.children[0].type,i=new V(new I,0,n.length,0,{[P.DATA]:n}),a=new V(r,0,r.listSize===0?0:n.length/r.listSize,0,{},[i]);return new V(e,0,t.length-1,0,{[P.OFFSET]:t},[a])}function _i(e,t){let{segmentLayout:n}=e.segmentTable;for(let e=0;e<n.startIndices.length-1;e++){let r=n.startIndices[e]??0,i=n.startIndices[e+1]??r,a=e*4;for(let e=r;e<i;e++)n.segmentViewOrigins.set(t.subarray(a,a+4),e*4)}for(let[t,r]of e.generatedBufferBatches.entries()){let i=e.renderBatches[t];if(!i)continue;let a=new Float32Array(Math.max(r.recordCount*4,4));a.set(n.segmentViewOrigins.subarray(r.recordStart*4,r.recordEnd*4)),i.pathViewOriginData.write(a)}}function vi(e,t,n,r){if(r<3)return!1;let i=n*t,a=(n+r-1)*t;for(let n=0;n<t;n++)if(e[i+n]!==e[a+n])return!1;return!0}function yi(e){if(!e)return;let t=[],n=0;for(let r of e.data){let e=n+r.length;t.push({rowStart:n,rowEnd:e,values:C(r)}),n=e}return{chunks:t,currentChunkIndex:0}}function bi(e){if(!e)return;let t=[],n=0;for(let r of e.data){let e=n+r.length;if(ai(r.type)){let i=r.valueOffsets;if(!i)throw Error(`PathAttributeModel vertex colors require Arrow list offsets`);t.push({kind:`vertex`,rowStart:n,rowEnd:e,valueOffsets:i,values:_e(r)})}else t.push({kind:`row`,rowStart:n,rowEnd:e,values:C(r)});n=e}return{chunks:t,currentChunkIndex:0}}function xi(e,t,n,r,i){if(!r||n===0)return;let a=Si(r,i),o=(i-a.rowStart)*4,s=a.values,c=s[o]??0,l=s[o+1]??0,u=s[o+2]??0,d=s[o+3]??0;for(let r=0;r<n;r++){let n=(t+r)*4;e[n]=c,e[n+1]=l,e[n+2]=u,e[n+3]=d}}function Si(e,t){let n=e.chunks[e.currentChunkIndex];for(;n&&t>=n.rowEnd;)e.currentChunkIndex++,n=e.chunks[e.currentChunkIndex];if(n&&t>=n.rowStart&&t<n.rowEnd)return n;throw Error(`PathAttributeModel view origin row ${t} is missing`)}function Ci(e,t,n,r,i,a){if(!i||r===0)return;let o=wi(i,a),s=a-o.rowStart;if(o.kind===`row`){let i=s*4,a=Ti(o.values,i);e.fill(a,n,n+r),t.fill(a,n,n+r);return}let c=o.valueOffsets[0]??0,l=(o.valueOffsets[s]??c)-c;if((o.valueOffsets[s+1]??l)-c-l<r+1)throw Error(`PathAttributeModel vertex colors must provide one color per path vertex`);for(let i=0;i<r;i++){let r=n+i;e[r]=Ti(o.values,(l+i)*4),t[r]=Ti(o.values,(l+i+1)*4)}}function wi(e,t){let n=e.chunks[e.currentChunkIndex];for(;n&&t>=n.rowEnd;)e.currentChunkIndex++,n=e.chunks[e.currentChunkIndex];if(n&&t>=n.rowStart&&t<n.rowEnd)return n;throw Error(`PathAttributeModel color row ${t} is missing`)}function Ti(e,t){return((e[t]??255)|(e[t+1]??255)<<8|(e[t+2]??255)<<16|(e[t+3]??255)<<24)>>>0}function Ei(e,t,n,r,i){let a=t*4,o=r*i;for(let t=0;t<i;t++)e[a+t]=n[o+t]??0}function Di(e,t){let n=new Set([Y,X,Pr,Fr,Ir,Lr,Rr,zr]),r=[],i={};for(let t of e.schema.fields){if(n.has(t.name))continue;let a=e.getChild(t.name);a&&(r.push(t),i[t.name]=a)}let a=new B(new Ie(r,new Map(e.schema.metadata)),i);if(!t||t.length<=1||r.length===0)return a;let o=t.flatMap(e=>a.slice(e.recordStart,e.recordEnd).batches);return new B(a.schema,o)}function Oi(e,t,{segmentTable:n,generatedBufferBatch:r}){let{segmentLayout:i}=n,a=r.byteLength,o=new ArrayBuffer(Math.max(a,Wr)),s=new Float32Array(o),c=new Uint32Array(o),l=Ai(i.startIndices);for(let e=r.recordStart;e<r.recordEnd;e++){let t=e-r.recordStart,n=t*Wr/Float32Array.BYTES_PER_ELEMENT,a=t*Wr/Uint32Array.BYTES_PER_ELEMENT,o=e*4;s.set(i.segmentStartPositions.subarray(o,o+4),n),s.set(i.segmentEndPositions.subarray(o,o+4),n+4),s.set(i.segmentPreviousPositions.subarray(o,o+4),n+8),s.set(i.segmentNextPositions.subarray(o,o+4),n+12),c[a+16]=i.segmentFlags[e],c[a+17]=l[e],c[a+18]=i.segmentStartColors[e],c[a+19]=i.segmentEndColors[e]}return{buffer:e.createBuffer({id:`${t.id||`arrow-path-model`}-expanded-path-vertex-data-${r.rowStart}`,usage:A.VERTEX|A.COPY_DST|A.COPY_SRC,data:new Uint8Array(o,0,Math.max(a,Wr))}),byteLength:a}}function ki(e,t,n,r){let i=Float32Array.BYTES_PER_ELEMENT*4,a=r.recordCount*i,o=new Float32Array(Math.max(r.recordCount*4,4)),s=r.recordStart*4,c=r.recordEnd*4;return o.set(n.segmentLayout.segmentViewOrigins.subarray(s,c)),{buffer:e.createBuffer({id:`${t.id||`arrow-path-model`}-path-view-origin-data-${r.rowStart}`,usage:A.VERTEX|A.COPY_DST|A.COPY_SRC,data:o}),byteLength:a}}function Ai(e,t=0){let n=e[e.length-1]??0,r=new Uint32Array(n);for(let n=0;n<e.length-1;n++)r.fill(t+n,e[n],e[n+1]);return r}function Z(e,t){if(e.getChild(t))throw Error(`PathAttributeModel rowTable column "${t}" is reserved`)}function ji(e,t){return new z(e,new N(t,new z(`value`,new I,!1)),!1)}function Mi(e,t){return ze(Fe({type:e,length:t.length,data:t}))}function Ni(e){let t=0;for(let n of Object.values(e))ae(n.type)&&(t+=T(n).byteLength);return t}function Pi(e){let t=new Set(e.flatMap(e=>[e.expandedPathVertexData,e.pathViewOriginData]));for(let e of t)e.destroy()}function Fi(){return typeof performance>`u`?Date.now():performance.now()}var Ii=`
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
`,Li={bindings:[{name:`sourcePathValues`,type:`read-only-storage`,group:0,location:0},{name:`sourcePathValueOffsets`,type:`read-only-storage`,group:0,location:1},{name:`pathDeltaConfig`,type:`read-only-storage`,group:0,location:2},{name:`pathDeltaValues`,type:`storage`,group:0,location:3}],attributes:[]};async function Ri(e,t,n={}){if(e.type!==`webgpu`)throw Error(`convertArrowPathFloat64ToGPUVector requires a WebGPU device`);let r=Bi(t.type),i=Hi(r),a=Vi(r),o=[],s=new Float64Array(t.length*4),c=[],l=0;for(let[u,d]of t.data.entries()){let t=_e(d),f=Ui(d);Wi(s,l,t,f,r);let p=new O(e,{id:`${n.id||`arrow-path-storage-model`}-source-path-values-${u}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,...t.length>0?{data:t}:{byteLength:Float64Array.BYTES_PER_ELEMENT}}),m=e.createBuffer({id:`${n.id||`arrow-path-storage-model`}-source-path-value-offsets-${u}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:new Uint32Array(f)}),h=e.createBuffer({id:`${n.id||`arrow-path-storage-model`}-path-delta-config-${u}`,usage:A.STORAGE|A.COPY_DST|A.COPY_SRC,data:new Uint32Array([d.length,r])}),g=new O(e,{id:`${n.id||`arrow-path-storage-model`}-path-delta-values-${u}`,usage:A.VERTEX|A.STORAGE|A.COPY_DST|A.COPY_SRC,byteLength:Math.max(Float32Array.BYTES_PER_ELEMENT,t.length*Float32Array.BYTES_PER_ELEMENT)});zi(e,n,{chunkIndex:u,rowCount:d.length,sourcePathValues:p,sourcePathValueOffsets:m,pathDeltaConfig:h,pathDeltaValues:g}),o.push(new De({buffer:g,dataType:i,format:a,length:d.length,valueLength:t.length/r,stride:r,byteStride:r*Float32Array.BYTES_PER_ELEMENT,rowByteLength:r*Float32Array.BYTES_PER_ELEMENT,valueOffsets:f,readbackMetadata:{kind:`variable-length-attribute`,valueOffsets:f,nullCount:0,valueByteLength:t.length*Float32Array.BYTES_PER_ELEMENT}})),c.push(p,m,h),l+=d.length}await Gi(e);for(let e of c)e.destroy();return{paths:new k({type:`data`,name:`paths`,dataType:i,format:a,data:o,stride:r,byteStride:r*Float32Array.BYTES_PER_ELEMENT,rowByteLength:r*Float32Array.BYTES_PER_ELEMENT,ownsData:!0}),sourceOrigins:s}}function zi(e,t,n){let r={sourcePathValues:n.sourcePathValues,sourcePathValueOffsets:n.sourcePathValueOffsets,pathDeltaConfig:n.pathDeltaConfig,pathDeltaValues:n.pathDeltaValues},a=re(e,{id:`${t.id||`arrow-path-storage-model`}-path-delta-compute-${n.chunkIndex}`,source:Ii,modules:[i],shaderLayout:Li});if(n.rowCount>0){let t=e.beginComputePass({});a.dispatch(t,{x:Math.ceil(n.rowCount/64),bindings:r}),t.end(),e.submit()}a.destroy()}function Bi(e){let t=e.children[0]?.type;if(!t||!M.isFixedSizeList(t))throw Error(`Float64 path conversion requires FixedSizeList coordinate elements`);return t.listSize}function Vi(e){switch(e){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`convertArrowPathFloat64ToGPUVector paths require 2, 3, or 4 components`)}}function Hi(e){let t=new N(e,new z(`values`,new I,!1));return new R(new z(`coordinates`,t,!1))}function Ui(e){let t=e.valueOffsets;if(!t)throw Error(`Float64 path conversion requires Arrow list offsets`);let n=t[0]??0;return Int32Array.from(t,e=>e-n)}function Wi(e,t,n,r,i){for(let a=0;a<r.length-1;a++){let o=r[a]??0,s=r[a+1]??o,c=Math.max(0,s-o),l=(t+a)*4;if(c===0)continue;let u=o*i;e[l]=n[u]??0,e[l+1]=n[u+1]??0,i>2&&(e[l+2]=n[u+2]??0),i>3&&(e[l+3]=n[u+3]??0)}}async function Gi(e){await(e.handle?.queue)?.onSubmittedWorkDone?.()}async function Ki(e,t,n={}){if(e.type!==`webgpu`)throw Error(`convertArrowPathStorageToGPUVectors requires a WebGPU device`);Zi(t),Qi(t);let r=n.id||`arrow-path-storage-model`,i=await ra(e,t.paths,{id:r}),a=i.paths;if(t.closed){let i=await or(e,{paths:a,closed:t.closed,epsilon:n.closeEpsilon??0,id:`${r}-closed`});a.destroy(),a=i}let o=t.colors?E(e,t.colors,{name:`colors`,id:`${r}-colors`,format:Xi(t.colors.type),preserveDataChunks:!0}):void 0,s=t.widths?E(e,t.widths,{name:`widths`,id:`${r}-widths`,preserveDataChunks:!0}):void 0,c=t.timestamps?await x(e,t.timestamps,{name:`timestamps`,id:`${r}-timestamps`}):void 0,l=c?.temporal,u=i.sourceOrigins,d=new Float32Array(t.paths.length*4),f=u?jr(d,i.paths.data.map(e=>e.length)):void 0,p=u?E(e,f,{name:`pathViewOrigins`,id:`${r}-view-origins`,format:`float32x4`,preserveDataChunks:!0}):void 0;u&&p&&(Nr(d,u,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),Mr(p,d));let m=!1,h=({modelViewMatrix:e})=>{u&&p&&(Nr(d,u,e),Mr(p,d))};return{id:r,paths:a,...o?{colors:o}:{},...s?{widths:s}:{},...l?{timestamps:l}:{},...p?{viewOrigins:p}:{},rowIndexBase:n.rowIndexBase,...u?{sourceOrigins:u}:{},updateViewOrigins:h,destroy:()=>{m||(m=!0,a.destroy(),o?.destroy(),s?.destroy(),c?.destroy(),p?.destroy())}}}function qi(e){return M.isFixedSizeList(e)&&e.listSize===4&&e.children[0]?.type instanceof Le}function Ji(e){return M.isList(e)&&qi(e.children[0]?.type)}function Yi(e){return qi(e)||Ji(e)}function Xi(e){return Ji(e)?`vertex-list<unorm8x4>`:`unorm8x4`}function Zi(e){if($i(e.paths.type,`paths`),e.colors&&!Yi(e.colors.type))throw Error(`convertArrowPathStorageToGPUVectors colors must be Vector<FixedSizeList<Uint8>[4]> or Vector<List<FixedSizeList<Uint8>[4]>>`);if(e.widths&&!(e.widths.type instanceof I))throw Error(`convertArrowPathStorageToGPUVectors widths must be Vector<Float32>`);if(e.closed&&!(e.closed.type instanceof Ne))throw Error(`convertArrowPathStorageToGPUVectors closed flags must be Vector<Bool>`);if(e.timestamps&&!(M.isList(e.timestamps.type)&&e.timestamps.type.children[0]?.type&&(M.isDate(e.timestamps.type.children[0].type)||M.isTime(e.timestamps.type.children[0].type)||M.isTimestamp(e.timestamps.type.children[0].type)||M.isDuration(e.timestamps.type.children[0].type))))throw Error(`convertArrowPathStorageToGPUVectors timestamps must be Vector<List<Date|Time|Timestamp|Duration>>`)}function Qi(e){let t=[[`colors`,e.colors],[`widths`,e.widths],[`closed`,e.closed],[`timestamps`,e.timestamps]];for(let[n,r]of t)if(r&&r.length!==e.paths.length)throw Error(`convertArrowPathStorageToGPUVectors ${n} rows must match paths rows (${r.length} !== ${e.paths.length})`);e.colors&&Ji(e.colors.type)&&ea(e.paths,e.colors)}function $i(e,t){let n=na(e);if(!b(e)||!M.isFixedSizeList(e.children[0].type)||e.children[0].type.listSize<2||e.children[0].type.listSize>4||!(n instanceof I)&&!(n instanceof F))throw Error(`convertArrowPathStorageToGPUVectors ${t} must be Vector<List<FixedSizeList<Float32|Float64>[2..4]>>`)}function ea(e,t){if(e.data.length!==t.data.length)throw Error(`convertArrowPathStorageToGPUVectors vertex color batch count must match paths`);for(let n=0;n<e.data.length;n++){let r=e.data[n]?.valueOffsets,i=t.data[n]?.valueOffsets;if(!r||!i||!ta(r,i))throw Error(`convertArrowPathStorageToGPUVectors vertex colors must align with paths`)}}function ta(e,t){return e.length===t.length&&e.every((e,n)=>e===t[n])}function na(e){let t=e.children[0]?.type;return M.isFixedSizeList(t)?t.children[0]?.type:void 0}async function ra(e,t,n){let r=na(t.type);if(r instanceof I)return{paths:E(e,t,{name:`paths`,id:`${n.id||`arrow-path-storage-model`}-paths`,format:ia(t.type),preserveDataChunks:!0})};if(!(r instanceof F))throw Error(`convertArrowPathStorageToGPUVectors paths must contain Float32 or Float64`);return Ri(e,t,n)}function ia(e){switch(aa(e)){case 2:return`vertex-list<float32x2>`;case 3:return`vertex-list<float32x3>`;case 4:return`vertex-list<float32x4>`;default:throw Error(`convertArrowPathStorageToGPUVectors paths require 2, 3, or 4 components`)}}function aa(e){let t=e.children[0]?.type;if(!t||!M.isFixedSizeList(t))throw Error(`convertArrowPathStorageToGPUVectors paths require FixedSizeList coordinates`);return t.listSize}function oa(e,t,n={}){return Xr(e,t,n)}function sa(e,t,n={}){return Ki(e,t,n)}function ca(e,t,n={}){if(!t.timestamps)throw Error(`convertArrowTripsToStorage requires a timestamps column`);return Ki(e,t,n)}var la=class{static async convertToGPUVectors(e,t,n={}){let{model:r=`attribute`,...i}=n;switch(r){case`storage`:return sa(e,t,i);case`trips`:return ca(e,t,i);case`attribute`:return oa(e,t,i)}}static makeModelProps(e,t){return Yr(e,t)}static createModel(e,t){switch(t.model){case`storage`:{let{model:n,...r}=t;return new G(e,r)}case`trips`:{let{model:n,...r}=t;return new Qn(e,r)}case`attribute`:case void 0:{let{model:n,...r}=t;return new Dt(e,Yr(e,r))}}throw Error(`ArrowPathRenderer received unsupported model`)}},ua=[199,219,245,255],da=.0035,fa=`constantPathColor`,pa=`constantPathWidth`,ma=`constantPathTemporal`,ha=`#version 300 es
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
`,ga={attributes:[{name:`segmentStartPositions`,location:0,type:`vec4<f32>`,stepMode:`instance`},{name:`segmentEndPositions`,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`},{name:`segmentStartColors`,location:3,type:`u32`,stepMode:`instance`},{name:`segmentEndColors`,location:4,type:`u32`,stepMode:`instance`},{name:`widths`,location:5,type:`f32`,stepMode:`instance`},{name:`pathViewOrigins`,location:6,type:`vec4<f32>`,stepMode:`instance`},{name:`currentTime`,location:7,type:`f32`,stepMode:`instance`},{name:`trailLength`,location:8,type:`f32`,stepMode:`instance`},{name:`temporalEnabled`,location:9,type:`f32`,stepMode:`instance`}],bindings:[]},_a=`#version 300 es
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
`,va=`
${xe}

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
`,ya={attributes:[{name:`segmentStartPointIndices`,location:0,type:`u32`,stepMode:`instance`},{name:`segmentFlags`,location:1,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`},{name:`currentTime`,location:3,type:`f32`,stepMode:`instance`},{name:`trailLength`,location:4,type:`f32`,stepMode:`instance`},{name:`temporalEnabled`,location:5,type:`f32`,stepMode:`instance`},{name:`fadeTrail`,location:6,type:`f32`,stepMode:`instance`}],bindings:[]},ba=`
${xe}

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
`,xa=class extends u{static{this.layerName=`ArrowPathRendererLayer`}static{this.defaultProps={data:{type:`object`,value:null,optional:!0},parameters:oe}}getAttributeManager(){return null}setShaderModuleProps(e){super.setShaderModuleProps(this.context.device.type===`webgpu`?{layer:e.layer,picking:e.picking}:{layer:e.layer,project:e.project,picking:e.picking})}initializeState(){this.setState({batches:[],loadVersion:0,sourceInitialized:!1,gpuVectorSourceCache:new Map})}updateState({props:e,oldProps:t,changeFlags:n}){let r=this.getLayerState(),i=!r.sourceInitialized||n.dataChanged||e.paths!==t.paths||e.model!==t.model||e.colors!==t.colors||e.widths!==t.widths,a=e.timestamps!==t.timestamps;if(i||a)r.sourceInitialized=!0,this.loadSource(e);else if(e.currentTime!==t.currentTime||e.trailLength!==t.trailLength||e.temporalEnabled!==t.temporalEnabled||e.fadeTrail!==t.fadeTrail){for(let t of r.batches)ka(t,e);this.setNeedsRedraw()}}getModels(){return this.state?.batches.map(e=>e.model)??[]}draw(e){let{renderPass:t,context:n}=e;for(let{model:r}of this.getLayerState().batches)r.device.type===`webgpu`&&Se(r,n.viewport),r.draw(t,e.modelDrawOptions)}getPickingInfo({info:e}){let t=e,n=t.index,r=this.getLayerState().batches.find(e=>n>=e.rowIndexOffset&&n<e.rowIndexOffset+e.rowCount);return r&&(t.arrow={rowIndex:n,batchIndex:r.batchIndex,batchRowIndex:n-r.rowIndexOffset}),t}finalizeState(e){let t=this.getLayerState();t.cancelLoad?.(),t.loadVersion++,Pa(t.batches),this.setState({batches:[],loadVersion:t.loadVersion,sourceInitialized:!0,gpuVectorSourceCache:new Map}),super.finalizeState(e)}async loadSource(e){let t=this.getLayerState();t.cancelLoad?.();let n=t.loadVersion+1;t.loadVersion=n;let r=t.batches;this.setState({batches:[],loadVersion:n,sourceInitialized:!0}),Pa(r),this.setNeedsRedraw();try{e.data?await this.loadRecordBatchSource(e,e.data,n):e.paths&&typeof e.paths!=`string`&&await this.appendSourceBatch(e,void 0,0,0,n)}catch(t){this.isActiveLoad(n)&&(e.onDataError?e.onDataError(t):this.raiseError(Fa(t),`loading Arrow data in ${this}`))}}async loadRecordBatchSource(e,t,n){if(!this.isActiveLoad(n))return;let r=S(t),i,a=()=>i??=(async()=>{await r.return?.()})(),o,s=new Promise(e=>{o=()=>e({done:!0,value:void 0})}),c=()=>{o(),a().catch(()=>{})},l=this.getLayerState();l.cancelLoad=c;let u=0,d=0;try{for(;this.isActiveLoad(n);){let t=await Promise.race([r.next(),s]);if(t.done||!this.isActiveLoad(n))return;await this.appendSourceBatch(e,t.value,u,d,n),d+=t.value.numRows,u++}}finally{l.cancelLoad===c&&(l.cancelLoad=void 0),await a()}}async appendSourceBatch(e,t,r,i,s){let c=ja(this.context.device,e.model),l=be(e.colors,ge),u=be(e.widths,fe),d=me(e.colors,ua,ge),f=me(e.widths,da,fe),p=this.resolveNamedBatchStyleSource(l,t,`color`,d),m=this.resolveNamedBatchStyleSource(u,t,`width`,f);D(p)&&se(`ArrowPathLayer color`,p),D(m)&&he(`ArrowPathLayer width`,m,[`float32`]);let h=c===`storage`&&D(p)?void 0:await this.resolvePathStyleSource(p,i,t?.numRows,!0),g=c===`storage`&&D(m)?void 0:await this.resolvePathStyleSource(m,i,t?.numRows,!1),_=Ze(c===`storage`?G:Dt,{data:t,selectors:{paths:e.paths,colors:h??null,widths:g??null,...c===`storage`&&e.timestamps!==void 0?{timestamps:e.timestamps}:{}}});_.colors&&!M.isList(_.colors.type)&&(_={..._,colors:await ce(this.context.device,_.colors,`${e.id}-batch-${r}-arrow-colors`)}),_=Sa(_,d,f);let v=await la.convertToGPUVectors(this.context.device,_,{model:c,id:`${e.id}-batch-${r}`,rowIndexBase:i});if(!this.isActiveLoad(s)){v.destroy();return}let y=null,b=v.colors;if(c===`storage`&&D(p)){try{let t=Da(p,r,_.paths.length),n=await ve(this.context.device,t,`${e.id}-batch-${r}-colors`);b=n.vector,y=n.converted?n.vector:null}catch(e){throw v.destroy(),e}if(!this.isActiveLoad(s)){y?.destroy(),v.destroy();return}}let x=c===`storage`&&D(m)?Da(m,r,_.paths.length):v.widths,S=b??new a({format:`unorm8x4`,value:new Uint8Array(d)}),C=x??new a({format:`float32`,value:new Float32Array([f])}),w=Oa(this.context.device,{id:`${e.id}-batch-${r}`,hasColors:c===`storage`||!!_.colors,hasWidths:c===`storage`||!!_.widths,color:d,width:f,currentTime:e.currentTime??0,trailLength:e.trailLength??0,temporalEnabled:e.temporalEnabled??!1,timestampColumnEnabled:!!_.timestamps,fadeTrail:e.fadeTrail??!1}),T;try{T=c===`storage`?la.createModel(this.context.device,{...v,model:`storage`,id:`${e.id}-batch-${r}`,...this.getShaders({modules:[Ce,o],source:ba}),shaderLayout:ya,bufferLayout:w.bufferLayout,attributes:w.attributes,bindings:{pathTimestamps:w.defaultTimestampBuffer},...S instanceof k?{colors:S}:{color:d},...C instanceof k?{widths:C}:{width:f},topology:`triangle-list`,vertexCount:6}):la.createModel(this.context.device,{...v,model:`attribute`,id:`${e.id}-batch-${r}`,...this.getShaders(this.context.device.type===`webgpu`?{modules:[Ce,o],source:va}:{modules:[n,o],vs:_a,fs:ha}),shaderLayout:ga,...S instanceof k?{colors:S}:{},...C instanceof k?{widths:C}:{},bufferLayout:w.bufferLayout,attributes:w.attributes,constantAttributes:w.constantAttributes,topology:`triangle-list`,vertexCount:6})}catch(e){throw Na(w.buffers),y?.destroy(),v.destroy(),e}if(!this.isActiveLoad(s)){T.destroy(),Na(w.buffers),y?.destroy(),v.destroy();return}let ee=_.paths.length,E={model:T,prepared:v,constantBuffers:w.buffers,batchIndex:r,rowIndexOffset:i,rowCount:ee,temporalBuffer:w.temporalBuffer,timestampColumnEnabled:!!_.timestamps,convertedColorVector:y},ne=[...this.getLayerState().batches,E];this.setState({batches:ne,loadVersion:s,sourceInitialized:!0}),this.setNeedsRedraw(),te(T,()=>{this.isActiveLoad(s)&&this.setNeedsRedraw()},t=>{this.isActiveLoad(s)&&(e.onDataError?e.onDataError(t):this.raiseError(t,`linking Arrow shaders in ${this}`))}),e.onDataBatch?.({loadedBatchCount:ne.length,isFirstBatch:r===0,batchIndex:r,rowIndexOffset:i,rowCount:ee})}isActiveLoad(e){return this.getLayerState().loadVersion===e}async resolvePathStyleSource(e,t,n,r){if(!D(e))return e;let i=this.getLayerState().gpuVectorSourceCache,a=i.get(e);a||(a=de(this.context.device,e,`${this.id}-${r?`colors`:`values`}`,r),i.set(e,a));let o=await a;return n===void 0?o:o.slice(t,t+n)}resolveNamedBatchStyleSource(e,t,n,r){if(typeof e!=`string`||le(t,e))return e;s.warn(`${this.id}: ArrowPathLayer ${n} column "${e}" is missing; using ${n} default ${JSON.stringify(r)}`)()}getLayerState(){return this.state}};function Sa(e,t,n){let r=e.colors,i=e.widths;return{...e,...r&&Ta(r)?{colors:Ca(e.paths,r,t)}:{},...i&&Ta(i)?{widths:Re(Array.from({length:i.length},(e,t)=>i.get(t)??n),i.type)}:{}}}function Ca(e,t,n){let r=Array.from({length:t.length},(r,i)=>{let a=t.get(i);if(M.isList(t.type)){let t=e.get(i),r=t?Array.from(t).length:0;return a?Array.from(a,e=>wa(e,n)):Array.from({length:r},()=>n)}return wa(a,n)});return Re(r,t.type)}function wa(e,t){if(!e||typeof e!=`object`||!(Symbol.iterator in e))return t;let n=Array.from(e);return[n[0]??t[0],n[1]??t[1],n[2]??t[2],n[3]??t[3]]}function Ta(e){return e.data.some(e=>Ea(e))}function Ea(e){return e.nullCount>0||e.children.some(Ea)}function Da(e,t,n){let r=e.data.length===1&&t===0&&e.length===n,i=r?e.data[0]:e.data[t];if(!i||i.length!==n)throw Error(`ArrowPathLayer GPUVector "${e.name}" batch ${t} rows must match paths rows`);return r?e:new k({type:`data`,name:`${e.name}-batch-${t}`,format:e.format,data:[i],ownsData:!1})}function Oa(e,{id:t,hasColors:n,hasWidths:r,color:i,width:a,currentTime:o,trailLength:s,temporalEnabled:c,timestampColumnEnabled:l,fadeTrail:u}){let d=[],f={},p={},m=[],h=null,g=null;if(!n){let n=new Uint32Array([Ma(i),0,0,0]);if(d.push({name:fa,byteStride:0,stepMode:`instance`,attributes:[{attribute:`segmentStartColors`,format:`uint32`,byteOffset:0},{attribute:`segmentEndColors`,format:`uint32`,byteOffset:0}]}),e.type===`webgl`)p.segmentStartColors=n,p.segmentEndColors=n;else{let r=e.createBuffer({id:`${t}-constant-color`,data:n});f[fa]=r,m.push(r)}}if(!r){let n=new Float32Array([a]);if(d.push({name:pa,byteStride:0,stepMode:`instance`,attributes:[{attribute:`widths`,format:`float32`,byteOffset:0}]}),e.type===`webgl`)p.widths=n;else{let r=e.createBuffer({id:`${t}-constant-width`,data:n});f[pa]=r,m.push(r)}}let _=Aa({currentTime:o,trailLength:s,temporalEnabled:c,timestampColumnEnabled:l,fadeTrail:u});return d.push({name:ma,byteStride:0,stepMode:`instance`,attributes:[{attribute:`currentTime`,format:`float32`,byteOffset:0},{attribute:`trailLength`,format:`float32`,byteOffset:4},{attribute:`temporalEnabled`,format:`float32`,byteOffset:8},{attribute:`fadeTrail`,format:`float32`,byteOffset:12}]}),e.type===`webgl`?(p.currentTime=_.subarray(0,1),p.trailLength=_.subarray(1,2),p.temporalEnabled=_.subarray(2,3),p.fadeTrail=_.subarray(3,4)):(h=e.createBuffer({id:`${t}-constant-temporal`,data:_}),f[ma]=h,m.push(h),g=e.createBuffer({id:`${t}-default-timestamp`,data:new Float32Array([0]),usage:A.STORAGE}),m.push(g)),{bufferLayout:d,attributes:f,constantAttributes:p,buffers:m,temporalBuffer:h,defaultTimestampBuffer:g}}function ka(e,t){let n=Aa({currentTime:t.currentTime??0,trailLength:t.trailLength??0,temporalEnabled:t.temporalEnabled??!1,timestampColumnEnabled:e.timestampColumnEnabled,fadeTrail:t.fadeTrail??!1});e.model.device.type===`webgl`?e.model.setConstantAttributes({currentTime:n.subarray(0,1),trailLength:n.subarray(1,2),temporalEnabled:n.subarray(2,3),fadeTrail:n.subarray(3,4)}):e.temporalBuffer?.write(n)}function Aa({currentTime:e,trailLength:t,temporalEnabled:n,timestampColumnEnabled:r,fadeTrail:i}){return new Float32Array([e,t,r?2:+!!n,+!!i])}function ja(e,t=`auto`){if(t===`storage`&&e.type!==`webgpu`)throw Error(`ArrowPathLayer storage rendering requires WebGPU`);return t===`auto`?e.type===`webgpu`?`storage`:`attribute`:t}function Ma(e){let[t,n,r,i]=e.map(e=>Math.max(0,Math.min(255,Math.round(e))));return(t|n<<8|r<<16|i<<24)>>>0}function Na(e){for(let t of e)t.destroy()}function Pa(e){for(let t of e)t.model.destroy(),Na(t.constantBuffers),t.convertedColorVector?.destroy(),t.prepared.destroy()}function Fa(e){return e instanceof Error?e:Error(String(e))}function Ia(e,t){let n=0;for(let[r,i]of e.data.entries()){if(t<n+i.length)return{rowIndex:t,batchIndex:r,batchRowIndex:t-n};n+=i.length}return{rowIndex:t,batchIndex:-1,batchRowIndex:-1}}var La=class extends Ge{static{this.layerName=`StoragePathLayer`}static{this.defaultProps={data:xa.defaultProps.data}}renderLayers(){let{data:e,paths:t,colors:n,widths:r,...i}=this.props;return Ha(t)?new Ba({...i,...this.getSubLayerProps({id:`storage`}),paths:t,colors:n,widths:r}):new xa({...i,...this.getSubLayerProps({id:`arrow`}),data:e,parameters:{...xa.defaultProps.parameters,...this.props.parameters},paths:t,colors:n,widths:r})}getModels(){return this.getSubLayers().flatMap(e=>e.getModels())}},Ra={attributes:[{name:`segmentStartPointIndices`,location:0,type:`u32`,stepMode:`instance`},{name:`segmentFlags`,location:1,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},za=qe({vertexEntry:`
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
  `}),Ba=class extends u{static{this.layerName=`PreparedPathLayer`}getAttributeManager(){return null}initializeState({device:e}){if(e.type!==`webgpu`)throw Error(`StoragePathLayer requires WebGPU`);this.setState({model:null,temporalBuffer:null,defaultTimestampBuffer:null}),this.createModel()}updateState({props:e}){let t=this.state.model?.userData.boundInputs??[];(e.paths!==t[0]||e.colors!==t[1]||e.widths!==t[2]||e.timestamps!==t[3]||e.viewOrigins!==t[4]||!!e.antialiasing!==t[5])&&(this.destroyModel(),this.createModel())}getModels(){let e=this.state?.model;return e?[e]:[]}draw(e){let{renderPass:t}=e,{model:n,temporalBuffer:r}=this.state;if(!n||!r)return;let i=new ArrayBuffer(16),a=new Float32Array(i),o=new Uint32Array(i);a.set([this.props.currentTime??0,this.props.trailLength??0]),o.set([this.props.timestamps?2:this.props.currentTime===void 0?0:1,+!!this.props.fadeTrail],2),n.shaderInputs.setProps({path:{widthScale:this.props.widthScale??1,widthMinPixels:this.props.widthMinPixels??0,widthMaxPixels:this.props.widthMaxPixels??2**53-1,miterLimit:this.props.miterLimit??4,widthUnits:_[this.props.widthUnits??`pixels`],jointType:Number(!!this.props.jointRounded),capType:Number(!!this.props.capRounded),billboard:this.props.billboard??!0}}),r.write(new Uint8Array(i)),n.draw(t,e.modelDrawOptions)}getPickingInfo({info:e}){let t=e;return t.gpuVector=Ia(this.props.paths,t.index),t}finalizeState(e){this.destroyModel(),super.finalizeState(e)}createModel(){let{device:e}=this.context,t=e.createBuffer({id:`${this.id}-temporal-style`,byteLength:16,usage:A.UNIFORM|A.COPY_DST}),r=e.createBuffer({id:`${this.id}-default-timestamp`,data:new Float32Array([0]),usage:A.STORAGE|A.COPY_DST}),i=Ha(this.props.colors)?void 0:Va(this.props.colors??[0,0,0,255]),a=new G(e,{...this.getShaders({modules:[n,He,o,Xe],plugins:[Ke],defines:this.props.antialiasing?{ANTIALIASING:1}:{},source:za}),id:`${this.id}-model`,shaderLayout:Ra,paths:this.props.paths,...Ha(this.props.colors)?{colors:this.props.colors}:{color:i},...Ha(this.props.widths)?{widths:this.props.widths}:{width:typeof this.props.widths==`number`?this.props.widths:1},...this.props.timestamps?{timestamps:this.props.timestamps}:{},...this.props.viewOrigins?{viewOrigins:this.props.viewOrigins}:{},bindings:{pathLayerStyle:t,pathTimestamps:r},topology:`triangle-list`,vertexCount:12});a.userData.boundInputs=[this.props.paths,this.props.colors,this.props.widths,this.props.timestamps,this.props.viewOrigins,!!this.props.antialiasing],this.setState({model:a,temporalBuffer:t,defaultTimestampBuffer:r})}destroyModel(){let e=this.state;e.model?.destroy(),e.temporalBuffer?.destroy(),e.defaultTimestampBuffer?.destroy(),this.setState({model:null,temporalBuffer:null,defaultTimestampBuffer:null})}};function Va(e){return[e[0],e[1],e[2],e[3]??255]}function Ha(e){return!!(e&&typeof e==`object`&&`data`in e&&`format`in e)}var Ua=class extends Ge{static{this.layerName=`ArrowPathLayer`}static{this.defaultProps=xa.defaultProps}renderLayers(){return new La({...this.props,...this.getSubLayerProps({id:`path`}),data:this.props.data})}getModels(){return this.getSubLayers().flatMap(e=>e.getModels())}},Wa=1700000000000n,Ga=1e3,Ka=1.48,qa=1e3,Ja=12,Ya=13,Xa=15,Za=3,Qa=6,$a=24,eo={240:{pathCount:240,pointCount:18,label:`240 paths, 4.1K segments`},960:{pathCount:960,pointCount:22,label:`960 paths, 20K segments`},2400:{pathCount:2400,pointCount:26,label:`2.4K paths, 60K segments`}};function to(e,t,n,r,i,a=null){let o=Fo(),s=t===`polygons`?`dense-union`:n,c=t===`polygons`&&r!==`none`?`row-colors`:r,l=t===`polygons`?`none`:i,u=t===`polygons`||c!==`vertex-colors`&&l!==`timestamps`,d=ao(e.pathCount,e.pointCount,t,s,u,a),f=l===`timestamps`?ho(e.pathCount,e.pointCount,a):void 0,p=c===`none`?void 0:c===`vertex-colors`?go(e.pathCount,e.pointCount,a):_o(e.pathCount,a),m=vo(e.pathCount,a),h=Fo()-o,g=pe(d)+(f?pe(f):0),_=(p?pe(p):0)+pe(m);return{sourceVectors:{paths:d,...p?{colors:p}:{},widths:m,...f?{timestamps:f}:{}},pathArrowByteLength:g,styleArrowByteLength:_,arrowVectorBuildTimeMs:h}}function no(e){return new B(e.sourceVectors).batches}async function*ro(e){for(let t=0;t<e.length;t++){t>0&&await io();let n=e[t];n&&(yield n)}}function io(){return new Promise(e=>{setTimeout(e,qa)})}function ao(e,t,n,r,i,a=null){if(r===`dense-union`)return n===`polygons`?so(e,a):oo(e,t,i,a);let o=r===`float64`?new F:new I,s=[];return $(e,a,(n,r)=>{s.push(fo(mo(n,r),e,t,o,4))}),new L(s)}function oo(e,t,n,r=null){let i=[];return $(e,r,(r,a)=>{let o=new Int8Array(a),s=new Int32Array(a),c=[],l=[],u=[];for(let e=0;e<a;e++){let t=r+e,i=n?t%3:t%2;i===0?(o[e]=Ja,s[e]=c.length,c.push(t)):i===1?(o[e]=Ya,s[e]=l.length,l.push(t)):(o[e]=Xa,s[e]=u.length,u.push(t))}let d=fo(c,e,t,new I,3),f=fo(l,e,t,new F,4),p=co(u,e,t,new I,3),m=new je([Ja,Ya,Xa],[new z(`LineStringXYM`,d.type,!0),new z(`LineStringXYZM`,f.type,!0),new z(`MultiLineStringXYM`,p.type,!0)]);i.push(Fe({type:m,length:a,nullCount:0,typeIds:o,valueOffsets:s,children:[d,f,p]}))}),new L(i)}function so(e,t=null){let n=[];return $(e,t,(t,r)=>{let i=new Int8Array(r),a=new Int32Array(r),o=[],s=[];for(let e=0;e<r;e++){let n=t+e;n%4==0?(i[e]=Qa,a[e]=s.length,s.push(n)):(i[e]=Za,a[e]=o.length,o.push(n))}let c=lo(o,e),l=uo(s,e),u=new je([Za,Qa],[new z(`Polygon`,c.type,!0),new z(`MultiPolygon`,l.type,!0)]);n.push(Fe({type:u,length:r,nullCount:0,typeIds:i,valueOffsets:a,children:[c,l]}))}),new L(n)}function co(e,t,n,r,i){let a=e.length*2,o=new Int32Array(e.length+1),s=new Int32Array(a+1),c=r instanceof F?new Float64Array(a*n*i):new Float32Array(a*n*i);for(let r=0;r<e.length;r++){let a=e[r];o[r]=r*2;for(let e=0;e<2;e++){let o=r*2+e;s[o]=o*n;for(let r=0;r<n;r++){let s=(o*n+r)*i;yo(c,s,a,t,r,n,i),c[s]=c[s]*.43+(e===0?-.38:.38),c[s+1]+=e===0?-.036:.036}}}return o[e.length]=a,s[a]=a*n,Q(Q(po(r,i,c),s),o)}function lo(e,t){let n=new Int32Array(e.length+1),r=new Int32Array(xo(e)+1),i=So(e),a=new Float32Array(i*2),o=0,s=0;for(let i=0;i<e.length;i++){let c=e[i];n[i]=o,r[o++]=s,s=bo(a,s,c,t,0),Eo(c)&&(r[o++]=s,s=bo(a,s,c,t,1))}return n[e.length]=o,r[o]=s,Q(Q(po(new I,2,a),r),n)}function uo(e,t){let n=new Int32Array(e.length+1),r=new Int32Array(e.length*2+1),i=new Int32Array(Co(e)+1),a=wo(e),o=new Float32Array(a*2),s=0,c=0,l=0;for(let a=0;a<e.length;a++){let u=e[a];n[a]=s;for(let e=0;e<2;e++)r[s++]=c,i[c++]=l,l=bo(o,l,u+e*17,t,e+2)}return n[e.length]=s,r[s]=c,i[c]=l,Q(Q(Q(po(new I,2,o),i),r),n)}function fo(e,t,n,r,i){let a=new N(i,new z(`values`,r,!1)),o=new R(new z(`coordinates`,a,!1)),s=new Int32Array(e.length+1),c=r instanceof F?new Float64Array(e.length*n*i):new Float32Array(e.length*n*i);for(let r=0;r<e.length;r++){let a=e[r];s[r]=r*n;for(let e=0;e<n;e++)yo(c,(r*n+e)*i,a,t,e,n,i)}s[e.length]=e.length*n;let l=new V(r,0,c.length,0,{[P.DATA]:c}),u=new V(a,0,c.length/i,0,{},[l]);return new V(o,0,e.length,0,{[P.OFFSET]:s},[u])}function po(e,t,n){let r=new V(e,0,n.length,0,{[P.DATA]:n}),i=new N(t,new z(`values`,e,!1));return new V(i,0,n.length/t,0,{},[r])}function Q(e,t){let n=new R(new z(`values`,e.type,!1));return new V(n,0,t.length-1,0,{[P.OFFSET]:t},[e])}function mo(e,t){let n=[];for(let r=0;r<t;r++)n.push(e+r);return n}function ho(e,t,n=null){let r=new Pe,i=new R(new z(`timestamps`,r,!1)),a=[];return $(e,n,(e,n)=>{let o=new Int32Array(n+1),s=new BigInt64Array(n*t);for(let r=0;r<n;r++){let n=e+r;o[r]=r*t;for(let e=0;e<t;e++){let i=r*t+e;s[i]=Wa+BigInt(Math.round(ko(n,e,t)*Ga))}}o[n]=n*t;let c=new V(r,0,s.length,0,{[P.DATA]:s});a.push(new V(i,0,n,0,{[P.OFFSET]:o},[c]))}),new L(a)}function go(e,t,n=null){let r=new N(4,new z(`values`,new Le,!1)),i=new R(new z(`colors`,r,!1)),a=[];return $(e,n,(e,n)=>{let o=new Int32Array(n+1),s=Ao(e,n,t);for(let e=0;e<n;e++)o[e]=e*t;o[n]=n*t;let c=new V(new Le,0,s.length,0,{[P.DATA]:s}),l=new V(r,0,s.length/4,0,{},[c]);a.push(new V(i,0,n,0,{[P.OFFSET]:o},[l]))}),new L(a)}function _o(e,t=null){let n=[];return $(e,t,(e,t)=>{n.push(j(new Le,4,jo(e,t)).data[0])}),new L(n)}function vo(e,t=null){let n=[];return $(e,t,(e,t)=>{let r=Mo(e,t);n.push(Fe({type:new I,length:r.length,data:r}))}),new L(n)}function $(e,t,n){let r=t&&t>0&&t<e?t:e;for(let t=0;t<e;t+=r)n(t,Math.min(r,e-t))}function yo(e,t,n,r,i,a,o){let s=a<=1?0:i/(a-1),c=-.92+(r<=1?0:n/(r-1))*1.84,l=n*.13;e[t]=-1.24+s*2.48,e[t+1]=c+Math.sin(s*11.5+l)*.028+Math.cos(s*4.2-l*.55)*.014,o===3?e[t+2]=ko(n,i,a):(e[t+2]=0,e[t+3]=ko(n,i,a))}function bo(e,t,n,r,i){let{x:a,y:o,radius:s,cellWidth:c}=Do(n,r),l=To(n,i),u=i===1,d=i>=2,f=i%2==0?-1:1,p=a+(d?f*c*.22:0),m=o+(u?s*.1:d?f*s*.16:0),h=s*(u?.38:d?.58:.92),g=-Math.PI/2+Oo(n,19+i)*.42,_=.84+Oo(n,31+i)*.12,v=.86+Oo(n,43+i)*.12;for(let r=0;r<l;r++){let i=g+(u?l-r:r)/l*Math.PI*2,a=h*(1+Math.sin(i*3+n*.17)*.08),o=(t+r)*2;e[o]=p+Math.cos(i)*a*_,e[o+1]=m+Math.sin(i)*a*v}return t+l}function xo(e){return e.reduce((e,t)=>e+(Eo(t)?2:1),0)}function So(e){return e.reduce((e,t)=>e+To(t,0)+(Eo(t)?To(t,1):0),0)}function Co(e){return e.length*2}function wo(e){return e.reduce((e,t)=>e+To(t,2)+To(t+17,3),0)}function To(e,t){return t===1?5+e%3:6+(e+t)%5}function Eo(e){return e%5==0}function Do(e,t){let n=$a,r=Math.ceil(t/n),i=1.86/n,a=1.76/r,o=e%n,s=Math.floor(e/n),c=Oo(e,61)*i*.15,l=Oo(e,73)*a*.15;return{x:-.93+(o+.5)*i+c,y:.88-(s+.5)*a+l,radius:Math.min(i,a)*.46,cellWidth:i}}function Oo(e,t){let n=Math.sin((e+1)*(t+29)*12.9898)*43758.5453;return n-Math.floor(n)-.5}function ko(e,t,n){let r=n<=1?0:t/(n-1),i=.58+e%5*.16,a=Math.floor(e/5)%4*.08;return r*i+a}function Ao(e,t,n){let r=new Uint8Array(t*n*4);for(let i=0;i<t;i++){let t=e+i,a=No(t),o=No(t+2),s=No(t+4),c=[42,116,255];for(let e=0;e<n;e++){let t=n<=1?0:e/(n-1),l=e%2==0?a:o,u=e%4==0?s:l,d=Math.min(1,Math.max(0,(t-.18)/.72)),f=e%2==0?72:-28,p=(i*n+e)*4;r[p]=Po(u[0]*(1-d)+c[0]*d+f),r[p+1]=Po(u[1]*(1-d)+c[1]*d+f),r[p+2]=Po(u[2]*(1-d)+c[2]*d+f),r[p+3]=e%2==0?242:202}}return r}function jo(e,t){let n=new Uint8Array(t*4);for(let r=0;r<t;r++){let t=No(e+r),i=r*4;n[i]=t[0],n[i+1]=t[1],n[i+2]=t[2],n[i+3]=220}return n}function Mo(e,t){return Float32Array.from({length:t},(t,n)=>.0022+(e+n)%7*72e-5)}function No(e){switch(e%5){case 0:return[72,205,217];case 1:return[255,186,73];case 2:return[255,111,97];case 3:return[120,177,255];default:return[152,221,132]}}function Po(e){return Math.min(255,Math.max(0,Math.round(e)))}function Fo(){return typeof performance>`u`?Date.now():performance.now()}var Io=class{state={rowCountKind:`240-stream`,coordinateKind:`float32`,colorKind:`row-colors`,widthKind:`row-widths`,timeKind:`none`,animate:!0,modelKind:`storage`};panel=null;onDataUpdated;isFinalized=!1;activeUpdate=null;constructor({onDataUpdated:e}){this.onDataUpdated=e}initialize(e){let t=e.type===`webgpu`;t||(this.state.modelKind=`attribute`),this.panel=new Ve({id:`deck-arrow-paths`,description:`Variable-length Arrow paths stream progressively from an async iterable of RecordBatch values while preserving source batch boundaries.`,schema:Lo(t),initialState:this.state,onSettingsChange:e=>{let t=Object.keys(e).every(t=>t===`animate`||e[t]===this.state[t]);this.state=e,t&&this.activeUpdate?(this.activeUpdate={...this.activeUpdate,animate:e.animate},this.onDataUpdated(this.activeUpdate)):this.emitDataSource()}}),this.panel.initialize(),this.emitDataSource()}finalize(){this.isFinalized||(this.isFinalized=!0,this.panel?.finalize())}emitDataSource(){let e=this.panel;if(!e)return;let t=no(to(eo[this.state.rowCountKind===`240-stream`?`240`:`2400`],`lines`,this.state.coordinateKind,this.state.colorKind,this.state.timeKind,240)).slice(0,10),n=e.beginTableStream(t);this.activeUpdate={asyncIterator:ro(t),model:this.state.modelKind,currentTime:this.state.animate?Ka*.25:Ka,trailLength:220/Ga,temporalEnabled:this.state.timeKind===`xyzm`,animate:this.state.animate,colorColumn:this.state.colorKind!==`none`,widthColumn:this.state.widthKind!==`constant`,layerProps:{onDataBatch:e=>{this.isFinalized||n.setLoadedBatchCount(e.loadedBatchCount)}}},this.onDataUpdated(this.activeUpdate)}};function Lo(e){return{title:`Settings`,sections:[{id:`data`,name:`Data`,initiallyCollapsed:!1,settings:[{name:`rowCountKind`,label:`Rows`,type:`select`,persist:`none`,options:[{label:eo[240].label,value:`240-stream`},{label:eo[2400].label,value:`2400-stream`}]},{name:`coordinateKind`,label:`Coordinates`,type:`select`,persist:`none`,options:[{label:`Float32 XY(ZM)`,value:`float32`},{label:`Float64 XY(ZM)`,value:`float64`}]},{name:`colorKind`,label:`Colors`,type:`select`,persist:`none`,options:[{label:`Constant`,value:`none`},{label:`Row colors`,value:`row-colors`},{label:`Vertex colors`,value:`vertex-colors`}]},{name:`widthKind`,label:`Widths`,type:`select`,persist:`none`,options:[{label:`Constant`,value:`constant`},{label:`Row widths`,value:`row-widths`}]},{name:`timeKind`,label:`Time`,type:`select`,persist:`none`,options:[{label:`None`,value:`none`},{label:`XYZM coordinate`,value:`xyzm`}]},{name:`animate`,label:`Animate`,type:`boolean`,persist:`none`}]},{id:`renderer`,name:`Renderer`,initiallyCollapsed:!1,settings:[{name:`modelKind`,label:`Model`,type:`select`,persist:`none`,options:[...e?[{label:`Storage (WebGPU)`,value:`storage`}]:[],{label:`Attribute`,value:`attribute`}]}]}]}}var Ro=[199,219,245,235],zo={source:`colors`,nullValue:[199,219,245,235]},Bo={source:`widths`,nullValue:.0035};function Vo(e,t={}){let n=null,r=null,i=0,a=new p({parent:e,...h(t),views:new y({id:`main`}),initialViewState:{target:[0,0],zoom:8},controller:!0,getTooltip:Be,layers:[],onLoad:({device:e})=>o.initialize(e),onBeforeRender:({deck:e})=>{let t=n;if(t?.animate&&t.temporalEnabled){let n=performance.now(),a=(n-(r??n))/1e3;r=n,i=(i+a*.24)%Ka,Ho(e,t,i)}},onFinalize:()=>o.finalize()}),o=new Io({onDataUpdated:e=>{e.asyncIterator!==n?.asyncIterator&&(i=e.currentTime),n=e,r=null,Ho(a,e,i)}});return a}function Ho(e,t,n){e.setProps({layers:[new Ua({id:`arrow-paths`,pickable:!0,model:t.model??`auto`,data:t.asyncIterator,paths:`paths`,colors:t.colorColumn?zo:Ro,widths:t.widthColumn?Bo:.0035,currentTime:n,trailLength:t.trailLength,temporalEnabled:t.temporalEnabled,...t.layerProps})]})}var Uo=document.querySelector(`#deck-device`);Uo.value=await f(new URLSearchParams(location.search).get(`backend`));var Wo=Vo(void 0,{deviceType:Uo.value});Uo.addEventListener(`change`,()=>{Wo.finalize(),Wo=Vo(void 0,{deviceType:Uo.value})});