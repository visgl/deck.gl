import{A as e,C as t,D as n,E as r,N as i,O as a,S as o,V as s,i as c,j as l,k as u}from"./deck-example-device-DnOxv4k9.js";import{l as d,p as f}from"./expression-CkHIQlT2.js";import{g as p,v as m}from"./render-pipeline-moDcitR8.js";import{g as h}from"./webgpu-Ba8FQT5w.js";import{p as g}from"./convert-colors-CT_XV5Hw.js";import{C as _,D as v,E as y,H as b,J as x,O as S,Q as C,R as w,S as T,U as E,Y as ee,_ as te,a as ne,c as re,et as ie,f as ae,g as oe,j as se,k as ce,l as le,m as ue,nt as de,p as fe,tt as pe,u as me,v as he,x as ge,y as _e,z as ve}from"./arrow-example-panels-BCJjD7FA.js";import{i as ye,n as be,r as xe,t as D}from"./arrow-shader-layout-BXx0P0Ik.js";import{c as Se,i as Ce,r as we}from"./arrow-picking-BwyjjTQM.js";import{E as O,Gn as k,Hn as Te,Ht as Ee,Rt as De,Un as Oe,Ut as ke,Vt as A,Wt as Ae,Zt as j,hn as je,n as Me,pn as M,qn as N,rn as Ne,un as Pe,zt as Fe}from"./Arrow.dom-CcPI7lIu.js";var Ie=class{needsRedrawReason=!1;drawBatches(...e){this.draw(...e)}needsRedraw(){let e=this.needsRedrawReason;return this.needsRedrawReason=!1,e}setNeedsRedraw(e){this.needsRedrawReason||=e}};function Le({functionName:e=`getTextGlyphAlpha`,fontAtlasTexture:t=`fontAtlasTexture`,textureCoordinate:n,atlasPage:r,settings:i}){let a=ze(e);return`\
float ${a}(vec3 value) {
  return max(min(value.r, value.g), min(max(value.r, value.g), value.b));
}

float ${e}() {
  vec4 sampledColor = texture(${t}, vec3(${n}, float(${r})));
  if (${i.renderMode.expression} > 1.5) {
    vec2 atlasSize = vec2(textureSize(${t}, 0).xy);
    vec2 unitRange = vec2(${i.msdfDistanceRange}) / atlasSize;
    vec2 screenTexSize = 1.0 / fwidth(${n});
    float screenPxRange = max(0.5 * dot(unitRange, screenTexSize), 1.0);
    return clamp(screenPxRange * (${a}(sampledColor.rgb) - 0.5) + 0.5, 0.0, 1.0);
  }
  float sampledAlpha = sampledColor.a;
  if (${i.renderMode.expression} < 0.5) {
    return sampledAlpha;
  }
  return ${i.sdfSmoothing} > 0.0
    ? smoothstep(
        ${i.sdfThreshold} - ${i.sdfSmoothing},
        ${i.sdfThreshold} + ${i.sdfSmoothing},
        sampledAlpha
      )
    : step(${i.sdfThreshold}, sampledAlpha);
}
`}function Re({functionName:e=`getTextGlyphAlpha`,fontAtlasTexture:t=`fontAtlasTexture`,fontAtlasTextureSampler:n=`fontAtlasTextureSampler`,textureCoordinate:r,atlasPage:i,settings:a}){let o=ze(e),s=a.renderMode.kind===`uint`?`${a.renderMode.expression} == 2u`:`${a.renderMode.expression} > 1.5`,c=a.renderMode.kind===`uint`?`${a.renderMode.expression} == 0u`:`${a.renderMode.expression} < 0.5`;return`\
fn ${o}(value: vec3<f32>) -> f32 {
  return max(min(value.r, value.g), min(max(value.r, value.g), value.b));
}

fn ${e}(inputs : FragmentInputs) -> f32 {
  let sampledColor = textureSample(
    ${t},
    ${n},
    ${r},
    i32(${i})
  );
  if (${s}) {
    let unitRange = vec2<f32>(${a.msdfDistanceRange}) /
      vec2<f32>(textureDimensions(${t}));
    let screenTexSize = vec2<f32>(1.0) / fwidth(${r});
    let screenPxRange = max(0.5 * dot(unitRange, screenTexSize), 1.0);
    return clamp(screenPxRange * (${o}(sampledColor.rgb) - 0.5) + 0.5, 0.0, 1.0);
  }
  let sampledAlpha = sampledColor.a;
  if (${c}) {
    return sampledAlpha;
  }
  if (${a.sdfSmoothing} > 0.0) {
    return smoothstep(
      ${a.sdfThreshold} - ${a.sdfSmoothing},
      ${a.sdfThreshold} + ${a.sdfSmoothing},
      sampledAlpha
    );
  }
  return select(0.0, 1.0, sampledAlpha >= ${a.sdfThreshold});
}
`}function ze(e){return e===`getTextGlyphAlpha`?`getMedian`:`${e}Median`}var Be={renderMode:{expression:`textFontRenderMode`,kind:`float`},sdfThreshold:`textSdfThreshold`,sdfSmoothing:`textSdfSmoothing`,msdfDistanceRange:`textMsdfDistanceRange`},Ve={renderMode:{expression:`textStorageStyleConfig.fontRenderMode`,kind:`uint`},sdfThreshold:`textStorageStyleConfig.sdfThreshold`,sdfSmoothing:`textStorageStyleConfig.sdfSmoothing`,msdfDistanceRange:`textStorageStyleConfig.msdfDistanceRange`},He=`glyphOffsets`,Ue=`glyphFrames`,We=`glyphPages`,Ge=`glyphIndices`,Ke=`glyphRowIndices`,qe=`glyphClipRects`,Je=`expandedGlyphVertexData`,Ye=`compactGlyphVertexData`,Xe=Uint32Array.BYTES_PER_ELEMENT*2,Ze=Uint32Array.BYTES_PER_ELEMENT*3;Uint32Array.BYTES_PER_ELEMENT*4+Float32Array.BYTES_PER_ELEMENT*4;var Qe=4294967295,$e={attributes:[{name:`positions`,location:0,type:`vec2<f32>`,stepMode:`instance`},{name:He,location:1,type:`vec2<i32>`,stepMode:`instance`},{name:Ue,location:2,type:`vec4<u32>`,stepMode:`instance`},{name:We,location:3,type:`u32`,stepMode:`instance`}],bindings:[]},et={attributes:[...$e.attributes,{name:qe,location:4,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]},tt={attributes:[{name:He,location:0,type:`vec2<i32>`,stepMode:`instance`},{name:Ge,location:1,type:`vec2<u32>`,stepMode:`instance`}],bindings:[]},nt={attributes:[...tt.attributes,{name:Ke,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},rt={attributes:[],bindings:[]},it=`#version 300 es
precision highp float;

uniform highp sampler2DArray fontAtlasTexture;
uniform float textFontRenderMode;
uniform float textSdfThreshold;
uniform float textSdfSmoothing;
uniform float textMsdfDistanceRange;
in vec2 vTextureCoordinate;
flat in uint vAtlasPage;
out vec4 fragColor;

${Le({textureCoordinate:`vTextureCoordinate`,atlasPage:`vAtlasPage`,settings:Be})}

void main() {
  fragColor = vec4(1.0, 1.0, 1.0, getTextGlyphAlpha());
}
`,at=`
@group(0) @binding(auto) var fontAtlasTexture : texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler : sampler;
@group(0) @binding(auto) var<storage, read> textRowPositions : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowColors : array<u32>;
@group(0) @binding(auto) var<storage, read> textRowAngles : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowSizes : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowPixelOffsets : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowClipRects : array<vec4<f32>>;
@group(0) @binding(auto) var<storage, read> textRowGlyphStarts : array<u32>;
@group(0) @binding(auto) var<storage, read> textGlyphFrames : array<vec4<f32>>;

struct TextStorageStyleConfig {
  constantColor : vec4<f32>,
  constantAngleDegrees : f32,
  constantSize : f32,
  constantPixelOffset : vec2<f32>,
  useRowColors : u32,
  useRowAngles : u32,
  useRowSizes : u32,
  useRowPixelOffsets : u32,
  hasClipRects : u32,
  batchRowIndexBase : u32,
  rowStorageIndexBase : u32,
  _padding0 : u32,
  sdfThreshold : f32,
  sdfSmoothing : f32,
  fontRenderMode : u32,
  msdfDistanceRange : f32,
};

@group(0) @binding(auto) var<uniform> textStorageStyleConfig : TextStorageStyleConfig;

struct TextStorageRenderConfig {
  glyphIndexBase : u32,
  rowStart : u32,
  rowEnd : u32,
  _padding : u32,
};

@group(0) @binding(auto) var<uniform> textStorageRenderConfig : TextStorageRenderConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @builtin(instance_index) instanceIndex : u32,
  @location(0) glyphOffsets : vec2<i32>,
  @location(1) glyphIndices : vec2<u32>,
};

struct FragmentInputs {
  @builtin(position) position : vec4<f32>,
  @location(0) atlasUV : vec2<f32>,
  @location(1) color : vec4<f32>,
  @location(2) @interpolate(flat) atlasPage : u32,
};

fn getGlyphCorner(vertexIndex: u32) -> vec2<f32> {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 0.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(0.0, 1.0)
  );
  return corners[vertexIndex % 6u];
}

fn unpackLowInt16(word: u32) -> i32 {
  return i32(word << 16u) >> 16;
}

fn unpackHighInt16(word: u32) -> i32 {
  return i32(word) >> 16;
}

fn unpackClipRect(words: vec4<f32>) -> vec4<f32> {
  return words;
}

fn isGlyphVertexClipped(glyphVertexOffset: vec2<f32>, clipRect: vec4<f32>) -> bool {
  if (clipRect.z >= 0) {
    let clipMinX = clipRect.x;
    let clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    let clipMinY = clipRect.y;
    let clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

fn unpackTextColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn rotateTextOffset(offset: vec2<f32>, angleDegrees: f32) -> vec2<f32> {
  if (angleDegrees == 0.0) {
    return offset;
  }
  let angleRadians = angleDegrees * 0.017453292519943295;
  let rotation = mat2x2<f32>(
    cos(angleRadians),
    sin(angleRadians),
    -sin(angleRadians),
    cos(angleRadians)
  );
  return rotation * offset;
}

fn findRowIndex(glyphIndex : u32) -> u32 {
  var low = textStorageRenderConfig.rowStart;
  var high = textStorageRenderConfig.rowEnd;
  loop {
    if (low >= high) {
      break;
    }
    let middle = (low + high) / 2u;
    let nextRowGlyphStart = textRowGlyphStarts[middle + 1u];
    if (nextRowGlyphStart <= glyphIndex) {
      low = middle + 1u;
    } else {
      high = middle;
    }
  }
  return low;
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  let corner = getGlyphCorner(inputs.vertexIndex);
  let glyphFrame = textGlyphFrames[inputs.glyphIndices.x];
  let glyphOffset = vec2<f32>(inputs.glyphOffsets);
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let glyphIndex = textStorageRenderConfig.glyphIndexBase + inputs.instanceIndex;
  let rowIndex = findRowIndex(glyphIndex);
  let rowStorageIndex = rowIndex + textStorageStyleConfig.rowStorageIndexBase;
  var angleDegrees = textStorageStyleConfig.constantAngleDegrees;
  if (textStorageStyleConfig.useRowAngles != 0u) {
    angleDegrees = textRowAngles[rowStorageIndex];
  }
  var textSize = textStorageStyleConfig.constantSize;
  if (textStorageStyleConfig.useRowSizes != 0u) {
    textSize = textRowSizes[rowStorageIndex];
  }
  let textScale = textSize / 32.0;
  let styledGlyphVertexOffset = rotateTextOffset(glyphVertexOffset * textScale, angleDegrees);
  var pixelOffset = textStorageStyleConfig.constantPixelOffset;
  if (textStorageStyleConfig.useRowPixelOffsets != 0u) {
    pixelOffset = textRowPixelOffsets[rowStorageIndex];
  }
  let glyphPosition =
    textRowPositions[rowStorageIndex] + (styledGlyphVertexOffset + pixelOffset) * 0.001;
  var isClipped = false;
  if (textStorageStyleConfig.hasClipRects != 0u) {
    let clipRect = unpackClipRect(textRowClipRects[rowIndex]);
    isClipped = isGlyphVertexClipped(glyphVertexOffset, clipRect);
  }
  var outputs : FragmentInputs;
  outputs.position = select(
    vec4<f32>(glyphPosition, 0.0, 1.0),
    vec4<f32>(0.0),
    isClipped
  );
  outputs.atlasUV = (glyphFrame.xy + corner * glyphSize) / vec2<f32>(textureDimensions(fontAtlasTexture));
  outputs.atlasPage = inputs.glyphIndices.y;
  outputs.color = textStorageStyleConfig.constantColor;
  if (textStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackTextColor(textRowColors[rowStorageIndex]);
  }
  return outputs;
}

${Re({textureCoordinate:`inputs.atlasUV`,atlasPage:`inputs.atlasPage`,settings:Ve})}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  return vec4<f32>(inputs.color.rgb, inputs.color.a * getTextGlyphAlpha(inputs));
}
`,ot=at.replace(`@location(1) glyphIndices : vec2<u32>,`,`@location(1) glyphIndices : vec2<u32>,
  @location(2) glyphRowIndices : u32,`).replace(`let rowIndex = findRowIndex(glyphIndex);`,`let rowIndex = inputs.glyphRowIndices;`),st=`
@group(0) @binding(auto) var fontAtlasTexture : texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler : sampler;
// Dictionary text keeps row styling in row buffers, shared glyph layout in
// dictionary buffers, and uses instance_index for visible glyph occurrences.
// There is deliberately no per-visible-glyph vertex/occurrence buffer.
@group(0) @binding(auto) var<storage, read> textRowPositions : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowColors : array<u32>;
@group(0) @binding(auto) var<storage, read> textRowAngles : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowSizes : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowPixelOffsets : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowClipRects : array<vec4<f32>>;
// textRowDictionaryRecords[row] = (dictionary value index, row glyph start).
// The extra terminal record stores rowCount/invalid and total visible glyphs.
@group(0) @binding(auto) var<storage, read> textRowDictionaryRecords : array<vec2<u32>>;
// textDictionaryGlyphRanges[value] is a half-open range into
// textDictionaryGlyphRecords for one unique dictionary string.
@group(0) @binding(auto) var<storage, read> textDictionaryGlyphRanges : array<vec2<u32>>;
// textDictionaryGlyphRecords[glyph] = (packed i16 x/y layout offset, glyph id).
// Repeated rows reuse these records instead of copying glyph offsets and ids.
@group(0) @binding(auto) var<storage, read> textDictionaryGlyphRecords : array<vec2<u32>>;
@group(0) @binding(auto) var<storage, read> textGlyphFrames : array<vec4<f32>>;

struct TextStorageStyleConfig {
  constantColor : vec4<f32>,
  constantAngleDegrees : f32,
  constantSize : f32,
  constantPixelOffset : vec2<f32>,
  useRowColors : u32,
  useRowAngles : u32,
  useRowSizes : u32,
  useRowPixelOffsets : u32,
  hasClipRects : u32,
  batchRowIndexBase : u32,
  rowStorageIndexBase : u32,
  _padding0 : u32,
  sdfThreshold : f32,
  sdfSmoothing : f32,
  fontRenderMode : u32,
  msdfDistanceRange : f32,
};

@group(0) @binding(auto) var<uniform> textStorageStyleConfig : TextStorageStyleConfig;

struct TextDictionaryRenderConfig {
  glyphIndexBase : u32,
  rowStart : u32,
  rowEnd : u32,
  _padding : u32,
};

@group(0) @binding(auto) var<uniform> textDictionaryRenderConfig : TextDictionaryRenderConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @builtin(instance_index) instanceIndex : u32,
};

struct FragmentInputs {
  @builtin(position) position : vec4<f32>,
  @location(0) atlasUV : vec2<f32>,
  @location(1) color : vec4<f32>,
  @location(2) @interpolate(flat) atlasPage : u32,
};

fn getGlyphCorner(vertexIndex: u32) -> vec2<f32> {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 0.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(0.0, 1.0)
  );
  return corners[vertexIndex % 6u];
}

fn unpackLowInt16(word: u32) -> i32 {
  return i32(word << 16u) >> 16;
}

fn unpackHighInt16(word: u32) -> i32 {
  return i32(word) >> 16;
}

fn unpackClipRect(words: vec4<f32>) -> vec4<f32> {
  return words;
}

fn isGlyphVertexClipped(glyphVertexOffset: vec2<f32>, clipRect: vec4<f32>) -> bool {
  if (clipRect.z >= 0) {
    let clipMinX = clipRect.x;
    let clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    let clipMinY = clipRect.y;
    let clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

fn unpackTextColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn rotateTextOffset(offset: vec2<f32>, angleDegrees: f32) -> vec2<f32> {
  if (angleDegrees == 0.0) {
    return offset;
  }
  let angleRadians = angleDegrees * 0.017453292519943295;
  let rotation = mat2x2<f32>(
    cos(angleRadians),
    sin(angleRadians),
    -sin(angleRadians),
    cos(angleRadians)
  );
  return rotation * offset;
}

fn emptyFragmentInputs() -> FragmentInputs {
  var outputs : FragmentInputs;
  outputs.position = vec4<f32>(0.0);
  outputs.atlasUV = vec2<f32>(0.0);
  outputs.color = vec4<f32>(0.0);
  outputs.atlasPage = 0u;
  return outputs;
}

fn findRowIndex(glyphIndex: u32) -> u32 {
  // Convert a glyph occurrence index back to its row by searching row starts.
  // This replaces the older per-glyph row-index buffer.
  var low = textDictionaryRenderConfig.rowStart;
  var high = textDictionaryRenderConfig.rowEnd;
  loop {
    if (low >= high) {
      break;
    }
    let middle = (low + high) / 2u;
    let nextRowGlyphStart = textRowDictionaryRecords[middle + 1u].y;
    if (nextRowGlyphStart <= glyphIndex) {
      low = middle + 1u;
    } else {
      high = middle;
    }
  }
  return low;
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  // Each instance is one visible glyph occurrence. The occurrence is not stored;
  // glyphIndex plus the row/dictionary ranges resolves the shared glyph record.
  let glyphIndex = textDictionaryRenderConfig.glyphIndexBase + inputs.instanceIndex;
  let rowIndex = findRowIndex(glyphIndex);
  if (rowIndex >= textDictionaryRenderConfig.rowEnd) {
    return emptyFragmentInputs();
  }
  let rowDictionaryRecord = textRowDictionaryRecords[rowIndex];
  let rowGlyphStart = rowDictionaryRecord.y;
  let rowGlyphEnd = textRowDictionaryRecords[rowIndex + 1u].y;
  if (glyphIndex < rowGlyphStart || glyphIndex >= rowGlyphEnd) {
    return emptyFragmentInputs();
  }
  let dictionaryGlyphOffset = glyphIndex - rowGlyphStart;
  let dictionaryIndex = rowDictionaryRecord.x;
  if (dictionaryIndex == ${Qe}u) {
    return emptyFragmentInputs();
  }
  let dictionaryGlyphRange = textDictionaryGlyphRanges[dictionaryIndex];
  let dictionaryGlyphIndex = dictionaryGlyphRange.x + dictionaryGlyphOffset;
  if (dictionaryGlyphIndex >= dictionaryGlyphRange.y) {
    return emptyFragmentInputs();
  }

  let corner = getGlyphCorner(inputs.vertexIndex);
  let glyphRecord = textDictionaryGlyphRecords[dictionaryGlyphIndex];
  let glyphId = glyphRecord.y & 0xffffu;
  let glyphPage = glyphRecord.y >> 16u;
  let glyphFrame = textGlyphFrames[glyphId];
  let glyphOffset = vec2<f32>(
    f32(unpackLowInt16(glyphRecord.x)),
    f32(unpackHighInt16(glyphRecord.x))
  );
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let rowStorageIndex = rowIndex + textStorageStyleConfig.rowStorageIndexBase;
  var angleDegrees = textStorageStyleConfig.constantAngleDegrees;
  if (textStorageStyleConfig.useRowAngles != 0u) {
    angleDegrees = textRowAngles[rowStorageIndex];
  }
  var textSize = textStorageStyleConfig.constantSize;
  if (textStorageStyleConfig.useRowSizes != 0u) {
    textSize = textRowSizes[rowStorageIndex];
  }
  let textScale = textSize / 32.0;
  let styledGlyphVertexOffset = rotateTextOffset(glyphVertexOffset * textScale, angleDegrees);
  var pixelOffset = textStorageStyleConfig.constantPixelOffset;
  if (textStorageStyleConfig.useRowPixelOffsets != 0u) {
    pixelOffset = textRowPixelOffsets[rowStorageIndex];
  }
  let glyphPosition =
    textRowPositions[rowStorageIndex] + (styledGlyphVertexOffset + pixelOffset) * 0.001;
  var isClipped = false;
  if (textStorageStyleConfig.hasClipRects != 0u) {
    let clipRect = unpackClipRect(textRowClipRects[rowIndex]);
    isClipped = isGlyphVertexClipped(glyphVertexOffset, clipRect);
  }
  var outputs : FragmentInputs;
  outputs.position = select(
    vec4<f32>(glyphPosition, 0.0, 1.0),
    vec4<f32>(0.0),
    isClipped
  );
  outputs.atlasUV = (glyphFrame.xy + corner * glyphSize) / vec2<f32>(textureDimensions(fontAtlasTexture));
  outputs.atlasPage = glyphPage;
  outputs.color = textStorageStyleConfig.constantColor;
  if (textStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackTextColor(textRowColors[rowStorageIndex]);
  }
  return outputs;
}

${Re({textureCoordinate:`inputs.atlasUV`,atlasPage:`inputs.atlasPage`,settings:Ve})}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  return vec4<f32>(inputs.color.rgb, inputs.color.a * getTextGlyphAlpha(inputs));
}
`,ct=[`sint8`,`sint16`,`sint32`,`uint8`,`uint16`,`uint32`],lt=[`value-list<uint8>`,...ct],ut=[{columnName:`positions`,kind:`positions`,required:!0,formats:[`float32x2`]},{columnName:`texts`,kind:`text`,required:!0,formats:lt},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`,`vertex-list<unorm8x4>`]},{columnName:`angles`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`sizes`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`pixelOffsets`,kind:`positions`,required:!1,formats:[`float32x2`]},{columnName:`clipRects`,kind:`positions`,required:!1,formats:[`float32x4`]}],dt=[{columnName:`positions`,kind:`positions`,required:!0,formats:[`float32x2`]},{columnName:`texts`,kind:`text`,required:!0,formats:lt},{columnName:`colors`,kind:`colors`,required:!1,formats:[`unorm8x4`]},{columnName:`angles`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`sizes`,kind:`scalars`,required:!1,formats:[`float32`]},{columnName:`pixelOffsets`,kind:`positions`,required:!1,formats:[`float32x2`]},{columnName:`textAnchors`,kind:`scalars`,required:!1,formats:[`uint8`]},{columnName:`alignmentBaselines`,kind:`scalars`,required:!1,formats:[`uint8`]},{columnName:`clipRects`,kind:`positions`,required:!1,formats:[`float32x4`]}],ft=[{columnName:`positions`,kind:`positions`,required:!0,formats:[`float32x2`]},{columnName:`texts`,kind:`text`,required:!0,formats:ct},...dt.slice(2)];function pt(e){mt(`TextStorageModel`,dt,e)}function mt(e,t,n){let r=Object.fromEntries(t.map(e=>[e.columnName,n[e.columnName]]));pe(e,t,r);let i=n.positions.length;for(let n of t){let t=r[n.columnName];if(t&&t.length!==i)throw Error(`${e} ${n.columnName} rows must match positions rows (${t.length} !== ${i})`)}}var ht=class extends ie{static gpuInputSchema=ut;attributeStates;get attributeState(){return this.attributeStates[0]}constructor(e,t){let{attributeState:n,...r}=t;super(e,{...n.modelProps,...r}),this.attributeStates=[n]}addState(e){this.attributeStates.push(e),this.setNeedsRedraw(`Text attribute batch appended`)}draw(e,t){return t?.parameters?this._withDrawParameters(e,t.parameters,()=>this.drawTextAttributeModelBatches(e)):this.drawTextAttributeModelBatches(e)}drawTextAttributeModelBatches(t){let n=!0;try{for(let r of this.attributeStates){let i=r.modelProps.table;for(let[a,o]of r.renderBatches.entries()){let r=i.batches[a];this.setAttributes({...e(r.bufferLayout,r.gpuData),[Je]:o.expandedGlyphVertexData},{byteOffsets:l(r.bufferLayout,r.gpuData)}),this.setInstanceCount(o.glyphCount),n=super.draw(t)&&n}}}finally{let t=this.attributeState.modelProps.table?.batches[0];this.setAttributes({...t?e(t.bufferLayout,t.gpuData):{},[Je]:this.attributeState.expandedGlyphVertexData},{byteOffsets:t?l(t.bufferLayout,t.gpuData):{}}),this.setInstanceCount(this.attributeStates.reduce((e,t)=>e+t.glyphLayout.glyphCount,0))}return n}};function gt(e){let t=e.batches[0];if(!t)throw Error(`TextStorageState requires at least one row-binding batch`);return t}function _t(e){let t=e.renderBatches[0];if(!t)throw Error(`TextStorageState requires at least one render batch`);return t}function vt(e){if(!e.rowGlyphStartsBuffer)throw Error(`TextStorageState batch is missing row glyph starts`);return e.rowGlyphStartsBuffer}function yt(e){let t=e.batches[0];if(!t)throw Error(`TextDictionaryState requires at least one row-binding batch`);return t}function bt(e){let t=e.renderBatches[0];if(!t)throw Error(`TextDictionaryState requires at least one render batch`);return t}function xt(e,t){let n=e;if(n._areBindingsLoading()||(n._syncAttachmentFormats(t),n.pipeline=n._updatePipeline(),n.pipeline.isErrored))return!1;let r=n.vertexArray.indexBuffer,i=r?r.byteLength/(r.indexType===`uint32`?4:2):void 0;return n.pipeline.draw({renderPass:t,vertexArray:n.vertexArray,isInstanced:n.isInstanced,vertexCount:n.vertexCount,instanceCount:n.instanceCount,indexCount:i,transformFeedback:n.transformFeedback||void 0,bindings:n._getBindings(),bindGroups:n._getBindGroups(),_bindGroupCacheKeys:n._getBindGroupCacheKeys(),uniforms:n.props.uniforms,parameters:n.parameters})}function St(e,t){if(e.type!==`webgpu`)throw Error(`${t} is WebGPU-only`)}function Ct(e){if(e.storageState.renderBatches.length===1)return e.drawModelBatch();let t=!0,n=e.model.device.type===`webgpu`&&e.storageState.renderBatches.length>1;n&&e.model.updateShaderInputs();for(let r of e.storageState.renderBatches){let i=e.storageState.batches[r.rowBindingBatchIndex];if(!i)throw Error(e.missingBatchError);e.prepareBatch(i,r),e.model.setInstanceCount(r.glyphCount),t=(n?xt(e.model,e.renderPass):e.drawModelBatch())&&t}return e.restoreFirstBatch(),e.model.setInstanceCount(e.storageState.glyphCount),t}var wt=class extends n{static gpuInputSchema=dt;storageStates;get storageState(){return this.storageStates[0]}renderProps;constructor(e,t){St(e,`TextStorageModel`);let{storageState:n,...r}=t;super(e,Tt(r,n)),this.renderProps=r,this.storageStates=[n]}addState(e){this.storageStates.push(e),this.setNeedsRedraw(`Text storage batch appended`)}draw(e,t){return t?.parameters?this._withDrawParameters(e,t.parameters,()=>this.drawTextStorageModelBatches(e)):this.drawTextStorageModelBatches(e)}drawTextStorageModelBatches(e){let t=!0;for(let n of this.storageStates){let r=gt(n),i=_t(n);this.setAttributes({[Ye]:i.compactGlyphVertexData}),this.setBindings(kt(this.renderProps,n,r,i)),this.setInstanceCount(i.glyphCount),t=Ct({model:this,renderPass:e,storageState:n,missingBatchError:`TextStorageModel render batch is missing its row-binding batch`,drawModelBatch:()=>super.draw(e),prepareBatch:(e,t)=>{this.setAttributes({compactGlyphVertexData:t.compactGlyphVertexData}),this.setBindings(kt(this.renderProps,n,e,t))},restoreFirstBatch:()=>{let e=gt(n),t=_t(n);this.setAttributes({compactGlyphVertexData:t.compactGlyphVertexData}),this.setBindings(kt(this.renderProps,n,e,t))}})&&t}let n=gt(this.storageState),r=_t(this.storageState);return this.setAttributes({[Ye]:r.compactGlyphVertexData}),this.setBindings(kt(this.renderProps,this.storageState,n,r)),this.setInstanceCount(this.storageStates.reduce((e,t)=>e+t.glyphCount,0)),t}};function Tt(e,t){let n=_t(t),r=t.hasGlyphRowIndices===!0;return{...e,source:e.source??Dt(t),shaderLayout:e.shaderLayout??Ot(t),bindings:kt(e,t,gt(t),n),attributes:{...e.attributes||{},[Ye]:n.compactGlyphVertexData},bufferLayout:[...e.bufferLayout||[],{name:Ye,stepMode:`instance`,byteStride:r?Ze:Xe,attributes:[{attribute:He,format:`sint16x2`,byteOffset:0},{attribute:Ge,format:`uint16x2`,byteOffset:Uint32Array.BYTES_PER_ELEMENT},...r?[{attribute:Ke,format:`uint32`,byteOffset:Uint32Array.BYTES_PER_ELEMENT*2}]:[]]}],vertexCount:e.vertexCount??6,instanceCount:n.glyphCount}}var Et=class extends wt{constructor(e,t){if(t.storageState.hasGlyphRowIndices!==!0)throw Error(`TextRowIndexedStorageModel requires hasGlyphRowIndices`);super(e,t)}};function Dt(e){return e.hasGlyphRowIndices===!0?ot:at}function Ot(e){return e.hasGlyphRowIndices===!0?nt:tt}function kt(e,t,n,r){return{...e.bindings||{},textRowPositions:n.rowPositionsBuffer,textRowColors:n.rowColorsBuffer,textRowAngles:n.rowAnglesBuffer,textRowSizes:n.rowSizesBuffer,textRowPixelOffsets:n.rowPixelOffsetsBuffer,textRowClipRects:n.rowClipRectsBuffer,textRowGlyphStarts:vt(n),textGlyphFrames:t.glyphFramesBuffer,textStorageStyleConfig:n.styleConfigBuffer,textStorageRenderConfig:r.storageRenderConfigBuffer,...t.atlasTexture?{fontAtlasTexture:t.atlasTexture}:{}}}var At=class extends n{static gpuInputSchema=ft;storageStates;get storageState(){return this.storageStates[0]}renderProps;constructor(e,t){St(e,`TextDictionaryModel`);let{storageState:n,...r}=t;super(e,jt(r,n)),this.renderProps=r,this.storageStates=[n]}addState(e){this.storageStates.push(e),this.setNeedsRedraw(`Text dictionary batch appended`)}draw(e,t){return t?.parameters?this._withDrawParameters(e,t.parameters,()=>this.drawTextDictionaryModelBatches(e)):this.drawTextDictionaryModelBatches(e)}drawTextDictionaryModelBatches(e){let t=!0;for(let n of this.storageStates){let r=yt(n),i=bt(n);this.setBindings(Mt(this.renderProps,n,r,i)),this.setInstanceCount(i.glyphCount),t=Ct({model:this,renderPass:e,storageState:n,missingBatchError:`TextDictionaryModel render batch is missing its row-binding batch`,drawModelBatch:()=>super.draw(e),prepareBatch:(e,t)=>{this.setBindings(Mt(this.renderProps,n,e,t))},restoreFirstBatch:()=>{let e=yt(n),t=bt(n);this.setBindings(Mt(this.renderProps,n,e,t))}})&&t}let n=yt(this.storageState),r=bt(this.storageState);return this.setBindings(Mt(this.renderProps,this.storageState,n,r)),this.setInstanceCount(this.storageStates.reduce((e,t)=>e+t.glyphCount,0)),t}};function jt(e,t){let n=bt(t);return{...e,source:e.source??st,shaderLayout:e.shaderLayout??rt,bindings:Mt(e,t,yt(t),n),attributes:e.attributes??{},bufferLayout:e.bufferLayout??[],vertexCount:e.vertexCount??6,instanceCount:n.glyphCount}}function Mt(e,t,n,r){return{...e.bindings||{},textRowPositions:n.rowPositionsBuffer,textRowColors:n.rowColorsBuffer,textRowAngles:n.rowAnglesBuffer,textRowSizes:n.rowSizesBuffer,textRowPixelOffsets:n.rowPixelOffsetsBuffer,textRowClipRects:n.rowClipRectsBuffer,textRowDictionaryRecords:n.rowDictionaryRecordsBuffer,textDictionaryGlyphRanges:n.dictionaryGlyphRangesBuffer,textDictionaryGlyphRecords:n.dictionaryGlyphRecordsBuffer,textGlyphFrames:n.glyphFramesBuffer,textStorageStyleConfig:n.styleConfigBuffer,textDictionaryRenderConfig:r.dictionaryRenderConfigBuffer,...t.atlasTexture?{fontAtlasTexture:t.atlasTexture}:{}}}var Nt={rowByteRanges:`utf8RowByteRanges`,utf8Bytes:`utf8Bytes`,mapStorage:`utf8MapStorage`};function Pt(e={}){let t=It(e),n=e.group??0,r=e.firstLocation??0;return[{name:t.rowByteRanges,type:`read-only-storage`,group:n,location:r},{name:t.utf8Bytes,type:`read-only-storage`,group:n,location:r+1},{name:t.mapStorage,type:`read-only-storage`,group:n,location:r+2}]}function Ft(e){let t=It(e),n=e.group??0,r=e.firstLocation??0;return`
@group(${n}) @binding(${r}) var<storage, read> ${t.rowByteRanges} : array<vec2<u32>>;
@group(${n}) @binding(${r+1}) var<storage, read> ${t.utf8Bytes} : array<u32>;
@group(${n}) @binding(${r+2}) var<storage, read> ${t.mapStorage} : array<vec2<u32>>;

fn getGpuUtf8MapRowByteRange(rowIndex: u32) -> vec2<u32> {
  return ${t.rowByteRanges}[rowIndex];
}

fn readGpuUtf8MapByte(byteIndex: u32) -> u32 {
  let word = ${t.utf8Bytes}[byteIndex >> 2u];
  let byteShift = (byteIndex & 3u) << 3u;
  return (word >> byteShift) & 0xffu;
}

fn isGpuUtf8MapCodePointStart(firstByte: u32) -> bool {
  return (firstByte & 0xc0u) != 0x80u;
}

fn decodeGpuUtf8MapCodePoint(byteIndex: u32) -> u32 {
  let firstByte = readGpuUtf8MapByte(byteIndex);
  if ((firstByte & 0x80u) == 0u) {
    return firstByte;
  }
  if ((firstByte & 0xe0u) == 0xc0u) {
    return ((firstByte & 0x1fu) << 6u) | (readGpuUtf8MapByte(byteIndex + 1u) & 0x3fu);
  }
  if ((firstByte & 0xf0u) == 0xe0u) {
    return
      ((firstByte & 0x0fu) << 12u) |
      ((readGpuUtf8MapByte(byteIndex + 1u) & 0x3fu) << 6u) |
      (readGpuUtf8MapByte(byteIndex + 2u) & 0x3fu);
  }
  if ((firstByte & 0xf8u) == 0xf0u) {
    return
      ((firstByte & 0x07u) << 18u) |
      ((readGpuUtf8MapByte(byteIndex + 1u) & 0x3fu) << 12u) |
      ((readGpuUtf8MapByte(byteIndex + 2u) & 0x3fu) << 6u) |
      (readGpuUtf8MapByte(byteIndex + 3u) & 0x3fu);
  }
  return 0xfffdu;
}

fn mapGpuUtf8CodePoint(codePoint: u32) -> u32 {
  let mapEntryCount = ${e.mapEntryCountExpression};
  var mapEntryIndex = 0u;
  loop {
    if (mapEntryIndex >= mapEntryCount) {
      break;
    }
    let mapEntry = ${t.mapStorage}[mapEntryIndex];
    if (mapEntry.x == codePoint) {
      return mapEntry.y;
    }
    mapEntryIndex += 1u;
  }
  return 0u;
}
`}function It(e){return{rowByteRanges:e.rowByteRanges??Nt.rowByteRanges,utf8Bytes:e.utf8Bytes??Nt.utf8Bytes,mapStorage:e.mapStorage??Nt.mapStorage}}function Lt(e,t=0){return e.type===`webgpu`&&e.limits.maxStorageBuffersPerShaderStage>=7+t}function Rt(e){return e.type===`webgpu`&&e.limits.maxStorageBuffersPerShaderStage>=10}var zt=`
fn packGlyphPageAndId(glyphId: u32) -> u32 {
  return ((textGlyphPages[glyphId] & 0xffffu) << 16u) | (glyphId & 0xffffu);
}

fn getGlyphKerningOffset(firstGlyphId: u32, secondGlyphId: u32) -> i32 {
  var low = 0u;
  var high = arrayLength(&textGlyphKernings);
  loop {
    if (low >= high) {
      return 0i;
    }
    let middle = (low + high) / 2u;
    let pair = textGlyphKernings[middle];
    let pairFirst = u32(max(pair.x, 0));
    let pairSecond = u32(max(pair.y, 0));
    if (pairFirst < firstGlyphId || (pairFirst == firstGlyphId && pairSecond < secondGlyphId)) {
      low = middle + 1u;
      continue;
    }
    if (pairFirst > firstGlyphId || (pairFirst == firstGlyphId && pairSecond > secondGlyphId)) {
      high = middle;
      continue;
    }
    return pair.z;
  }
}
`,Bt=`
@group(0) @binding(0) var<storage, read> textGlyphRanges : array<vec2<u32>>;
@group(0) @binding(1) var<storage, read> textGlyphIds : array<u32>;
@group(0) @binding(2) var<storage, read> textGlyphMetrics : array<vec4<i32>>;
@group(0) @binding(3) var<storage, read> textGlyphPages : array<u32>;
@group(0) @binding(4) var<storage, read> textGlyphKernings : array<vec4<i32>>;
@group(0) @binding(5) var<storage, read> textExpansionConfig : array<i32>;
struct GeneratedGlyphVertex {
  glyphOffsets : u32,
  glyphIndices : u32,
}
@group(0) @binding(6) var<storage, read_write> generatedGlyphVertices : array<GeneratedGlyphVertex>;
@group(0) @binding(7) var<storage, read> textRowTextAnchors : array<u32>;
@group(0) @binding(8) var<storage, read> textRowAlignmentBaselines : array<u32>;

${zt}

fn unpackGlyphId(glyphIndex: u32) -> u32 {
  let word = textGlyphIds[glyphIndex >> 1u];
  return select(word & 0xffffu, word >> 16u, (glyphIndex & 1u) == 1u);
}

fn packSignedInt16Pair(lowerValue: i32, upperValue: i32) -> u32 {
  return (u32(lowerValue) & 0xffffu) | ((u32(upperValue) & 0xffffu) << 16u);
}

fn getTextAnchor(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[3], 0));
  if (textExpansionConfig[5] != 0) {
    let packedAnchorWord = textRowTextAnchors[rowStorageIndex >> 2u];
    return (packedAnchorWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[4], 0));
}

fn getAlignmentBaseline(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[3], 0));
  if (textExpansionConfig[7] != 0) {
    let packedBaselineWord = textRowAlignmentBaselines[rowStorageIndex >> 2u];
    return (packedBaselineWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[6], 0));
}

fn getAnchorShift(width: i32, textAnchor: u32) -> i32 {
  if (textAnchor == 1u) { return -(width / 2i); }
  if (textAnchor == 2u) { return -width; }
  return 0i;
}

fn getBaselineShift(alignmentBaseline: u32) -> i32 {
  let halfLineHeight = textExpansionConfig[8] / 2i;
  if (alignmentBaseline == 1u) { return halfLineHeight; }
  if (alignmentBaseline == 2u) { return -halfLineHeight; }
  return 0i;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  let labelCount = u32(max(textExpansionConfig[1], 0));
  if (rowIndex >= labelCount) {
    return;
  }

  let glyphRange = textGlyphRanges[rowIndex];
  let baselineOffsetY = textExpansionConfig[0];
  var width = 0i;
  var previousGlyphId = 0u;
  var glyphIndex = glyphRange.x;
  loop {
    if (glyphIndex >= glyphRange.y) {
      break;
    }
    let glyphId = unpackGlyphId(glyphIndex);
    let metrics = textGlyphMetrics[glyphId];
    width += getGlyphKerningOffset(previousGlyphId, glyphId) + metrics.z;
    previousGlyphId = glyphId;
    glyphIndex += 1u;
  }
  let anchorShift = getAnchorShift(width, getTextAnchor(rowIndex));
  let baselineShift = getBaselineShift(getAlignmentBaseline(rowIndex));
  glyphIndex = glyphRange.x;
  width = 0i;
  previousGlyphId = 0u;
  loop {
    if (glyphIndex >= glyphRange.y) { break; }
    let glyphId = unpackGlyphId(glyphIndex);
    let metrics = textGlyphMetrics[glyphId];
    width += getGlyphKerningOffset(previousGlyphId, glyphId);
    generatedGlyphVertices[glyphIndex] = GeneratedGlyphVertex(
      packSignedInt16Pair(
        width + metrics.x + anchorShift,
        baselineOffsetY + baselineShift + metrics.y
      ),
      packGlyphPageAndId(glyphId)
    );
    width += metrics.z;
    previousGlyphId = glyphId;
    glyphIndex += 1u;
  }
}
`,Vt=an(Bt,`rowIndex + u32(max(textExpansionConfig[2], 0))`),Ht={bindings:[{name:`textGlyphRanges`,type:`read-only-storage`,group:0,location:0},{name:`textGlyphIds`,type:`read-only-storage`,group:0,location:1},{name:`textGlyphMetrics`,type:`read-only-storage`,group:0,location:2},{name:`textGlyphPages`,type:`read-only-storage`,group:0,location:3},{name:`textGlyphKernings`,type:`read-only-storage`,group:0,location:4},{name:`textExpansionConfig`,type:`read-only-storage`,group:0,location:5},{name:`generatedGlyphVertices`,type:`storage`,group:0,location:6},{name:`textRowTextAnchors`,type:`read-only-storage`,group:0,location:7},{name:`textRowAlignmentBaselines`,type:`read-only-storage`,group:0,location:8}],attributes:[]};function Ut(e,t,n){let r=e,i=new Set;return t||(r=r.replace(`@group(0) @binding(7) var<storage, read> textRowTextAnchors : array<u32>;
`,``).replace(`fn getTextAnchor(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[3], 0));
  if (textExpansionConfig[5] != 0) {
    let packedAnchorWord = textRowTextAnchors[rowStorageIndex >> 2u];
    return (packedAnchorWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[4], 0));
}`,`fn getTextAnchor(rowIndex: u32) -> u32 {
  return u32(max(textExpansionConfig[4], 0));
}`),i.add(`textRowTextAnchors`)),n||(r=r.replace(`@group(0) @binding(8) var<storage, read> textRowAlignmentBaselines : array<u32>;
`,``).replace(`fn getAlignmentBaseline(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[3], 0));
  if (textExpansionConfig[7] != 0) {
    let packedBaselineWord = textRowAlignmentBaselines[rowStorageIndex >> 2u];
    return (packedBaselineWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[6], 0));
}`,`fn getAlignmentBaseline(rowIndex: u32) -> u32 {
  return u32(max(textExpansionConfig[6], 0));
}`),i.add(`textRowAlignmentBaselines`)),{source:r,shaderLayout:{...Ht,bindings:Ht.bindings.filter(e=>!i.has(e.name))}}}var Wt={rowByteRanges:`textRowByteRanges`,utf8Bytes:`textUtf8Bytes`,mapStorage:`textGlyphLookup`,mapEntryCountExpression:`u32(max(textExpansionConfig[2], 0))`},Gt=`
${Ft(Wt)}
@group(0) @binding(3) var<storage, read> textGlyphMetrics : array<vec4<i32>>;
@group(0) @binding(4) var<storage, read> textGlyphPages : array<u32>;
@group(0) @binding(5) var<storage, read> textGlyphKernings : array<vec4<i32>>;
@group(0) @binding(6) var<storage, read> textExpansionConfig : array<i32>;
struct GeneratedGlyphVertex {
  glyphOffsets : u32,
  glyphIndices : u32,
}
@group(0) @binding(7) var<storage, read_write> generatedGlyphVertices : array<GeneratedGlyphVertex>;
@group(0) @binding(8) var<storage, read> textRowTextAnchors : array<u32>;
@group(0) @binding(9) var<storage, read> textRowAlignmentBaselines : array<u32>;

${zt}

fn packSignedInt16Pair(lowerValue: i32, upperValue: i32) -> u32 {
  return (u32(lowerValue) & 0xffffu) | ((u32(upperValue) & 0xffffu) << 16u);
}

fn getTextAnchor(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[4], 0));
  if (textExpansionConfig[6] != 0) {
    let packedAnchorWord = textRowTextAnchors[rowStorageIndex >> 2u];
    return (packedAnchorWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[5], 0));
}

fn getAlignmentBaseline(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[4], 0));
  if (textExpansionConfig[8] != 0) {
    let packedBaselineWord = textRowAlignmentBaselines[rowStorageIndex >> 2u];
    return (packedBaselineWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[7], 0));
}

fn getAnchorShift(width: i32, textAnchor: u32) -> i32 {
  if (textAnchor == 1u) { return -(width / 2i); }
  if (textAnchor == 2u) { return -width; }
  return 0i;
}

fn getBaselineShift(alignmentBaseline: u32) -> i32 {
  let halfLineHeight = textExpansionConfig[9] / 2i;
  if (alignmentBaseline == 1u) { return halfLineHeight; }
  if (alignmentBaseline == 2u) { return -halfLineHeight; }
  return 0i;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  let labelCount = u32(max(textExpansionConfig[1], 0));
  if (rowIndex >= labelCount) {
    return;
  }

  let rowByteRange = getGpuUtf8MapRowByteRange(rowIndex);
  let baselineOffsetY = textExpansionConfig[0];
  var width = 0i;
  var previousGlyphId = 0u;
  var byteIndex = rowByteRange.x;
  loop {
    if (byteIndex >= rowByteRange.y) {
      break;
    }
    let firstByte = readGpuUtf8MapByte(byteIndex);
    if (isGpuUtf8MapCodePointStart(firstByte)) {
      let glyphId = mapGpuUtf8CodePoint(decodeGpuUtf8MapCodePoint(byteIndex));
      let metrics = textGlyphMetrics[glyphId];
      width += getGlyphKerningOffset(previousGlyphId, glyphId) + metrics.z;
      previousGlyphId = glyphId;
    }
    byteIndex += 1u;
  }
  let anchorShift = getAnchorShift(width, getTextAnchor(rowIndex));
  let baselineShift = getBaselineShift(getAlignmentBaseline(rowIndex));
  let outputByteBase = u32(max(textExpansionConfig[10], 0));
  width = 0i;
  previousGlyphId = 0u;
  byteIndex = rowByteRange.x;
  loop {
    if (byteIndex >= rowByteRange.y) { break; }
    let firstByte = readGpuUtf8MapByte(byteIndex);
    if (isGpuUtf8MapCodePointStart(firstByte)) {
      let glyphId = mapGpuUtf8CodePoint(decodeGpuUtf8MapCodePoint(byteIndex));
      let metrics = textGlyphMetrics[glyphId];
      width += getGlyphKerningOffset(previousGlyphId, glyphId);
      generatedGlyphVertices[byteIndex - outputByteBase] = GeneratedGlyphVertex(
        packSignedInt16Pair(
          width + metrics.x + anchorShift,
          baselineOffsetY + baselineShift + metrics.y
        ),
        packGlyphPageAndId(glyphId)
      );
      width += metrics.z;
      previousGlyphId = glyphId;
    }
    byteIndex += 1u;
  }
}
`,Kt=an(Gt,`rowIndex + u32(max(textExpansionConfig[3], 0))`),qt={bindings:[...Pt(Wt),{name:`textGlyphMetrics`,type:`read-only-storage`,group:0,location:3},{name:`textGlyphPages`,type:`read-only-storage`,group:0,location:4},{name:`textGlyphKernings`,type:`read-only-storage`,group:0,location:5},{name:`textExpansionConfig`,type:`read-only-storage`,group:0,location:6},{name:`generatedGlyphVertices`,type:`storage`,group:0,location:7},{name:`textRowTextAnchors`,type:`read-only-storage`,group:0,location:8},{name:`textRowAlignmentBaselines`,type:`read-only-storage`,group:0,location:9}],attributes:[]};an(`
@group(0) @binding(0) var<storage, read> textDictionaryValueByteRanges : array<vec2<u32>>;
@group(0) @binding(1) var<storage, read> textDictionaryUtf8Bytes : array<u32>;
@group(0) @binding(2) var<storage, read> textRowDictionaryIndices : array<u32>;
@group(0) @binding(3) var<storage, read> textRowOutputGlyphRanges : array<vec2<u32>>;
@group(0) @binding(4) var<storage, read> textGlyphLookup : array<vec2<u32>>;
@group(0) @binding(5) var<storage, read> textGlyphMetrics : array<vec4<i32>>;
@group(0) @binding(6) var<storage, read> textGlyphPages : array<u32>;
@group(0) @binding(7) var<storage, read> textGlyphKernings : array<vec4<i32>>;
@group(0) @binding(8) var<storage, read> textExpansionConfig : array<i32>;
struct GeneratedGlyphVertex {
  glyphOffsets : u32,
  glyphIndices : u32,
}
@group(0) @binding(9) var<storage, read_write> generatedGlyphVertices : array<GeneratedGlyphVertex>;
@group(0) @binding(10) var<storage, read> textRowTextAnchors : array<u32>;
@group(0) @binding(11) var<storage, read> textRowAlignmentBaselines : array<u32>;

${zt}

fn readDictionaryUtf8Byte(byteIndex: u32) -> u32 {
  let word = textDictionaryUtf8Bytes[byteIndex >> 2u];
  let byteShift = (byteIndex & 3u) << 3u;
  return (word >> byteShift) & 0xffu;
}

fn isDictionaryUtf8CodePointStart(firstByte: u32) -> bool {
  return (firstByte & 0xc0u) != 0x80u;
}

fn decodeDictionaryUtf8CodePoint(byteIndex: u32) -> u32 {
  let firstByte = readDictionaryUtf8Byte(byteIndex);
  if ((firstByte & 0x80u) == 0u) {
    return firstByte;
  }
  if ((firstByte & 0xe0u) == 0xc0u) {
    return ((firstByte & 0x1fu) << 6u) | (readDictionaryUtf8Byte(byteIndex + 1u) & 0x3fu);
  }
  if ((firstByte & 0xf0u) == 0xe0u) {
    return
      ((firstByte & 0x0fu) << 12u) |
      ((readDictionaryUtf8Byte(byteIndex + 1u) & 0x3fu) << 6u) |
      (readDictionaryUtf8Byte(byteIndex + 2u) & 0x3fu);
  }
  if ((firstByte & 0xf8u) == 0xf0u) {
    return
      ((firstByte & 0x07u) << 18u) |
      ((readDictionaryUtf8Byte(byteIndex + 1u) & 0x3fu) << 12u) |
      ((readDictionaryUtf8Byte(byteIndex + 2u) & 0x3fu) << 6u) |
      (readDictionaryUtf8Byte(byteIndex + 3u) & 0x3fu);
  }
  return 0xfffdu;
}

fn mapDictionaryUtf8CodePoint(codePoint: u32) -> u32 {
  let mapEntryCount = u32(max(textExpansionConfig[2], 0));
  var mapEntryIndex = 0u;
  loop {
    if (mapEntryIndex >= mapEntryCount) {
      break;
    }
    let mapEntry = textGlyphLookup[mapEntryIndex];
    if (mapEntry.x == codePoint) {
      return mapEntry.y;
    }
    mapEntryIndex += 1u;
  }
  return 0u;
}

fn packSignedInt16Pair(lowerValue: i32, upperValue: i32) -> u32 {
  return (u32(lowerValue) & 0xffffu) | ((u32(upperValue) & 0xffffu) << 16u);
}

fn getTextAnchor(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[4], 0));
  if (textExpansionConfig[7] != 0) {
    let packedAnchorWord = textRowTextAnchors[rowStorageIndex >> 2u];
    return (packedAnchorWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[6], 0));
}

fn getAlignmentBaseline(rowIndex: u32) -> u32 {
  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[4], 0));
  if (textExpansionConfig[9] != 0) {
    let packedBaselineWord = textRowAlignmentBaselines[rowStorageIndex >> 2u];
    return (packedBaselineWord >> ((rowStorageIndex & 3u) * 8u)) & 0xffu;
  }
  return u32(max(textExpansionConfig[8], 0));
}

fn getAnchorShift(width: i32, textAnchor: u32) -> i32 {
  if (textAnchor == 1u) { return -(width / 2i); }
  if (textAnchor == 2u) { return -width; }
  return 0i;
}

fn getBaselineShift(alignmentBaseline: u32) -> i32 {
  let halfLineHeight = textExpansionConfig[10] / 2i;
  if (alignmentBaseline == 1u) { return halfLineHeight; }
  if (alignmentBaseline == 2u) { return -halfLineHeight; }
  return 0i;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  let labelCount = u32(max(textExpansionConfig[1], 0));
  if (rowIndex >= labelCount) {
    return;
  }

  let rowStorageIndex = rowIndex + u32(max(textExpansionConfig[4], 0));
  let dictionaryIndex = textRowDictionaryIndices[rowStorageIndex];
  if (dictionaryIndex == 0xffffffffu) {
    return;
  }

  let rowOutputRange = textRowOutputGlyphRanges[rowStorageIndex];
  let outputGlyphIndexBase = u32(max(textExpansionConfig[5], 0));
  let outputGlyphStart = select(0u, rowOutputRange.x - outputGlyphIndexBase, rowOutputRange.x >= outputGlyphIndexBase);
  let dictionaryByteRange = textDictionaryValueByteRanges[dictionaryIndex];
  let baselineOffsetY = textExpansionConfig[0];
  var width = 0i;
  var previousGlyphId = 0u;
  var byteIndex = dictionaryByteRange.x;
  loop {
    if (byteIndex >= dictionaryByteRange.y) {
      break;
    }
    let firstByte = readDictionaryUtf8Byte(byteIndex);
    if (isDictionaryUtf8CodePointStart(firstByte)) {
      let glyphId = mapDictionaryUtf8CodePoint(decodeDictionaryUtf8CodePoint(byteIndex));
      let metrics = textGlyphMetrics[glyphId];
      width += getGlyphKerningOffset(previousGlyphId, glyphId) + metrics.z;
      previousGlyphId = glyphId;
    }
    byteIndex += 1u;
  }
  let anchorShift = getAnchorShift(width, getTextAnchor(rowIndex));
  let baselineShift = getBaselineShift(getAlignmentBaseline(rowIndex));
  width = 0i;
  previousGlyphId = 0u;
  byteIndex = dictionaryByteRange.x;
  var outputGlyphIndex = outputGlyphStart;
  loop {
    if (byteIndex >= dictionaryByteRange.y) { break; }
    let firstByte = readDictionaryUtf8Byte(byteIndex);
    if (isDictionaryUtf8CodePointStart(firstByte)) {
      let glyphId = mapDictionaryUtf8CodePoint(decodeDictionaryUtf8CodePoint(byteIndex));
      let metrics = textGlyphMetrics[glyphId];
      width += getGlyphKerningOffset(previousGlyphId, glyphId);
      generatedGlyphVertices[outputGlyphIndex] = GeneratedGlyphVertex(
        packSignedInt16Pair(
          width + metrics.x + anchorShift,
          baselineOffsetY + baselineShift + metrics.y
        ),
        packGlyphPageAndId(glyphId)
      );
      width += metrics.z;
      previousGlyphId = glyphId;
      outputGlyphIndex += 1u;
    }
    byteIndex += 1u;
  }
}
`,`rowIndex + u32(max(textExpansionConfig[3], 0))`);function Jt(e,t,n){return{buffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-metrics`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.byteLength>0?n:new Int32Array(4)}),byteLength:n.byteLength}}function Yt(e,t,n){return{buffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-pages`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.byteLength>0?n:new Uint32Array(1)}),byteLength:n.byteLength}}function Xt(e,t,n){return{buffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-kernings`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.byteLength>0?n:new Int32Array(4)}),byteLength:n.byteLength}}function Zt(e,t,n){return{buffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-lookup`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.byteLength>0?n:new Uint32Array(2)}),byteLength:n.byteLength}}function Qt(e,t,n,r=0,i={},a=0){let o=new Int32Array([n.baselineOffsetY,n.labelGlyphRanges.length/2,r,a,i.textAnchor??0,+!!i.useRowTextAnchors,i.alignmentBaseline??0,+!!i.useRowAlignmentBaselines,i.lineHeight??0]);return{glyphRangesBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-ranges`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.labelGlyphRanges.byteLength>0?n.labelGlyphRanges:new Uint32Array(2)}),glyphIdsBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-glyph-ids`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.packedGlyphIds.byteLength>0?n.packedGlyphIds:new Uint32Array(1)}),expansionConfigBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-expansion-config`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:o}),byteLength:n.labelGlyphRanges.byteLength+n.packedGlyphIds.byteLength+o.byteLength}}function $t(e,t,{utf8TextInput:n,baselineOffsetY:r,glyphLookupCount:i,labelCount:a,batchRowIndexBase:o=0,rowStorageIndexBase:s=0,outputByteBase:c=0,alignment:l={}}){let u=new Int32Array([r,a,i,o,s,l.textAnchor??0,+!!l.useRowTextAnchors,l.alignmentBaseline??0,+!!l.useRowAlignmentBaselines,l.lineHeight??0,c]);return{rowByteRangesBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-utf8-row-byte-ranges`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.rowByteRanges.byteLength>0?n.rowByteRanges:new Uint32Array(2)}),utf8BytesBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-utf8-bytes`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.packedUtf8Bytes.byteLength>0?n.packedUtf8Bytes:new Uint32Array(1)}),expansionConfigBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-utf8-expansion-config`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:u}),byteLength:n.inputByteLength+u.byteLength}}function en(e,t,{rowByteRangesBuffer:n,utf8BytesBuffer:r,inputByteLength:i,baselineOffsetY:a,glyphLookupCount:o,labelCount:s,batchRowIndexBase:c=0,rowStorageIndexBase:l=0,outputByteBase:u=0,alignment:d={}}){let f=new Int32Array([a,s,o,c,l,d.textAnchor??0,+!!d.useRowTextAnchors,d.alignmentBaseline??0,+!!d.useRowAlignmentBaselines,d.lineHeight??0,u]);return{rowByteRangesBuffer:n,utf8BytesBuffer:r,expansionConfigBuffer:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-utf8-expansion-config`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:f}),byteLength:i+f.byteLength}}function tn(e,t,n,r=!1){let i=Math.max(n,1),a=r?3:2,o=n*Uint32Array.BYTES_PER_ELEMENT*a;return{compactGlyphVertexData:e.createBuffer({id:`${t.id||`gpu-expanded-text-model`}-generated-glyph-vertices`,usage:p.VERTEX|p.STORAGE|p.COPY_DST|p.COPY_SRC,data:new Uint32Array(i*a)}),byteLength:o,hasGlyphRowIndices:r}}function nn(e,t,n){let i=n.alignment.useRowTextAnchors??!1,a=n.alignment.useRowAlignmentBaselines??!1,o=Ut(n.generated.hasGlyphRowIndices?Vt:Bt,i,a),s=new r(e,{id:`${t.id||`gpu-expanded-text-model`}-compute`,source:o.source,shaderLayout:o.shaderLayout,bindings:{textGlyphRanges:n.compactInput.glyphRangesBuffer,textGlyphIds:n.compactInput.glyphIdsBuffer,textGlyphMetrics:n.glyphMetrics.buffer,textGlyphPages:n.glyphPages.buffer,textGlyphKernings:n.glyphKernings.buffer,textExpansionConfig:n.compactInput.expansionConfigBuffer,generatedGlyphVertices:n.generated.compactGlyphVertexData,...i?{textRowTextAnchors:n.alignment.rowTextAnchorsBuffer}:{},...a?{textRowAlignmentBaselines:n.alignment.rowAlignmentBaselinesBuffer}:{}}});if(n.glyphCount>0&&n.labelCount>0){let t=e.beginComputePass({});s.dispatch(t,Math.ceil(n.labelCount/64)),t.end(),e.submit()}s.destroy()}function rn(e,t,n){let i=new r(e,{id:`${t.id||`gpu-expanded-text-model`}-utf8-compute`,source:n.generated.hasGlyphRowIndices?Kt:Gt,shaderLayout:qt,bindings:{textRowByteRanges:n.utf8Input.rowByteRangesBuffer,textUtf8Bytes:n.utf8Input.utf8BytesBuffer,textGlyphLookup:n.glyphLookup.buffer,textGlyphMetrics:n.glyphMetrics.buffer,textGlyphPages:n.glyphPages.buffer,textGlyphKernings:n.glyphKernings.buffer,textExpansionConfig:n.utf8Input.expansionConfigBuffer,generatedGlyphVertices:n.generated.compactGlyphVertexData,textRowTextAnchors:n.alignment.rowTextAnchorsBuffer,textRowAlignmentBaselines:n.alignment.rowAlignmentBaselinesBuffer}});if(n.outputSlotCount>0&&n.labelCount>0){let t=e.beginComputePass({});i.dispatch(t,Math.ceil(n.labelCount/64)),t.end(),e.submit()}i.destroy()}function an(e,t){return e.replace(`struct GeneratedGlyphVertex {
  glyphOffsets : u32,
  glyphIndices : u32,
}`,`struct GeneratedGlyphVertex {
  glyphOffsets : u32,
  glyphIndices : u32,
  rowIndices : u32,
}`).replace(/packGlyphPageAndId\(glyphId\)\n(\s*)\)/g,(e,n)=>`packGlyphPageAndId(glyphId),\n${n}  ${t}\n${n})`)}function on(e){return{renderMode:e.mode===`bitmap`?0:e.mode===`sdf`?1:2,sdfThreshold:e.threshold,sdfSmoothing:e.smoothing,msdfDistanceRange:e.distanceRange??0}}function sn(e,t){let n={...e||{}};return cn(n,t),n}function cn(e,t){let n=on(t);e.textFontRenderMode=n.renderMode,e.textSdfThreshold=n.sdfThreshold,e.textSdfSmoothing=n.sdfSmoothing,e.textMsdfDistanceRange=n.msdfDistanceRange}var ln=1114112;function un(e,t,n){return t===void 0?0:e?.lookup.get(t*ln+n)??0}function dn(e){return e.atlasPage??0}function fn(e){return[e.layoutOffsetX??e.anchorX,e.layoutOffsetY??0]}function pn(e){return e===0?0:2**Math.ceil(Math.log2(e))}function mn({characterSet:e,measureText:t,buffer:n,maxCanvasWidth:r,mapping:i={},xOffset:a=0,yOffsetMin:o=0,yOffsetMax:s=0}){let c=a,l=o,u=s;for(let a of e){if(i[a])continue;let{advance:e,width:o,ascent:s,descent:d}=t(a),f=s+d;c+o+n*2>r&&(c=0,l=u),i[a]={x:c+n,y:l+n,width:o,height:f,atlasPage:0,advance:e,anchorX:o/2,anchorY:s,layoutOffsetX:0,layoutOffsetY:-s},c+=o+n*2,u=Math.max(u,l+f+n*2)}return{mapping:i,xOffset:c,yOffsetMin:l,yOffsetMax:u,canvasHeight:Math.max(1,pn(u))}}var hn=32;function gn(e,t,n){let{fontAtlas:r}=t,i=t.lineHeight??r.lineHeight,a=t.missingCharacterWidth??hn,o=0,s=0,c,l=1/0,u=1/0,d=-1/0,f=-1/0;e(e=>{let p=String.fromCodePoint(e),m=r.mapping[p];t.characterSet?.add(p),o+=un(r.kerning,c,e);let[h,g]=m?fn(m):[0,0],_=o+h,v=r.baselineOffset+i/2+g;m&&(l=Math.min(l,_),u=Math.min(u,v),d=Math.max(d,_+m.width),f=Math.max(f,v+m.height)),n?.({character:p,codePoint:e,frame:m,atlasPage:m?dn(m):0,offsetX:_,offsetY:v}),o+=m?.advance??a,c=e,s++});let p=_n(o,t.textAnchor),m=vn(i,t.alignmentBaseline);return{advance:o,glyphCount:s,anchorOffsetX:p,baselineOffsetY:m,bounds:Number.isFinite(l)?{min:[l+p,u+m],max:[d+p,f+m]}:{min:[0,0],max:[0,0]}}}function _n(e,t){return t===`middle`?-e/2:t===`end`?-e:0}function vn(e,t){return t===`top`?e/2:t===`bottom`?-e/2:0}var yn=32,P=65535,bn=4294967295;function xn(e,t){let{fontAtlas:n,characterSet:r}=t,i=t.missingCharacterWidth??yn,a=Tn(e),o=a[e.rowCount]??0,s=new Int16Array(o*2),c=new Uint16Array(o*4),l=new Uint16Array(o),u=new Float32Array(e.rowCount),d=new Float32Array(e.rowCount*4),f=En(n,r,i),p=0,m=0;for(let n=0;n<e.rowCount;n++){let r=p,i=gn(t=>e.visitCodePoints(n,t),t,({codePoint:e,atlasPage:t,offsetX:n,offsetY:r})=>{let{frame:i}=Dn(f,e);s[p++]=F(n),s[p++]=F(r),c[m++]=I(i?.x??0),c[m++]=I(i?.y??0),c[m++]=I(i?.width??0),c[m++]=I(i?.height??0),l[m/4-1]=I(t)});for(let e=r;e<p;e+=2)s[e]=F(s[e]+i.anchorOffsetX),s[e+1]=F(s[e+1]+i.baselineOffsetY);u[n]=i.advance,d.set([...i.bounds.min,...i.bounds.max],n*4)}return{startIndices:a,glyphCount:o,glyphOffsets:s,glyphFrames:c,glyphPages:l,rowAdvances:u,rowBounds:d,characterSet:r}}function Sn(e,t){let n=Mn(),{fontAtlas:r,characterSet:i}=t,a=t.lineHeight??r.lineHeight,o=t.missingCharacterWidth??yn,s=Tn(e),c=s[e.rowCount]??0,l=new Uint32Array(e.rowCount*2),u=new Uint32Array(Math.ceil(c/2)),d=En(r,i,o),f=0;for(let n=0;n<e.rowCount;n++){let r=s[n]??0,i=s[n+1]??r;l[n*2]=r,l[n*2+1]=i,gn(t=>e.visitCodePoints(n,t),t,({codePoint:e})=>{let{glyphId:t}=Dn(d,e);kn(u,f,t),f++})}let p=new Float32Array(d.glyphFrameValues),m=new Int32Array(d.glyphMetricValues),h=new Uint32Array(d.glyphPageValues),g=On(d.glyphIdsByCodePoint,r),_=l.byteLength+u.byteLength,v=p.byteLength+m.byteLength+h.byteLength+g.byteLength;return{startIndices:s,glyphCount:c,labelGlyphRanges:l,packedGlyphIds:u,glyphFrames:p,glyphMetrics:m,glyphPages:h,glyphKernings:g,baselineOffsetY:F(r.baselineOffset+a/2),characterSet:i,compactStreamByteLength:_,glyphDefinitionByteLength:v,glyphStreamBuildTimeMs:Mn()-n}}function Cn(e,t){let n=Mn(),{fontAtlas:r,characterSet:i}=t,a=t.missingCharacterWidth??yn,o=new Uint32Array(e.rowCount*2),s=new Uint32Array(e.rowCount),c=new Uint32Array(e.dictionaryValueCount*2),l=[],u=Array(e.rowCount+1),d=En(r,i,a),f=0;u[0]=0,s.fill(bn);for(let n=0;n<e.dictionaryValueCount;n++){let r=l.length/2,i=[],a=gn(t=>e.visitDictionaryCodePoints(n,t),t,({codePoint:e,offsetX:t,offsetY:n,atlasPage:r})=>{let{glyphId:a}=Dn(d,e);i.push({offsetX:t,offsetY:n,glyphId:a,atlasPage:r})});for(let e of i)l.push(An(e.offsetX+a.anchorOffsetX,e.offsetY+a.baselineOffsetY),jn(e.glyphId,e.atlasPage));c[n*2]=r,c[n*2+1]=l.length/2}for(let t=0;t<e.rowCount;t++){let n=e.getRowDictionaryIndex(t),r=n>=0&&n<e.dictionaryValueCount?n:bn;if(s[t]=r,o[t*2]=f,r!==bn){let e=c[r*2]??0,t=c[r*2+1]??e;f+=Math.max(0,t-e)}o[t*2+1]=f,u[t+1]=f}let p=new Uint32Array(l),m=new Float32Array(d.glyphFrameValues),h=o.byteLength+s.byteLength+c.byteLength+p.byteLength;return{startIndices:u,rowGlyphRanges:o,rowDictionaryIndices:s,dictionaryGlyphRanges:c,dictionaryGlyphRecords:p,glyphFrames:m,glyphCount:f,dictionaryGlyphCount:p.length/2,dictionaryValueCount:e.dictionaryValueCount,characterSet:i,compressedStreamByteLength:h,glyphDefinitionByteLength:m.byteLength,glyphStreamBuildTimeMs:Mn()-n}}function wn(e,t){let{fontAtlas:n}=t,r=t.lineHeight??n.lineHeight,i=En(n,void 0,t.missingCharacterWidth??yn),a=[],o=new Set;for(let t of e)for(let e of t){let t=e.codePointAt(0);if(t===void 0||o.has(t))continue;o.add(t);let{glyphId:n}=Dn(i,t);a.push(t,n)}return{glyphFrames:new Float32Array(i.glyphFrameValues),glyphMetrics:new Int32Array(i.glyphMetricValues),glyphPages:new Uint32Array(i.glyphPageValues),glyphKernings:On(i.glyphIdsByCodePoint,n),glyphLookup:new Uint32Array(a),baselineOffsetY:F(n.baselineOffset+r/2)}}function Tn(e){let t=Array(e.rowCount+1),n=0;t[0]=0;for(let r=0;r<e.rowCount;r++)n+=e.countCodePoints(r),t[r+1]=n;return t}function En(e,t,n=yn){return{fontAtlas:e,characterSet:t,definitionsByCodePoint:new Map,glyphIdsByCodePoint:new Map,glyphFrameValues:[0,0,0,0],glyphMetricValues:[0,0,n,0],glyphPageValues:[0]}}function Dn(e,t){let n=e.definitionsByCodePoint.get(t);if(n)return n;let r=String.fromCodePoint(t),i=e.fontAtlas.mapping[r],a=0;if(i){if(a=e.glyphFrameValues.length/4,a>P)throw Error(`Text glyph definitions exceed the uint16 glyph id range`);let[t,n]=fn(i);e.glyphFrameValues.push(i.x,i.y,i.width,i.height),e.glyphMetricValues.push(t,n,i.advance,0),e.glyphPageValues.push(dn(i))}let o={frame:i,glyphId:a};return e.definitionsByCodePoint.set(t,o),e.glyphIdsByCodePoint.set(t,a),e.characterSet?.add(r),o}function On(e,t){if(!t.kerning)return new Int32Array;let n=[];for(let r of t.kerning.pairs){let t=e.get(r.first),i=e.get(r.second);t!==void 0&&i!==void 0&&n.push([t,i,r.amount,0])}return n.sort((e,t)=>(e[0]??0)-(t[0]??0)||(e[1]??0)-(t[1]??0)),new Int32Array(n.flat())}function kn(e,t,n){let r=t>>1,i=e[r]??0;e[r]=t&1?i|(n&P)<<16:i|n&P}function An(e,t){return(F(t)&65535)<<16|F(e)&65535}function jn(e,t){return(I(t)&P)<<16|I(e)&P}function F(e){let t=Math.round(e);if(t<-32768||t>32767)throw Error(`Text glyph offset ${e} is outside the signed 16-bit range`);return t}function I(e){let t=Math.round(e);if(t<0||t>P)throw Error(`Text glyph value ${e} is outside the unsigned 16-bit range`);return t}function Mn(){return globalThis.performance?.now()??Date.now()}var Nn=class{resources;strategy;sourceBatchIndex;rowIndexBase;glyphIndexBase;rowCount;glyphCount;stats;props;destroySource;destroyed=!1;constructor(e,t){this.props=e,this.resources=t.resources,this.strategy=e.strategy,this.sourceBatchIndex=t.sourceBatchIndex,this.rowIndexBase=t.rowIndexBase,this.glyphIndexBase=t.glyphIndexBase,this.rowCount=t.rowCount,this.destroySource=t.destroySource,this.glyphCount=e.strategy===`attribute`?e.state.glyphLayout.glyphCount:e.state.glyphCount,this.stats=In(e,t.rowCount)}destroy(){this.destroyed||(this.destroyed=!0,Ln(this.props),this.destroySource?.())}getInternalProps(){return this.props}};function Pn(e,t){return new Nn(e,{sourceBatchIndex:0,rowIndexBase:0,glyphIndexBase:0,...t})}function Fn(e){return e.getInternalProps()}function In(e,t){if(e.strategy===`attribute`){let n=e.state;return{strategy:e.strategy,rowCount:t,glyphCount:n.glyphLayout.glyphCount,sourceBatchCount:1,renderBatchCount:n.renderBatches.length,preparationTimeMs:n.glyphAttributeBuildTimeMs,retainedByteLength:n.glyphAttributeByteLength,transientByteLength:0}}let n=e.state;return{strategy:e.strategy,rowCount:t,glyphCount:n.glyphCount,sourceBatchCount:1,renderBatchCount:n.renderBatches.length,preparationTimeMs:n.glyphAttributeBuildTimeMs+n.compactStreamBuildTimeMs,retainedByteLength:n.glyphAttributeByteLength+n.compactStreamByteLength+n.rowStorageByteLength+n.glyphDefinitionStorageByteLength,transientByteLength:n.transientComputeInputByteLength}}function Ln(e){e.strategy,e.state.destroy()}var Rn=class{device;data;model;pickingModel;modelProps;destroyed=!1;constructor(e,t){this.device=e,this.data=Hn(t.data),this.modelProps=t.modelProps,this.model=Bn(e,this.data,t.modelProps),this.pickingModel=t.pickingModel}get stats(){return Un(this.data)}get batches(){return this.data}draw(e){return this.model.draw(e)}drawPicking(e){return(this.pickingModel??this.model).draw(e)}appendData(e){Vn(this.model,e),this.data.push(e)}setProps(e){let t=e.data?Hn(e.data):this.data,n=e.modelProps??this.modelProps;if(e.data!==void 0||e.modelProps!==void 0){let e=Bn(this.device,t,n),r=this.model;this.data=t,this.modelProps=n,this.model=e,r.destroy()}e.pickingModel!==void 0&&e.pickingModel!==this.pickingModel&&(this.pickingModel?.destroy(),this.pickingModel=e.pickingModel)}destroy(){this.destroyed||(this.destroyed=!0,this.pickingModel?.destroy(),this.pickingModel=void 0,this.model.destroy())}};function zn(e){return e.model}function Bn(e,t,n){let r=t[0],i=Fn(r),a;switch(i.strategy){case`attribute`:a=new ht(e,{...i.modelProps,...n,attributeState:i.state});break;case`dictionary`:a=new At(e,{...i.modelProps,...n,storageState:i.state});break;case`storage-row-indexed`:a=new Et(e,{...i.modelProps,...n,storageState:i.state});break;case`storage`:a=new wt(e,{...i.modelProps,...n,storageState:i.state})}for(let e of t.slice(1))Vn(a,e);return a}function Vn(e,t){let n=Fn(t);switch(n.strategy){case`attribute`:e.addState(n.state);break;case`dictionary`:e.addState(n.state);break;case`storage`:case`storage-row-indexed`:e.addState(n.state)}}function Hn(e){return`strategy`in e?[e]:[...e]}function Un(e){return{strategy:e[0].strategy,rowCount:e.reduce((e,t)=>e+t.rowCount,0),glyphCount:e.reduce((e,t)=>e+t.glyphCount,0),sourceBatchCount:e.length,renderBatchCount:e.reduce((e,t)=>e+t.stats.renderBatchCount,0),preparationTimeMs:e.reduce((e,t)=>e+t.stats.preparationTimeMs,0),retainedByteLength:e.reduce((e,t)=>e+t.stats.retainedByteLength,0),transientByteLength:e.reduce((e,t)=>e+t.stats.transientByteLength,0)}}var Wn=class extends m{device;fontAtlas;atlasTexture;constructor(e,t){super(),this.device=e,this.fontAtlas=t.fontAtlas,this.atlasTexture=new u(e,{owner:this,id:`${t.id||`text`}-atlas`,dimension:`2d-array`,sampler:{minFilter:`linear`,magFilter:`linear`},data:[...t.fontAtlas.pages]}),this._initializeOwner(t.owner)}},Gn=class{cache=new Map;limit;constructor(e){this.limit=e}grow(e){this.limit=Math.max(this.limit,e)}get(e){let t=this.cache.get(e);if(t!==void 0)return this.cache.delete(e),this.cache.set(e,t),t}set(e,t){for(this.cache.has(e)&&this.cache.delete(e),this.cache.set(e,t);this.cache.size>this.limit;){let e=this.cache.keys().next().value;if(e===void 0)break;this.cache.delete(e)}}},Kn={fontFamily:`Monaco, monospace`,fontWeight:`normal`,characterSet:ar(),fontSize:64,buffer:4},qn=1024,Jn=.9,Yn=.3,Xn=new Gn(3);function Zn(e){return{...Kn,...e}}function Qn(e){let{settings:t,cacheKey:n,renderSettings:r}=e;if(n===void 0)return $n(e,new Set(t.characterSet));let i=tr(n,t.characterSet),a=Xn.get(n);if(a&&i.size===0)return{...a,renderSettings:r};let o=$n(e,i,a);return Xn.set(n,o),o}function $n(e,t,n){let{settings:r,renderSettings:i,createRenderer:a}=e,{fontFamily:o,fontWeight:s,fontSize:c,buffer:l}=r,u=n?.pages[0];u||(u=ir(qn),u.width=qn);let d=u.getContext(`2d`,{willReadFrequently:!0});if(!d)throw Error(`Font atlas builders require a 2D canvas context`);nr(d,o,c,s);let f=e=>rr(d,c,e),p=a?.(f),{mapping:m,canvasHeight:h,xOffset:g,yOffsetMin:_,yOffsetMax:v}=mn({measureText:e=>p?p.measure(e):f(e),buffer:l,characterSet:t,maxCanvasWidth:qn,...n&&{mapping:n.mapping,xOffset:n.xOffset,yOffsetMin:n.yOffsetMin,yOffsetMax:n.yOffsetMax}});if(u.height!==h){let e=u.height>0?d.getImageData(0,0,u.width,u.height):null;u.height=h,e&&d.putImageData(e,0,0)}nr(d,o,c,s),er(d,t,m,p);let y=p?p.measure():f();return{baselineOffset:(y.ascent-y.descent)/2,lineHeight:c,xOffset:g,yOffsetMin:_,yOffsetMax:v,mapping:m,renderSettings:i,pages:[u],width:u.width,height:u.height}}function er(e,t,n,r){if(r)for(let i of t){let t=n[i],a=t.width,{data:o,left:s=0,top:c=0,layoutOffsetX:l}=r.draw(i),u=t.x-s,d=t.y-c,f=Math.max(0,Math.round(u)),p=Math.max(0,Math.round(d)),m=Math.min(o.width,e.canvas.width-f),h=Math.min(o.height,e.canvas.height-p);e.putImageData(o,f,p,0,0,m,h),t.x=f,t.y=p,t.width=m,t.height=h,t.anchorX+=m/2-s-a/2,t.anchorY+=c,t.layoutOffsetX=l??(t.layoutOffsetX??0)+f-u-s,t.layoutOffsetY=(t.layoutOffsetY??0)+p-d-c}else for(let r of t){let t=n[r];e.fillText(r,t.x,t.y+t.anchorY)}}function tr(e,t){let n=typeof t==`string`?new Set(Array.from(t)):new Set(t),r=Xn.get(e);if(!r)return n;for(let e in r.mapping)n.delete(e);return n}function nr(e,t,n,r){e.font=`${r} ${n}px ${t}`,e.fillStyle=`#000`,e.textBaseline=`alphabetic`,e.textAlign=`left`}function rr(e,t,n){if(n===void 0){let n=e.measureText(`A`);return n.fontBoundingBoxAscent?{advance:0,width:0,ascent:Math.ceil(n.fontBoundingBoxAscent),descent:Math.ceil(n.fontBoundingBoxDescent)}:{advance:0,width:0,ascent:t*Jn,descent:t*Yn}}let r=e.measureText(n);return r.actualBoundingBoxAscent?{advance:r.width,width:Math.ceil(r.actualBoundingBoxRight-r.actualBoundingBoxLeft),ascent:Math.ceil(r.actualBoundingBoxAscent),descent:Math.ceil(r.actualBoundingBoxDescent)}:{advance:r.width,width:r.width,ascent:t*Jn,descent:t*Yn}}function ir(e){if(typeof OffscreenCanvas<`u`)return new OffscreenCanvas(e,0);if(typeof document>`u`)throw Error(`Font atlas builders require OffscreenCanvas or a browser-like document`);return document.createElement(`canvas`)}function ar(){let e=[];for(let t=32;t<128;t++)e.push(String.fromCharCode(t));return e}var or=0x56bc75e2d63100000,sr=new Float64Array(256);for(let e=0;e<256;e++){let t=.5-(e/255)**(1/2.2);sr[e]=t*Math.abs(t)}sr[255]=-0x56bc75e2d63100000;var cr=class{constructor({fontSize:e=24,buffer:t=3,radius:n=8,cutoff:r=.25,fontFamily:i=`sans-serif`,fontWeight:a=`normal`,fontStyle:o=`normal`,lang:s=null}={}){this.buffer=t,this.radius=n,this.cutoff=r,this.lang=s;let c=this.size=e+t*4,l=this._createCanvas(c),u=this.ctx=l.getContext(`2d`,{willReadFrequently:!0});u.font=`${o} ${a} ${e}px ${i}`,u.textBaseline=`alphabetic`,u.textAlign=`left`,u.fillStyle=`black`,this.gridOuter=new Float64Array(c*c),this.gridInner=new Float64Array(c*c),this.f=new Float64Array(c),this.z=new Float64Array(c+1),this.v=new Uint16Array(c)}_createCanvas(e){if(typeof OffscreenCanvas<`u`)return new OffscreenCanvas(e,e);let t=document.createElement(`canvas`);return t.width=t.height=e,t}draw(e){let{width:t,actualBoundingBoxAscent:n,actualBoundingBoxDescent:r,actualBoundingBoxLeft:i,actualBoundingBoxRight:a}=this.ctx.measureText(e),o=Math.ceil(n),s=Math.floor(-i),c=Math.max(0,Math.min(this.size-this.buffer,Math.ceil(a)-s)),l=Math.max(0,Math.min(this.size-this.buffer,o+Math.ceil(r))),u=c+2*this.buffer,d=l+2*this.buffer,f=Math.max(u*d,0),p=new Uint8ClampedArray(f),m={data:p,width:u,height:d,glyphWidth:c,glyphHeight:l,glyphTop:o,glyphLeft:s,glyphAdvance:t};if(c===0||l===0)return m;let{ctx:h,buffer:g,gridInner:_,gridOuter:v}=this;this.lang&&(h.lang=this.lang),h.clearRect(g,g,c,l),h.fillText(e,g-s,g+o);let y=h.getImageData(g,g,c,l);v.fill(or,0,f),_.fill(0,0,f);let b=3;for(let e=0;e<l;e++){let t=(e+g)*u+g;for(let e=0;e<c;e++,b+=4,t++){let e=y.data[b];if(e===0)continue;let n=sr[e];v[t]=Math.max(0,n),_[t]=Math.max(0,-n)}}lr(v,0,0,u,d,u,this.f,this.v,this.z);let x=Math.min(g,1);lr(_,g-x,g-x,c+2*x,l+2*x,u,this.f,this.v,this.z);let S=255/this.radius,C=255*(1-this.cutoff);for(let e=0;e<f;e++){let t=Math.sqrt(v[e])-Math.sqrt(_[e]);p[e]=Math.round(C-S*t)}return m}};function lr(e,t,n,r,i,a,o,s,c){for(let l=t;l<t+r;l++)ur(e,n*a+l,a,i,o,s,c);for(let l=n;l<n+i;l++)ur(e,l*a+t,1,r,o,s,c)}function ur(e,t,n,r,i,a,o){a[0]=0,o[0]=-0x56bc75e2d63100000,o[1]=or,i[0]=e[t];for(let s=1,c=0,l=0;s<r;s++){i[s]=e[t+s*n];let r=s*s;do{let e=a[c];l=(i[s]-i[e]+r-e*e)/(s-e)/2}while(l<=o[c]&&--c>-1);c++,a[c]=s,o[c]=l,o[c+1]=or}for(let s=0,c=0;s<r;s++){for(;o[c+1]<s;)c++;let r=a[c],l=s-r;e[t+s*n]=i[r]+l*l}}var dr={cutoff:.25,radius:12,smoothing:.1};function fr(e={}){let{cutoff:t,radius:n,smoothing:r}={...dr,...e},i=Zn(e),a=Math.ceil(n*(1-t)),o=Math.floor((qn-i.fontSize)/5);i.buffer=Math.max(i.buffer,Math.min(a,o));let{fontFamily:s,fontWeight:c,fontSize:l,buffer:u}=i;return Qn({settings:i,cacheKey:`sdf ${s} ${c} ${l} ${u} ${n} ${t}`,renderSettings:{mode:`sdf`,threshold:1-t,smoothing:Math.max(0,r)},createRenderer:e=>({measure:e,draw:pr({fontFamily:s,fontWeight:c,fontSize:l,buffer:u,radius:n,cutoff:t})})})}function pr({fontSize:e,buffer:t,radius:n,cutoff:r,fontFamily:i,fontWeight:a}){let o=new cr({fontSize:e,buffer:t,radius:n,cutoff:r,fontFamily:i,fontWeight:`${a}`});return e=>{let{data:n,width:r,height:i}=o.draw(e),a=new ImageData(r,i);for(let e=0;e<n.length;e++)a.data[4*e+3]=n[e];return{data:a,left:t,top:t}}}var mr=24,hr=16,gr=12;function _r(e){return typeof e==`object`&&!!e&&`type`in e&&e.type instanceof N&&`data`in e&&Array.isArray(e.data)}function vr(e){return j.isDictionary(e)&&e.dictionary instanceof N&&zr(e.indices)}function yr(e){return typeof e==`object`&&!!e&&`type`in e&&vr(e.type)&&`data`in e&&Array.isArray(e.data)}function br(e){return _r(e)||yr(e)}function xr(e){return Number(e.typeId)===mr}function Sr(e){return typeof e==`object`&&!!e&&`type`in e&&xr(e.type)&&`data`in e&&Array.isArray(e.data)}function Cr(e){return j.isDictionary(e)&&xr(e.dictionary)&&zr(e.indices)}function wr(e){return typeof e==`object`&&!!e&&`type`in e&&Cr(e.type)&&`data`in e&&Array.isArray(e.data)}function Tr(e){return br(e)||Sr(e)||wr(e)}function Er(e){if(br(e))return e;if(Sr(e))return new A(e.data.map(e=>Dr(e)));let t=e.type,n=new Ne(new N,t.indices,t.id,t.isOrdered),r=e.data.map(e=>{let t=e,r=t.dictionary;return new ke(n,t.offset,t.length,t.nullCount,[t.valueOffsets,t.values,t.nullBitmap,t.typeIds],[...t.children??[]],Er(r))});return new A(r)}function Dr(e){let t=e.values,n=new Int32Array(e.length+1),r=kr(e),i=0;for(let r=0;r<e.length;r++)Ar(e,r)&&(i+=Or(e,t,r).byteLength),n[r+1]=i;let a=new Uint8Array(i);for(let r=0;r<e.length;r++)Ar(e,r)&&a.set(Or(e,t,r),n[r]);return new ke(new N,0,e.length,e.nullCount,[n,a,r])}function Or(e,t,n){let r=(e.offset+n)*hr,i=new DataView(t.buffer,t.byteOffset+r,hr),a=i.getInt32(0,!0);if(a<=gr)return t.subarray(r+4,r+4+a);let o=i.getInt32(8,!0),s=i.getInt32(12,!0);return e.variadicBuffers[o].subarray(s,s+a)}function kr(e){if(e.nullCount===0||!e.nullBitmap)return;let t=new Uint8Array(Math.ceil(e.length/8));for(let n=0;n<e.length;n++)Ar(e,n)&&(t[n>>3]|=1<<(n&7));return t}function Ar(e,t){if(e.nullCount===0||!e.nullBitmap)return!0;let n=e.offset+t;return!!(e.nullBitmap[n>>3]&1<<(n&7))}function jr(e){let t=[],n=0,r=0;for(let i of e.data){let e=i.valueOffsets,a=i.values;if(!e||!a)continue;let o=n+i.length,s=e[0]??0,c=e[i.length]??s,l=Math.max(0,c-s),u=r+l;t.push({rowStart:n,rowEnd:o,byteStart:r,byteEnd:u,byteBase:r-s,rowOffset:i.offset??0,values:a,valueOffsets:e,nullBitmap:i.nullCount>0&&i.nullBitmap?i.nullBitmap:null}),n=o,r=u}return t}function Mr(e){let t=Gr(),n=jr(e),r=n[n.length-1]?.byteEnd??0,i=new Uint32Array(e.length*2),a=new Uint32Array(Math.ceil(r/Uint32Array.BYTES_PER_ELEMENT)),o=new Uint8Array(a.buffer),s={startIndex:0,endIndex:0},c=Array(e.length+1);c[0]=0;for(let e of n){let t=e.valueOffsets[0]??0,n=e.valueOffsets[e.rowEnd-e.rowStart]??t;o.set(e.values.subarray(t,n),e.byteStart)}for(let t=0;t<e.length;t++)Nr(n,t,s),i[t*2]=s.startIndex,i[t*2+1]=s.endIndex,c[t+1]=Math.max(c[t]??0,s.endIndex);return{startIndices:c,rowByteRanges:i,packedUtf8Bytes:a,byteLength:r,inputByteLength:i.byteLength+a.byteLength,textInputBuildTimeMs:Gr()-t}}function Nr(e,t,n){n.startIndex=0,n.endIndex=0;let r=Kr(e,t);if(!r)return n;let i=t-r.rowStart;if(!Xr(r,i))return n;let a=r.valueOffsets[i]??0,o=r.valueOffsets[i+1]??a;return n.startIndex=r.byteBase+a,n.endIndex=r.byteBase+o,n}function Pr(e,t,n,r){let i=0,a=Math.max(0,t),o=Math.max(a,n);for(;a<o;){let t=qr(e,a);if(!t)break;let n=a-t.byteBase,s=t.values[n]??0,c=s,l=1;s&128?(s&224)==192?(c=(s&31)<<6|(t.values[n+1]??0)&63,l=2):(s&240)==224?(c=(s&15)<<12|((t.values[n+1]??0)&63)<<6|(t.values[n+2]??0)&63,l=3):(s&248)==240?(c=(s&7)<<18|((t.values[n+1]??0)&63)<<12|((t.values[n+2]??0)&63)<<6|(t.values[n+3]??0)&63,l=4):c=65533:c=s,a+l>o&&(c=65533,l=1),r(c),i++,a+=l}return i}function Fr(e,t,n){let r=0,i=Math.max(0,t),a=Math.max(i,n);for(;i<a;){let t=qr(e,i);if(!t)break;let n=Math.min(a,t.byteEnd),o=i-t.byteBase,s=n-t.byteBase;for(;o<s;)((t.values[o]??0)&192)!=128&&r++,o++;i=n}return r}function Ir({texts:e,fontAtlas:t,lineHeight:n,characterSet:r}){return xn(Br(e),{fontAtlas:t,lineHeight:n,characterSet:r})}function Lr({texts:e,fontAtlas:t,lineHeight:n,characterSet:r}){return Sn(Br(e),{fontAtlas:t,lineHeight:n,characterSet:r})}function Rr({texts:e,fontAtlas:t,lineHeight:n,characterSet:r}){return Cn(Vr(e),{fontAtlas:t,lineHeight:n,characterSet:r})}function zr(e){return j.isInt(e)&&e.bitWidth<=32}function Br(e){if(e.type instanceof N){let t=jr(e),n={startIndex:0,endIndex:0};return{rowCount:e.length,countCodePoints:e=>(Nr(t,e,n),Fr(t,n.startIndex,n.endIndex)),visitCodePoints:(e,r)=>(Nr(t,e,n),Pr(t,n.startIndex,n.endIndex,r))}}if(!vr(e.type))throw Error(`Arrow text vector must be Utf8 or Dictionary<Utf8>, got ${e.type}`);let t=Hr(e);return{rowCount:e.length,countCodePoints:e=>Ur(t,e).length,visitCodePoints:(e,n)=>{let r=Ur(t,e);for(let e of r)n(e);return r.length}}}function Vr(e){let t=Hr(e),n=t.reduce((e,t)=>e+t.dictionaryLength,0),r={startIndex:0,endIndex:0};return{rowCount:e.length,dictionaryValueCount:n,getRowDictionaryIndex:e=>{let n=Jr(t,e);if(!n)return-1;let r=Wr(n,e-n.rowStart);return r<0?-1:n.dictionaryValueBase+r},visitDictionaryCodePoints:(e,n)=>{let i=Yr(t,e);if(!i)return;let a=e-i.dictionaryValueBase;Nr(i.dictionaryChunks,a,r),Pr(i.dictionaryChunks,r.startIndex,r.endIndex,n)}}}function Hr(e){let t=[],n=0,r=0;for(let i of e.data){let e=i.dictionary,a=e?.length??0,o=n+i.length;t.push({rowStart:n,rowEnd:o,rowOffset:i.offset??0,dictionaryValueBase:r,dictionaryLength:a,indices:i.values??null,nullBitmap:i.nullCount>0&&i.nullBitmap?i.nullBitmap:null,dictionaryChunks:e?jr(e):[],dictionaryCodePointsByIndex:new Map}),n=o,r+=a}return t}function Ur(e,t){let n=Jr(e,t);if(!n)return[];let r=Wr(n,t-n.rowStart);if(r<0)return[];let i=n.dictionaryCodePointsByIndex.get(r);if(i)return i;let a={startIndex:0,endIndex:0},o=[];return Nr(n.dictionaryChunks,r,a),Pr(n.dictionaryChunks,a.startIndex,a.endIndex,e=>o.push(e)),n.dictionaryCodePointsByIndex.set(r,o),o}function Wr(e,t){if(!e.indices||!Zr(e.nullBitmap,e.rowOffset,t))return-1;let n=e.rowEnd-e.rowStart,r=e.indices.length===n?t:e.rowOffset+t,i=Number(e.indices[r]??-1);return!Number.isInteger(i)||i<0||i>=e.dictionaryLength?-1:i}function Gr(){return globalThis.performance?.now()??Date.now()}function Kr(e,t){for(let n of e)if(t>=n.rowStart&&t<n.rowEnd)return n;return null}function qr(e,t){for(let n of e)if(t>=n.byteStart&&t<n.byteEnd)return n;return null}function Jr(e,t){for(let n of e)if(t>=n.rowStart&&t<n.rowEnd)return n;return null}function Yr(e,t){for(let n of e)if(t>=n.dictionaryValueBase&&t<n.dictionaryValueBase+n.dictionaryLength)return n;return null}function Xr(e,t){return Zr(e.nullBitmap,e.rowOffset,t)}function Zr(e,t,n){if(!e)return!0;let r=t+n;return!!((e[r>>3]??0)&1<<(r&7))}var L=`glyphOffsets`,R=`glyphFrames`,z=`glyphPages`,B=`glyphClipRects`,V=`rowIndices`,Qr=`expandedGlyphVertexData`,$r=Uint32Array.BYTES_PER_ELEMENT*2,ei=Uint32Array.BYTES_PER_ELEMENT*5,ti=ei+Float32Array.BYTES_PER_ELEMENT*4,ni=[0,0,0,255],ri=0,ii=32,ai=[0,0],oi=0,si=0,ci=-1,li=4294967295,ui=Uint32Array.BYTES_PER_ELEMENT*4,di=Uint32Array.BYTES_PER_ELEMENT*4;function fi(e){if(e.labelTable.numRows!==e.texts.length)throw Error(`ArrowTextModel requires labelTable rows to match UTF-8 text rows`);Zi(e.clipRects,e.texts.length),Xi(e.labelTable,L),Xi(e.labelTable,R),Xi(e.labelTable,z),Xi(e.labelTable,B),Xi(e.labelTable,V);let t=Ki(),n=Ir({texts:e.texts,fontAtlas:e.fontAtlas,lineHeight:e.lineHeight,characterSet:e.characterSet}),r=[],i={},a=Ca(n.startIndices);for(let t of e.labelTable.schema.fields){let o=e.labelTable.getChild(t.name);o&&(t.name===`colors`&&va(o.type)?(r.push(new De(t.name,o.type.children[0].type,t.nullable,t.metadata)),i[t.name]=ba(o,n.startIndices,e.color)):ga(o.type)&&(r.push(t),i[t.name]=S(o,a,xa(t.name,e))))}r.push(ha(L,new je,2)),r.push(ha(R,new Te,4)),r.push(new De(z,new Te,!1)),e.clipRects&&r.push(ha(B,new je,4)),r.push(new De(V,new Oe,!1)),i[L]=D(new je,2,n.glyphOffsets),i[R]=D(new Te,4,n.glyphFrames),i[z]=q(new Te,n.glyphPages),e.clipRects&&(i[B]=S(e.clipRects,a)),i[V]=q(new Oe,Ca(n.startIndices,e.rowIndexBase));let o=wa(i),s=Ki()-t;return{table:new O(new Fe(r,e.labelTable.schema.metadata),i),glyphLayout:n,characterSet:e.characterSet,attributeByteLength:o,glyphAttributeBuildTimeMs:s}}function pi(e){if(!e.sourceVectors)throw Error(`ArrowTextModel requires explicit sourceVectors for CPU glyph expansion`);_i(e),vi(e),yi(e);let{sourceVectors:t}=e,n={positions:t.positions};return t.colors&&(n.colors=t.colors),t.angles&&(n.angles=t.angles),t.sizes&&(n.sizes=t.sizes),t.pixelOffsets&&(n.pixelOffsets=t.pixelOffsets),{labelTable:new O(n),texts:t.texts,clipRects:t.clipRects}}function mi(e,t,n){let r=e.data[n];if(!r)throw Error(`Arrow text ${t} source is missing batch ${n}`);return new A([r])}function H(e){return ee(e)}function hi(e){let t=H(e);return t instanceof N||vr(t)}function gi(e){return vr(H(e))}function _i(e){let t=H(e.texts),n=H(e.positions),r=e.colors?H(e.colors):void 0,i=e.angles?H(e.angles):void 0,a=e.sizes?H(e.sizes):void 0,o=e.pixelOffsets?H(e.pixelOffsets):void 0;if(!hi(e.texts))throw Error(`ArrowTextModel texts must be GPUVector`);if(!br(e.sourceVectors.texts))throw Error(`ArrowTextModel sourceVectors.texts must be Utf8 or Dictionary<Utf8>`);if(!Me.compareTypes(e.sourceVectors.texts.type,t))throw Error(`ArrowTextModel sourceVectors.texts type must match GPU texts type`);if(!j.isFixedSizeList(n)||n.listSize!==2||!(n.children[0]?.type instanceof M))throw Error(`ArrowTextModel positions must be GPUVector`);if(r&&!ya(r))throw Error(`ArrowTextModel colors must be GPUVector or GPUVector<List<FixedSizeList<Uint8>[4]>>`);if(i&&!(i instanceof M))throw Error(`ArrowTextModel angles must be GPUVector`);if(a&&!(a instanceof M))throw Error(`ArrowTextModel sizes must be GPUVector`);if(o&&(!j.isFixedSizeList(o)||o.listSize!==2||!(o.children[0]?.type instanceof M)))throw Error(`ArrowTextModel pixelOffsets must be GPUVector`)}function vi(e){let t=[[`positions`,e.positions],[`texts`,e.texts],[`colors`,e.colors],[`angles`,e.angles],[`sizes`,e.sizes],[`pixelOffsets`,e.pixelOffsets],[`clipRects`,e.clipRects]].filter(([,e])=>e!==void 0),[n,r]=t[0];for(let[e,i]of t.slice(1))if(i.length!==r.length)throw Error(`ArrowTextModel ${e} rows must match ${n} rows (${i.length} !== ${r.length})`)}function yi(e){let t=[[`positions`,e.positions,e.sourceVectors.positions],[`texts`,e.texts,e.sourceVectors.texts],[`colors`,e.colors,e.sourceVectors.colors],[`angles`,e.angles,e.sourceVectors.angles],[`sizes`,e.sizes,e.sourceVectors.sizes],[`pixelOffsets`,e.pixelOffsets,e.sourceVectors.pixelOffsets],[`clipRects`,e.clipRects,e.sourceVectors.clipRects]];for(let[e,n,r]of t){if(n&&!r)throw Error(`ArrowTextModel ${e} GPU rows require matching sourceVectors rows`);if(!n&&r)throw Error(`ArrowTextModel sourceVectors.${e} requires matching GPU rows`);n&&r&&bi(`ArrowTextModel`,e,n,r)}}function bi(e,t,n,r){if(r.length!==n.length)throw Error(`${e} sourceVectors.${t} rows must match GPU rows (${r.length} !== ${n.length})`);if(r.data.length!==n.data.length)throw Error(`${e} sourceVectors.${t} batch count must match GPU batches`);for(let i=0;i<r.data.length;i++)if(r.data[i].length!==n.data[i].length)throw Error(`${e} sourceVectors.${t} batch ${i} rows must match GPU rows`)}function xi(e){if(!e.sourceVectors)throw Error(`ArrowTextStorageModel requires explicit sourceVectors for CPU glyph expansion`);wi(e),ki(e),Ai(e);let{sourceVectors:t}=e,n=[],r=e.rowIndexBase??0;for(let i=0;i<e.texts.data.length;i++){let a=e.texts.data[i],o=e.positions.data[i];n.push({batchRowIndexBase:r,rowStorageIndexBase:Ni(o,`positions`,i),texts:mi(t.texts,`texts`,i),clipRects:t.clipRects?mi(t.clipRects,`clipRects`,i):void 0,positionsBuffer:o.buffer,colorsBuffer:e.colors?.data[i].buffer,anglesBuffer:e.angles?.data[i].buffer,sizesBuffer:e.sizes?.data[i].buffer,pixelOffsetsBuffer:e.pixelOffsets?.data[i].buffer,textAnchorsBuffer:e.textAnchors?.data[i].buffer,alignmentBaselinesBuffer:e.alignmentBaselines?.data[i].buffer}),r+=a.length}return{texts:t.texts,batches:n}}function Si(e){if(!e.sourceVectors)throw Error(`ArrowTextDictionaryStorageModel requires explicit sourceVectors for compressed dictionary glyph layout`);ji(e),ki(e,`ArrowTextDictionaryStorageModel`),Mi(e);let{sourceVectors:t}=e,n=[],r=e.rowIndexBase??0;for(let i=0;i<e.texts.data.length;i++){let a=e.texts.data[i],o=e.positions.data[i];n.push({batchRowIndexBase:r,rowStorageIndexBase:Ni(o,`positions`,i),texts:mi(t.texts,`texts`,i),clipRects:t.clipRects?mi(t.clipRects,`clipRects`,i):void 0,positionsBuffer:o.buffer,colorsBuffer:e.colors?.data[i].buffer,anglesBuffer:e.angles?.data[i].buffer,sizesBuffer:e.sizes?.data[i].buffer,pixelOffsetsBuffer:e.pixelOffsets?.data[i].buffer,textAnchorsBuffer:e.textAnchors?.data[i].buffer,alignmentBaselinesBuffer:e.alignmentBaselines?.data[i].buffer}),r+=a.length}return{texts:t.texts,batches:n}}function Ci(e,t){Ti(t),ki(t,`TextStorageModel`);let n=t.textBatches??Ei(e,t);if(n.length!==t.texts.data.length)throw Error(`TextStorageModel textBatches must match texts GPUVector batch count`);let r=[],i=t.rowIndexBase??0;for(let e=0;e<t.texts.data.length;e++){let a=t.texts.data[e],o=t.positions.data[e],s=n[e];if(!s)throw Error(`TextStorageModel textBatches is missing batch ${e}`);if(s.rowCount!==a.length)throw Error(`TextStorageModel textBatches rows must match texts GPU rows`);r.push({...s,batchRowIndexBase:i,rowStorageIndexBase:Ni(o,`positions`,e),positionsBuffer:o.buffer,colorsBuffer:t.colors?.data[e].buffer,anglesBuffer:t.angles?.data[e].buffer,sizesBuffer:t.sizes?.data[e].buffer,pixelOffsetsBuffer:t.pixelOffsets?.data[e].buffer,textAnchorsBuffer:t.textAnchors?.data[e].buffer,alignmentBaselinesBuffer:t.alignmentBaselines?.data[e].buffer,clipRectsBuffer:t.clipRects?Oi(t.clipRects,e):void 0}),i+=a.length}return{batches:r}}function wi(e){let t=H(e.texts),n=H(e.positions),r=e.colors?H(e.colors):void 0,i=e.angles?H(e.angles):void 0,a=e.sizes?H(e.sizes):void 0,o=e.pixelOffsets?H(e.pixelOffsets):void 0,s=e.textAnchors?H(e.textAnchors):void 0,c=e.alignmentBaselines?H(e.alignmentBaselines):void 0;if(!hi(e.texts))throw Error(`ArrowTextStorageModel texts must be GPUVector`);if(!br(e.sourceVectors.texts))throw Error(`ArrowTextStorageModel sourceVectors.texts must be Utf8 or Dictionary<Utf8>`);if(!Me.compareTypes(e.sourceVectors.texts.type,t))throw Error(`ArrowTextStorageModel sourceVectors.texts type must match GPU texts type`);if(!j.isFixedSizeList(n)||n.listSize!==2||!(n.children[0]?.type instanceof M))throw Error(`ArrowTextStorageModel positions must be GPUVector`);if(r&&(!j.isFixedSizeList(r)||r.listSize!==4||!(r.children[0]?.type instanceof k)))throw Error(`ArrowTextStorageModel colors must be GPUVector`);if(i&&!(i instanceof M))throw Error(`ArrowTextStorageModel angles must be GPUVector`);if(a&&!(a instanceof M))throw Error(`ArrowTextStorageModel sizes must be GPUVector`);if(o&&(!j.isFixedSizeList(o)||o.listSize!==2||!(o.children[0]?.type instanceof M)))throw Error(`ArrowTextStorageModel pixelOffsets must be GPUVector`);if(s&&!(s instanceof k))throw Error(`ArrowTextStorageModel textAnchors must be GPUVector`);if(c&&!(c instanceof k))throw Error(`ArrowTextStorageModel alignmentBaselines must be GPUVector`);let l=e.sourceVectors.clipRects;Zi(l,e.texts.length)}function Ti(e){pt(e)}function Ei(e,t){return t.texts.data.map((n,r)=>{if(n.byteOffset!==0||n.byteStride!==1)throw Error(`TextStorageModel GPUVector UTF-8 batches must be zero-offset byte buffers`);let{valueOffsets:i,nullBitmap:a,valueByteLength:o}=n;if(!i||o===void 0)throw Error(`TextStorageModel GPUVector UTF-8 batches require row offset metadata`);let s=new Uint32Array(n.length*2),c=Array(n.length+1);c[0]=0;for(let e=0;e<n.length;e++){let t=Di(a,e),n=t?i[e]??0:0,r=t?i[e+1]??n:n;s[e*2]=n,s[e*2+1]=r,c[e+1]=Math.max(c[e]??0,r)}let l=e.createBuffer({id:`${t.id||`text-storage-model`}-utf8-row-byte-ranges-${r}`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:s.byteLength>0?s:new Uint32Array(2)});return{rowCount:n.length,startIndices:c,rowByteRanges:s,rowByteRangesBuffer:l,utf8BytesBuffer:n.buffer,byteLength:o,inputByteLength:s.byteLength+o,ownsRowByteRangesBuffer:!0}})}function Di(e,t){return!e||!!(e[t>>3]&1<<(t&7))}function Oi(e,t){let n=e.data[t];if(!n)throw Error(`TextStorageModel clipRects is missing batch ${t}`);if(n.byteOffset!==0||n.byteStride!==Float32Array.BYTES_PER_ELEMENT*4)throw Error(`TextStorageModel GPUVector clipRects batches must be zero-offset packed Float32x4 buffers`);return n.buffer}function ki(e,t=`ArrowTextStorageModel`){let n=[[`positions`,e.positions],[`texts`,e.texts],[`colors`,e.colors],[`angles`,e.angles],[`sizes`,e.sizes],[`pixelOffsets`,e.pixelOffsets],[`textAnchors`,e.textAnchors],[`alignmentBaselines`,e.alignmentBaselines],[`clipRects`,e.clipRects]].filter(([,e])=>e!==void 0),[r,i]=n[0];for(let[e,a]of n.slice(1)){if(a.length!==i.length)throw Error(`${t} ${e} rows must match ${r} rows (${a.length} !== ${i.length})`);if(a.data.length!==i.data.length)throw Error(`${t} ${e} batch count must match ${r} batch count`);for(let n=0;n<a.data.length;n++)if(a.data[n].length!==i.data[n].length)throw Error(`${t} ${e} batch ${n} rows must match ${r}`)}}function Ai(e){if(bi(`ArrowTextStorageModel`,`texts`,e.texts,e.sourceVectors.texts),e.clipRects&&!e.sourceVectors.clipRects)throw Error(`ArrowTextStorageModel clipRects GPU rows require matching sourceVectors rows`);if(!e.clipRects&&e.sourceVectors.clipRects)throw Error(`ArrowTextStorageModel sourceVectors.clipRects requires matching GPU clipRects rows`);e.clipRects&&e.sourceVectors.clipRects&&bi(`ArrowTextStorageModel`,`clipRects`,e.clipRects,e.sourceVectors.clipRects)}function ji(e){let t=H(e.texts),n=H(e.positions),r=e.colors?H(e.colors):void 0,i=e.angles?H(e.angles):void 0,a=e.sizes?H(e.sizes):void 0,o=e.pixelOffsets?H(e.pixelOffsets):void 0,s=e.textAnchors?H(e.textAnchors):void 0,c=e.alignmentBaselines?H(e.alignmentBaselines):void 0;if(!gi(e.texts))throw Error(`ArrowTextDictionaryStorageModel texts must be GPUVector`);if(!yr(e.sourceVectors.texts))throw Error(`ArrowTextDictionaryStorageModel sourceVectors.texts must be Dictionary<Utf8>`);if(!Me.compareTypes(e.sourceVectors.texts.type,t))throw Error(`ArrowTextDictionaryStorageModel sourceVectors.texts type must match GPU texts type`);if(!j.isFixedSizeList(n)||n.listSize!==2||!(n.children[0]?.type instanceof M))throw Error(`ArrowTextDictionaryStorageModel positions must be GPUVector`);if(r&&(!j.isFixedSizeList(r)||r.listSize!==4||!(r.children[0]?.type instanceof k)))throw Error(`ArrowTextDictionaryStorageModel colors must be GPUVector`);if(i&&!(i instanceof M))throw Error(`ArrowTextDictionaryStorageModel angles must be GPUVector`);if(a&&!(a instanceof M))throw Error(`ArrowTextDictionaryStorageModel sizes must be GPUVector`);if(o&&(!j.isFixedSizeList(o)||o.listSize!==2||!(o.children[0]?.type instanceof M)))throw Error(`ArrowTextDictionaryStorageModel pixelOffsets must be GPUVector`);if(s&&!(s instanceof k))throw Error(`ArrowTextDictionaryStorageModel textAnchors must be GPUVector`);if(c&&!(c instanceof k))throw Error(`ArrowTextDictionaryStorageModel alignmentBaselines must be GPUVector`);let l=e.sourceVectors.clipRects;Zi(l,e.texts.length)}function Mi(e){if(bi(`ArrowTextDictionaryStorageModel`,`texts`,e.texts,e.sourceVectors.texts),e.clipRects&&!e.sourceVectors.clipRects)throw Error(`ArrowTextDictionaryStorageModel clipRects GPU rows require matching sourceVectors rows`);if(!e.clipRects&&e.sourceVectors.clipRects)throw Error(`ArrowTextDictionaryStorageModel sourceVectors.clipRects requires matching GPU clipRects rows`);e.clipRects&&e.sourceVectors.clipRects&&bi(`ArrowTextDictionaryStorageModel`,`clipRects`,e.clipRects,e.sourceVectors.clipRects)}function Ni(e,t,n){if(!Number.isFinite(e.byteStride)||e.byteStride<=0)throw Error(`ArrowTextStorageModel ${t} batch ${n} has invalid byte stride`);let r=e.byteOffset/e.byteStride;if(!Number.isInteger(r))throw Error(`ArrowTextStorageModel ${t} batch ${n} byte offset is not row aligned`);return r}function Pi(e,t){return{...Fi(e,t),textProps:t}}function Fi(e,t){let n=pi(t),r=qi(t),i=sn(t.uniforms,r.fontRenderSettings),a=fi({labelTable:n.labelTable,texts:n.texts,clipRects:n.clipRects,fontAtlas:r.fontAtlas,lineHeight:r.lineHeight,characterSet:r.characterSet,rowIndexBase:t.rowIndexBase,color:t.color,angle:t.angle,size:t.size}),o=Ii(t),s=ye({device:e,recordOffsets:a.glyphLayout.startIndices,recordByteStride:n.clipRects?ti:ei,resourceLabel:`ArrowTextModel expanded glyph vertex data`}),c=s.map(n=>Ri(e,t,{glyphTable:a,shaderLayout:o,generatedBufferBatch:n,rowIndexBase:0})),l=c[0];if(!l)throw Error(`ArrowTextModel requires at least one generated glyph render batch`);let u=s.map((e,t)=>({rowStart:e.rowStart,rowEnd:e.rowEnd,glyphCount:e.recordCount,expandedGlyphVertexData:c[t].buffer})),d=l,{atlasTexture:f,ownsAtlasTexture:p}=ia(e,t,r.fontAtlas),m={...t,vs:t.vs??(n.clipRects?`#version 300 es
precision highp float;

in vec2 positions;
in ivec2 glyphOffsets;
in uvec4 glyphFrames;
in uint glyphPages;
in vec4 glyphClipRects;

out vec2 vTextureCoordinate;
flat out uint vAtlasPage;

uniform highp sampler2DArray fontAtlasTexture;

vec2 getCorner(int vertexIndex) {
  if (vertexIndex == 0) return vec2(0.0, 0.0);
  if (vertexIndex == 1) return vec2(1.0, 0.0);
  if (vertexIndex == 2) return vec2(1.0, 1.0);
  if (vertexIndex == 3) return vec2(0.0, 0.0);
  if (vertexIndex == 4) return vec2(1.0, 1.0);
  return vec2(0.0, 1.0);
}

bool isGlyphVertexClipped(vec2 glyphVertexOffset, vec4 clipRect) {
  if (clipRect.z >= 0) {
    float clipMinX = clipRect.x;
    float clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    float clipMinY = clipRect.y;
    float clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

void main() {
  vec2 corner = getCorner(gl_VertexID % 6);
  vec2 atlasSize = vec2(textureSize(fontAtlasTexture, 0).xy);
  vec4 glyphFrame = vec4(glyphFrames);
  vec2 glyphOffset = vec2(glyphOffsets);
  vec2 glyphSize = glyphFrame.zw;
  vec2 glyphVertexOffset = glyphOffset + corner * glyphSize;
  vec2 glyphPosition = positions + glyphVertexOffset * 0.001;
  gl_Position = isGlyphVertexClipped(glyphVertexOffset, glyphClipRects)
    ? vec4(0.0)
    : vec4(glyphPosition, 0.0, 1.0);
  vTextureCoordinate = (glyphFrame.xy + corner * glyphSize) / atlasSize;
  vAtlasPage = glyphPages;
}
`:`#version 300 es
precision highp float;

in vec2 positions;
in ivec2 glyphOffsets;
in uvec4 glyphFrames;
in uint glyphPages;

out vec2 vTextureCoordinate;
flat out uint vAtlasPage;

uniform highp sampler2DArray fontAtlasTexture;

vec2 getCorner(int vertexIndex) {
  if (vertexIndex == 0) return vec2(0.0, 0.0);
  if (vertexIndex == 1) return vec2(1.0, 0.0);
  if (vertexIndex == 2) return vec2(1.0, 1.0);
  if (vertexIndex == 3) return vec2(0.0, 0.0);
  if (vertexIndex == 4) return vec2(1.0, 1.0);
  return vec2(0.0, 1.0);
}

void main() {
  vec2 corner = getCorner(gl_VertexID % 6);
  vec2 atlasSize = vec2(textureSize(fontAtlasTexture, 0).xy);
  vec4 glyphFrame = vec4(glyphFrames);
  vec2 glyphOffset = vec2(glyphOffsets);
  vec2 glyphSize = glyphFrame.zw;
  vec2 glyphPosition = positions + (glyphOffset + corner * glyphSize) * 0.001;
  gl_Position = vec4(glyphPosition, 0.0, 1.0);
  vTextureCoordinate = (glyphFrame.xy + corner * glyphSize) / atlasSize;
  vAtlasPage = glyphPages;
}
`),fs:t.fs??it,uniforms:i,shaderLayout:o,bindings:{...t.bindings||{},fontAtlasTexture:f},attributes:{...t.attributes||{},[Qr]:d.buffer},bufferLayout:[...t.bufferLayout||[],d.bufferLayout],vertexCount:t.vertexCount??6,instanceCount:a.glyphLayout.glyphCount,table:xe(e,Li(a.table,s),{shaderLayout:o}),tableCount:`none`},h=!1;return{modelProps:m,glyphLayout:a.glyphLayout,glyphTable:a,expandedGlyphVertexData:d.buffer,renderBatches:u,atlasTexture:f,glyphAttributeBuildTimeMs:a.glyphAttributeBuildTimeMs,glyphAttributeByteLength:a.attributeByteLength,fontRenderSettings:r.fontRenderSettings,defaultFragmentShaderUniforms:i,mappingState:r,destroy:()=>{if(!h){h=!0,p&&f.destroy();for(let e of u)e.expandedGlyphVertexData.destroy();m.table?.destroy()}}}}function Ii(e){return e.shaderLayout??(e.clipRects?et:$e)}function Li(e,t){let n=new Set([L,R,z,B,V]),r=[],i={};for(let t of e.schema.fields){if(n.has(t.name))continue;let a=e.getChild(t.name);a&&(r.push(t),i[t.name]=a)}let a=new O(new Fe(r,new Map(e.schema.metadata)),i);if(!t||t.length<=1)return a;let o=t.flatMap(e=>a.slice(e.recordStart,e.recordEnd).batches);return new O(a.schema,o)}function Ri(e,t,{glyphTable:n,shaderLayout:r,generatedBufferBatch:i,rowIndexBase:a=0}){let{glyphLayout:o}=n,s=n.table.getChild(B),c=s?x(s):void 0,l=c?ti:ei,u=i.byteLength,d=new ArrayBuffer(Math.max(u,l)),f=new Int16Array(d),m=new Uint16Array(d),h=new Uint32Array(d),g=new Float32Array(d),_=Ca(o.startIndices,a);for(let e=i.recordStart;e<i.recordEnd;e++){let t=e-i.recordStart,n=t*l/Int16Array.BYTES_PER_ELEMENT,r=t*l/Uint32Array.BYTES_PER_ELEMENT,a=t*l/Float32Array.BYTES_PER_ELEMENT,s=e*2,u=e*4;if(f[n]=o.glyphOffsets[s],f[n+1]=o.glyphOffsets[s+1],m[n+2]=o.glyphFrames[u],m[n+3]=o.glyphFrames[u+1],m[n+4]=o.glyphFrames[u+2],m[n+5]=o.glyphFrames[u+3],m[n+6]=o.glyphPages[e],h[r+4]=_[e],c){let t=e*4;g[a+5]=c[t],g[a+6]=c[t+1],g[a+7]=c[t+2],g[a+8]=c[t+3]}}let v=new Set(r.attributes.map(e=>e.name)),y=[];return v.has(L)&&y.push({attribute:L,format:`sint16x2`,byteOffset:0}),v.has(R)&&y.push({attribute:R,format:`uint16x4`,byteOffset:Int16Array.BYTES_PER_ELEMENT*2}),v.has(z)&&y.push({attribute:z,format:`uint16`,byteOffset:Int16Array.BYTES_PER_ELEMENT*6}),v.has(V)&&y.push({attribute:V,format:`uint32`,byteOffset:Int16Array.BYTES_PER_ELEMENT*8}),c&&v.has(B)&&y.push({attribute:B,format:`float32x4`,byteOffset:ei}),{buffer:e.createBuffer({id:`${t.id||`arrow-text-model`}-expanded-glyph-vertex-data-${i.rowStart}`,usage:p.VERTEX|p.COPY_DST|p.COPY_SRC,data:new Uint8Array(d)}),bufferLayout:{name:Qr,stepMode:`instance`,byteStride:l,attributes:y},byteLength:u}}function zi(e,t){if(e.type!==`webgpu`)throw Error(`createArrowTextStorageState requires a WebGPU device`);if(!Lt(e))throw Error(`createArrowTextStorageState requires at least 7 storage buffer bindings per shader stage`);let n=xi(t),r=qi(t),{atlasTexture:i,ownsAtlasTexture:a}=ia(e,t,r.fontAtlas),o=!!(Rt(e)&&r.characterSet&&_r(n.texts)),s=t.rowIndexColumn===!0,c=s?Ze:$r,l,u,d,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=[],x=[],S=[],C=[],w=Qi(e,t);if(b.push(...w.ownedResources),_+=w.byteLength,o){let i=wn(r.characterSet,{fontAtlas:r.fontAtlas,lineHeight:r.lineHeight});d=i,u=ra(e,t,i.glyphFrames),v=u.byteLength;for(let[a,o]of n.batches.entries()){let n=$i(e,t,o,w,r.fontRenderSettings),l=Mr(o.texts),u=Wi(e,t,o.batchRowIndexBase,l.startIndices);x.push(u.buffer),g+=u.byteLength;let d=Jt(e,{id:t.id},i.glyphMetrics),v=Zt(e,{id:t.id},i.glyphLookup),T=Yt(e,{id:t.id},i.glyphPages),E=Xt(e,{id:t.id},i.glyphKernings),ee=ye({device:e,recordOffsets:l.startIndices,recordByteStride:c,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`ArrowTextStorageModel UTF-8 generated glyph vertex data`});for(let c of ee){let u=la(l,c),f=$t(e,{id:t.id},{utf8TextInput:u,baselineOffsetY:i.baselineOffsetY,glyphLookupCount:i.glyphLookup.length/2,labelCount:c.rowEnd-c.rowStart,batchRowIndexBase:c.rowStart,rowStorageIndexBase:o.rowStorageIndexBase+c.rowStart,alignment:na(t,n,r.lineHeight)}),p=tn(e,{id:t.id},u.byteLength,s);rn(e,{id:t.id},{utf8Input:f,glyphLookup:v,glyphMetrics:d,glyphPages:T,glyphKernings:E,generated:p,outputSlotCount:u.byteLength,labelCount:c.rowEnd-c.rowStart,alignment:{rowTextAnchorsBuffer:K(n.rowTextAnchorsBuffer),rowAlignmentBaselinesBuffer:K(n.rowAlignmentBaselinesBuffer)}});let m=Ui(e,t,o.batchRowIndexBase,c);C.push({rowBindingBatchIndex:a,rowStart:c.rowStart,rowEnd:c.rowEnd,glyphIndexBase:c.recordStart,glyphCount:u.byteLength,compactGlyphVertexData:p.compactGlyphVertexData,storageRenderConfigBuffer:m}),x.push(m),g+=m.byteLength,h+=p.byteLength,y+=f.byteLength,f.rowByteRangesBuffer.destroy(),f.utf8BytesBuffer.destroy(),f.expansionConfigBuffer.destroy()}S.push({...n,batchRowIndexBase:o.batchRowIndexBase,rowCount:o.texts.length,glyphCount:l.byteLength,rowGlyphStartsBuffer:u.buffer}),f+=l.byteLength,p+=l.textInputBuildTimeMs,m+=l.inputByteLength,_+=n.ownedByteLength,y+=v.byteLength+d.byteLength+T.byteLength+E.byteLength,b.push(...n.ownedResources),d.buffer.destroy(),v.buffer.destroy(),T.buffer.destroy(),E.buffer.destroy()}}else for(let[i,a]of n.batches.entries()){let n=$i(e,t,a,w,r.fontRenderSettings),o=Lr({texts:a.texts,fontAtlas:r.fontAtlas,lineHeight:r.lineHeight,characterSet:r.characterSet}),d=Wi(e,t,a.batchRowIndexBase,o.startIndices);x.push(d.buffer),g+=d.byteLength,l??=o,u??=ra(e,t,o.glyphFrames),i===0&&(v=u.byteLength);let T=Jt(e,{id:t.id},o.glyphMetrics),E=Yt(e,{id:t.id},o.glyphPages),ee=Xt(e,{id:t.id},o.glyphKernings),te=ye({device:e,recordOffsets:o.startIndices,recordByteStride:c,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`ArrowTextStorageModel compact generated glyph vertex data`});for(let c of te){let l=ca(o,c),u=Qt(e,{id:t.id},l,c.rowStart,na(t,n,r.lineHeight),a.rowStorageIndexBase+c.rowStart),d=tn(e,{id:t.id},l.glyphCount,s);nn(e,{id:t.id},{compactInput:u,glyphMetrics:T,glyphPages:E,glyphKernings:ee,generated:d,glyphCount:l.glyphCount,labelCount:c.rowEnd-c.rowStart,alignment:{rowTextAnchorsBuffer:K(n.rowTextAnchorsBuffer),rowAlignmentBaselinesBuffer:K(n.rowAlignmentBaselinesBuffer),useRowTextAnchors:!!t.textAnchors,useRowAlignmentBaselines:!!t.alignmentBaselines}});let f=Ui(e,t,a.batchRowIndexBase,c);C.push({rowBindingBatchIndex:i,rowStart:c.rowStart,rowEnd:c.rowEnd,glyphIndexBase:c.recordStart,glyphCount:l.glyphCount,compactGlyphVertexData:d.compactGlyphVertexData,storageRenderConfigBuffer:f}),x.push(f),g+=f.byteLength,h+=d.byteLength,y+=u.byteLength,u.glyphRangesBuffer.destroy(),u.glyphIdsBuffer.destroy(),u.expansionConfigBuffer.destroy()}S.push({...n,batchRowIndexBase:a.batchRowIndexBase,rowCount:a.texts.length,glyphCount:o.glyphCount,rowGlyphStartsBuffer:d.buffer}),f+=o.glyphCount,p+=o.glyphStreamBuildTimeMs,m+=o.compactStreamByteLength,_+=n.ownedByteLength,y+=T.byteLength+E.byteLength+ee.byteLength,b.push(...n.ownedResources),T.buffer.destroy(),E.buffer.destroy(),ee.buffer.destroy()}u??=ra(e,t,new Float32Array(4));let T=!1;return{glyphStream:l,atlasTexture:i,characterSet:r.characterSet,glyphCount:f,glyphAttributeBuildTimeMs:p,glyphAttributeByteLength:h+g,compactStreamBuildTimeMs:p,compactStreamByteLength:m,generatedRenderBufferByteLength:h,renderControlByteLength:g,rowStorageByteLength:_,glyphDefinitionStorageByteLength:v,transientComputeInputByteLength:y,hasGlyphRowIndices:s,fontRenderSettings:r.fontRenderSettings,batches:S,renderBatches:C,ownedRowBindingResources:b,ownedGlyphResources:x,glyphFramesBuffer:u.buffer,arrowAppendContext:{defaultBuffers:w,mappingState:r,useGpuUtf8Decode:o,utf8GlyphDefinitions:d},destroy:()=>{if(!T){T=!0,a&&i.destroy(),G(b),G(x),u.buffer.destroy();for(let e of C)e.compactGlyphVertexData.destroy()}}}}function Bi(e,t){if(e.type!==`webgpu`)throw Error(`createTextStorageStateFromGPUVectors requires a WebGPU device`);if(!Rt(e))throw Error(`createTextStorageStateFromGPUVectors requires at least 10 storage buffer bindings per shader stage`);let n=Ci(e,t),r=Ji(t),i=r.characterSet??new Set(Object.keys(r.fontAtlas.mapping)),{atlasTexture:a,ownsAtlasTexture:o}=ia(e,t,r.fontAtlas),s=wn(i,{fontAtlas:r.fontAtlas,lineHeight:r.lineHeight}),c=ra(e,t,s.glyphFrames),l=t.rowIndexColumn===!0,u=l?Ze:$r,d=0,f=0,p=0,m=0,h=0,g=0,_=[],v=[],y=[],b=[],x=Qi(e,t);_.push(...x.ownedResources),h+=x.byteLength;for(let[i,a]of n.batches.entries()){let n=$i(e,t,a,x,r.fontRenderSettings),o=Wi(e,t,a.batchRowIndexBase,a.startIndices);v.push(o.buffer),m+=o.byteLength;let c=Jt(e,{id:t.id},s.glyphMetrics),S=Yt(e,{id:t.id},s.glyphPages),C=Xt(e,{id:t.id},s.glyphKernings),w=Zt(e,{id:t.id},s.glyphLookup),T=ye({device:e,recordOffsets:a.startIndices,recordByteStride:u,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`TextStorageModel GPUVector UTF-8 generated glyph vertex data`});for(let o of T){let u=ua(e,t,a,o),d=en(e,{id:t.id},{rowByteRangesBuffer:u.rowByteRangesBuffer,utf8BytesBuffer:K(a.utf8BytesBuffer),inputByteLength:u.inputByteLength,baselineOffsetY:s.baselineOffsetY,glyphLookupCount:s.glyphLookup.length/2,labelCount:o.rowEnd-o.rowStart,batchRowIndexBase:o.rowStart,rowStorageIndexBase:a.rowStorageIndexBase+o.rowStart,outputByteBase:o.recordStart,alignment:na(t,n,r.lineHeight)}),f=tn(e,{id:t.id},o.recordCount,l);rn(e,{id:t.id},{utf8Input:d,glyphLookup:w,glyphMetrics:c,glyphPages:S,glyphKernings:C,generated:f,outputSlotCount:o.recordCount,labelCount:o.rowEnd-o.rowStart,alignment:{rowTextAnchorsBuffer:K(n.rowTextAnchorsBuffer),rowAlignmentBaselinesBuffer:K(n.rowAlignmentBaselinesBuffer)}});let h=Ui(e,t,a.batchRowIndexBase,o);b.push({rowBindingBatchIndex:i,rowStart:o.rowStart,rowEnd:o.rowEnd,glyphIndexBase:o.recordStart,glyphCount:o.recordCount,compactGlyphVertexData:f.compactGlyphVertexData,storageRenderConfigBuffer:h}),v.push(h),m+=h.byteLength,p+=f.byteLength,g+=d.byteLength,d.expansionConfigBuffer.destroy(),u.ownsRowByteRangesBuffer&&u.rowByteRangesBuffer.destroy()}y.push({...n,batchRowIndexBase:a.batchRowIndexBase,rowCount:a.rowCount,glyphCount:a.byteLength,rowGlyphStartsBuffer:o.buffer}),d+=a.byteLength,f+=a.inputByteLength,h+=n.ownedByteLength,g+=w.byteLength+c.byteLength+S.byteLength+C.byteLength,_.push(...n.ownedResources),c.buffer.destroy(),w.buffer.destroy(),S.buffer.destroy(),C.buffer.destroy(),a.ownsRowByteRangesBuffer&&a.rowByteRangesBuffer.destroy()}let S=!1;return{atlasTexture:a,characterSet:i,glyphCount:d,glyphAttributeBuildTimeMs:0,glyphAttributeByteLength:p+m,compactStreamBuildTimeMs:0,compactStreamByteLength:f,generatedRenderBufferByteLength:p,renderControlByteLength:m,rowStorageByteLength:h,glyphDefinitionStorageByteLength:c.byteLength,transientComputeInputByteLength:g,hasGlyphRowIndices:l,fontRenderSettings:r.fontRenderSettings,glyphFramesBuffer:c.buffer,batches:y,renderBatches:b,ownedRowBindingResources:_,ownedGlyphResources:v,destroy:()=>{if(!S){S=!0,o&&a.destroy(),G(_),G(v),c.buffer.destroy();for(let e of b)e.compactGlyphVertexData.destroy()}}}}function Vi(e,t){if(e.type!==`webgpu`)throw Error(`createArrowTextDictionaryStorageState requires a WebGPU device`);let n=Si(t),r=qi(t),{atlasTexture:i,ownsAtlasTexture:a}=ia(e,t,r.fontAtlas),o,s=0,c=0,l=0,u=0,d=0,f=0,p=0,m=[],h=[],g=[],_=[],v=Qi(e,t);m.push(...v.ownedResources),f+=v.byteLength;for(let[i,a]of n.batches.entries()){let n=$i(e,t,a,v,r.fontRenderSettings),y=Rr({texts:a.texts,fontAtlas:r.fontAtlas,lineHeight:r.lineHeight,characterSet:r.characterSet}),b=Gi(y),x=ea(e,t,`row-dictionary-records-${a.batchRowIndexBase}`,b,new Uint32Array(2)),S=ea(e,t,`dictionary-glyph-ranges-${a.batchRowIndexBase}`,y.dictionaryGlyphRanges,new Uint32Array(2)),C=ea(e,t,`dictionary-glyph-records-${a.batchRowIndexBase}`,y.dictionaryGlyphRecords,new Uint32Array(2)),w=ra(e,t,y.glyphFrames),T=ye({device:e,recordOffsets:y.startIndices,recordByteStride:1,maxBatchByteLength:e.limits.maxStorageBufferBindingSize,resourceLabel:`ArrowTextDictionaryStorageModel glyph instances`});for(let n of T){let r=Hi(e,t,a.batchRowIndexBase,n);_.push({rowBindingBatchIndex:i,rowStart:n.rowStart,rowEnd:n.rowEnd,glyphIndexBase:n.recordStart,glyphCount:n.recordCount,dictionaryRenderConfigBuffer:r}),h.push(r),d+=r.byteLength}g.push({...n,batchRowIndexBase:a.batchRowIndexBase,rowCount:a.texts.length,glyphCount:y.glyphCount,rowDictionaryRecordsBuffer:x,dictionaryGlyphRangesBuffer:S,dictionaryGlyphRecordsBuffer:C,glyphFramesBuffer:w.buffer,dictionaryGlyphCount:y.dictionaryGlyphCount,dictionaryValueCount:y.dictionaryValueCount}),o??=y,s+=y.glyphCount,c+=y.dictionaryGlyphCount,l+=y.dictionaryValueCount,u+=y.glyphStreamBuildTimeMs,d+=b.byteLength+y.dictionaryGlyphRanges.byteLength+y.dictionaryGlyphRecords.byteLength,f+=n.ownedByteLength,p+=w.byteLength,m.push(...n.ownedResources),h.push(x,S,C,w.buffer)}let y=!1;return{glyphStream:o,atlasTexture:i,characterSet:r.characterSet,glyphCount:s,dictionaryGlyphCount:c,dictionaryValueCount:l,glyphAttributeBuildTimeMs:u,glyphAttributeByteLength:0,compactStreamBuildTimeMs:u,compactStreamByteLength:d,generatedRenderBufferByteLength:0,rowStorageByteLength:f,glyphDefinitionStorageByteLength:p,transientComputeInputByteLength:0,fontRenderSettings:r.fontRenderSettings,batches:g,renderBatches:_,ownedRowBindingResources:m,ownedDictionaryResources:h,destroy:()=>{y||(y=!0,a&&i.destroy(),G(m),G(h))}}}function Hi(e,t,n,r){let i=new Uint32Array(di/Uint32Array.BYTES_PER_ELEMENT);return i[0]=r.recordStart,i[1]=r.rowStart,i[2]=r.rowEnd,i[3]=0,new d(e,{id:`${t.id||`arrow-text-dictionary-storage-model`}-render-config-${n}-${r.rowStart}`,usage:p.UNIFORM|p.COPY_DST|p.COPY_SRC,data:i})}function Ui(e,t,n,r){let i=new Uint32Array(ui/Uint32Array.BYTES_PER_ELEMENT);return i[0]=r.recordStart,i[1]=r.rowStart,i[2]=r.rowEnd,i[3]=0,new d(e,{id:`${t.id||`arrow-text-storage-model`}-render-config-${n}-${r.rowStart}`,usage:p.UNIFORM|p.COPY_DST|p.COPY_SRC,data:i})}function Wi(e,t,n,r){let i=new Uint32Array(r);return{buffer:e.createBuffer({id:`${t.id||`arrow-text-storage-model`}-row-glyph-starts-${n}`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:i.byteLength>0?i:new Uint32Array(1)}),byteLength:i.byteLength}}function Gi(e){let t=e.rowDictionaryIndices.length,n=new Uint32Array((t+1)*2);for(let r=0;r<t;r++)n[r*2]=e.rowDictionaryIndices[r]??li,n[r*2+1]=e.rowGlyphRanges[r*2]??0;return n[t*2]=li,n[t*2+1]=e.glyphCount,n}function Ki(){return globalThis.performance?.now()??Date.now()}function qi(e){return Yi(e.fontAtlas,e.lineHeight??1)}function Ji(e){return Yi(e.fontAtlas,e.lineHeight??1)}function Yi(e,t){return{lineHeight:t*e.lineHeight,characterSet:new Set(Object.keys(e.mapping)),fontAtlas:e,fontRenderSettings:e.renderSettings}}function Xi(e,t){if(e.getChild(t))throw Error(`ArrowTextModel labelTable column "${t}" is reserved`)}function Zi(e,t){if(e){if(e.length!==t)throw Error(`ArrowTextModel clipRects rows must match UTF-8 text rows`);if(!j.isFixedSizeList(e.type)||e.type.listSize!==4||!(e.type.children[0]?.type instanceof M))throw Error(`ArrowTextModel clipRects must be FixedSizeList<Float32>[4]`)}}function Qi(e,t){let n=t.id||`text-storage-model`,r=U(e,`${n}-default-row-colors`,D(new k,4,new Uint8Array(t.color??ni))),i=U(e,`${n}-default-row-angles`,q(new M,new Float32Array([t.angle??ri]))),a=U(e,`${n}-default-row-sizes`,q(new M,new Float32Array([t.size??ii]))),o=U(e,`${n}-default-row-pixel-offsets`,D(new M,2,new Float32Array(t.pixelOffset??ai))),s=U(e,`${n}-default-row-text-anchors`,q(new Oe,new Uint32Array([oa(t.textAnchor)]))),c=U(e,`${n}-default-row-alignment-baselines`,q(new Oe,new Uint32Array([sa(t.alignmentBaseline)]))),l=U(e,`${n}-default-row-clip-rects`,D(new M,4,new Float32Array([0,0,-1,-1])));return{colorsBuffer:W(r),anglesBuffer:W(i),sizesBuffer:W(a),pixelOffsetsBuffer:W(o),textAnchorsBuffer:W(s),alignmentBaselinesBuffer:W(c),clipRectsBuffer:W(l),byteLength:Uint8Array.BYTES_PER_ELEMENT*4+Float32Array.BYTES_PER_ELEMENT+Float32Array.BYTES_PER_ELEMENT+Float32Array.BYTES_PER_ELEMENT*2+Uint32Array.BYTES_PER_ELEMENT+Uint32Array.BYTES_PER_ELEMENT+Float32Array.BYTES_PER_ELEMENT*4,ownedResources:[r,i,a,o,s,c,l]}}function $i(e,t,n,r,i){let a=n.clipRects?aa(n.clipRects):void 0,o=a?U(e,`${t.id||`text-storage-model`}-row-clip-rects-${n.batchRowIndexBase}`,D(new M,4,a.byteLength>0?a:new Float32Array(4))):void 0,s=o?W(o):n.clipRectsBuffer?K(n.clipRectsBuffer):r.clipRectsBuffer,c=ta(t,n.batchRowIndexBase,n.rowStorageIndexBase,i),l=new d(e,{id:`${t.id||`text-storage-model`}-style-config-${n.batchRowIndexBase}`,usage:p.UNIFORM|p.COPY_DST|p.COPY_SRC,data:c}),u=[l,...o?[o]:[]];return{rowPositionsBuffer:n.positionsBuffer,rowStorageIndexBase:n.rowStorageIndexBase,rowColorsBuffer:n.colorsBuffer??r.colorsBuffer,rowAnglesBuffer:n.anglesBuffer??r.anglesBuffer,rowSizesBuffer:n.sizesBuffer??r.sizesBuffer,rowPixelOffsetsBuffer:n.pixelOffsetsBuffer??r.pixelOffsetsBuffer,rowTextAnchorsBuffer:n.textAnchorsBuffer??r.textAnchorsBuffer,rowAlignmentBaselinesBuffer:n.alignmentBaselinesBuffer??r.alignmentBaselinesBuffer,rowClipRectsBuffer:s,styleConfigBuffer:l,ownedResources:u,ownedByteLength:c.byteLength+(a?.byteLength??0)}}function U(e,t,n){return w(e,n,{name:t,id:t,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC})}function W(e){let[t,...n]=e.data;if(!t||n.length>0)throw Error(`Storage text vector "${e.name}" requires exactly one GPUData chunk`);let r=t.buffer;return r instanceof d?r.buffer:r}function ea(e,t,n,r,i,a=p.STORAGE|p.COPY_DST|p.COPY_SRC){return e.createBuffer({id:`${t.id||`arrow-text-dictionary-storage-model`}-${n}`,usage:a,data:r.byteLength>0?r:i})}function G(e){for(let t of e)t.destroy()}function ta(e,t,n,r){let i=new ArrayBuffer(80),a=new Float32Array(i),o=new Uint32Array(i),s=e.color??ni;return a[0]=s[0]/255,a[1]=s[1]/255,a[2]=s[2]/255,a[3]=s[3]/255,a[4]=e.angle??ri,a[5]=e.size??ii,a[6]=(e.pixelOffset??ai)[0],a[7]=(e.pixelOffset??ai)[1],o[8]=+!!e.colors,o[9]=+!!e.angles,o[10]=+!!e.sizes,o[11]=+!!e.pixelOffsets,o[12]=+!!e.clipRects,o[13]=t,o[14]=n,o[15]=0,a[16]=r.mode===`bitmap`?ci:r.threshold,a[17]=r.smoothing,o[18]=r.mode===`bitmap`?0:r.mode===`sdf`?1:2,a[19]=r.distanceRange??0,o}function na(e,t,n){return{rowTextAnchorsBuffer:K(t.rowTextAnchorsBuffer),rowAlignmentBaselinesBuffer:K(t.rowAlignmentBaselinesBuffer),useRowTextAnchors:!!e.textAnchors,useRowAlignmentBaselines:!!e.alignmentBaselines,textAnchor:oa(e.textAnchor),alignmentBaseline:sa(e.alignmentBaseline),lineHeight:n}}function K(e){return e instanceof d?e.buffer:e}function ra(e,t,n){return{buffer:e.createBuffer({id:`${t.id||`arrow-text-storage-model`}-glyph-frames`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:n.byteLength>0?n:new Float32Array(4)}),byteLength:n.byteLength}}function ia(e,t,n){return t.resources?{atlasTexture:t.resources.atlasTexture,ownsAtlasTexture:!1}:{atlasTexture:new u(e,{id:`${t.id||`text-model`}-atlas`,dimension:`2d-array`,data:[...n.pages]}),ownsAtlasTexture:!0}}function aa(e){return Zi(e,e.length),new Float32Array(x(e))}function oa(e){switch(e){case`middle`:return 1;case`end`:return 2;default:return oi}}function sa(e){switch(e){case`top`:return 1;case`bottom`:return 2;default:return si}}function ca(e,t){let n=t.rowEnd-t.rowStart,r=Array(n+1),i=new Uint32Array(n*2);r[0]=0;for(let a=0;a<n;a++){let n=t.rowStart+a,o=e.startIndices[n]??t.recordStart,s=e.startIndices[n+1]??t.recordStart,c=o-t.recordStart,l=s-t.recordStart;i[a*2]=c,i[a*2+1]=l,r[a+1]=l}let a=da(e.packedGlyphIds,t.recordStart,t.recordEnd);return{...e,startIndices:r,glyphCount:t.recordCount,labelGlyphRanges:i,packedGlyphIds:a,compactStreamByteLength:i.byteLength+a.byteLength,glyphStreamBuildTimeMs:0}}function la(e,t){let n=t.rowEnd-t.rowStart,r=new Uint32Array(n*2),i=Array(n+1);i[0]=0;for(let a=0;a<n;a++){let n=t.rowStart+a,o=e.rowByteRanges[n*2]??0,s=e.rowByteRanges[n*2+1]??o,c=s>o&&o>=t.recordStart&&s<=t.recordEnd,l=c?o-t.recordStart:0,u=c?s-t.recordStart:l;r[a*2]=l,r[a*2+1]=u,i[a+1]=Math.max(i[a]??0,u)}let a=ma(e.packedUtf8Bytes,t.recordStart,t.recordEnd);return{startIndices:i,rowByteRanges:r,packedUtf8Bytes:a,byteLength:t.recordCount,inputByteLength:r.byteLength+a.byteLength,textInputBuildTimeMs:0}}function ua(e,t,n,r){if(r.rowStart===0&&r.rowEnd===n.rowCount&&r.recordStart===0&&r.recordEnd===n.byteLength)return{rowByteRangesBuffer:n.rowByteRangesBuffer,inputByteLength:n.inputByteLength,ownsRowByteRangesBuffer:!1};let i=r.rowEnd-r.rowStart,a=new Uint32Array(i*2);for(let e=0;e<i;e++){let t=r.rowStart+e;a[e*2]=n.rowByteRanges[t*2]??0,a[e*2+1]=n.rowByteRanges[t*2+1]??a[e*2]}return{rowByteRangesBuffer:e.createBuffer({id:`${t.id||`text-storage-model`}-utf8-row-byte-ranges-${r.rowStart}`,usage:p.STORAGE|p.COPY_DST|p.COPY_SRC,data:a.byteLength>0?a:new Uint32Array(2)}),inputByteLength:a.byteLength+r.recordCount,ownsRowByteRangesBuffer:!0}}function da(e,t,n){let r=Math.max(0,n-t),i=new Uint32Array(Math.ceil(r/2));for(let n=0;n<r;n++){let r=fa(e,t+n);pa(i,n,r)}return i}function fa(e,t){let n=e[t>>1]??0;return t&1?n>>>16:n&65535}function pa(e,t,n){let r=t>>1,i=e[r]??0;e[r]=t&1?i|(n&65535)<<16:i|n&65535}function ma(e,t,n){let r=Math.max(0,n-t),i=new Uint32Array(Math.ceil(r/Uint32Array.BYTES_PER_ELEMENT)),a=new Uint8Array(e.buffer,e.byteOffset,e.byteLength);return new Uint8Array(i.buffer).set(a.subarray(t,n)),i}function ha(e,t,n){return new De(e,new Pe(n,new De(`value`,t,!1)),!1)}function ga(e){return C(e)||j.isFixedSizeList(e)&&C(e.children[0].type)}function _a(e){return!!e&&j.isFixedSizeList(e)&&e.listSize===4&&e.children[0]?.type instanceof k}function va(e){return!!e&&j.isList(e)&&_a(e.children[0]?.type)}function ya(e){return _a(e)||va(e)}function ba(e,t,n){let r=t[t.length-1]??0,i=new Uint8Array(r*4),a=0;for(let r of e.data){let e=r.valueOffsets,o=r.children[0],s=o?.children[0],c=s?.values;if(!e||!o||!s||!c)throw Error(`ArrowTextModel character colors require Arrow list offsets and values`);if(n&&((o.nullCount??0)>0||(s.nullCount??0)>0))throw Error(`ArrowTextModel character colors do not support nullable nested color values`);let l=e[0]??0,u=s.offset??0;for(let o=0;o<r.length;o++){let s=a+o,d=t[s]??0,f=t[s+1]??d,p=f-d;if(n&&!Sa(r,o)){for(let e=d;e<f;e++)i.set(n,e*4);continue}let m=(e[o]??l)-l,h=(e[o+1]??m)-l;if(h-m!==p)throw Error(`ArrowTextModel character colors must provide one color per UTF-8 code point`);i.set(c.subarray(u+m*4,u+h*4),d*4)}a+=r.length}return D(new k,4,i)}function xa(e,t){switch(e){case`colors`:return t.color;case`angles`:return t.angle;case`sizes`:return t.size;default:return}}function Sa(e,t){if(e.nullCount===0||!e.nullBitmap)return!0;let n=(e.offset??0)+t;return!!((e.nullBitmap[n>>3]??0)&1<<(n&7))}function q(e,t){return Ee(Ae({type:e,length:t.length,data:t}))}function Ca(e,t=0){let n=e[e.length-1]??0,r=new Uint32Array(n);for(let n=0;n<e.length-1;n++)r.fill(t+n,e[n],e[n+1]);return r}function wa(e){let t=0;for(let n of Object.values(e))ga(n.type)&&(t+=x(n).byteLength);return t}var Ta={positions:`positions`,text:`texts`,clipRects:`clipRects`,colors:`colors`,angles:`angles`,sizes:`sizes`,pixelOffsets:`pixelOffsets`,textAnchors:`textAnchors`,alignmentBaselines:`alignmentBaselines`};function Ea(e,t){let n={...Ta,...t.columns},{sourceVectors:r}=t,i=w(e,r.positions,{name:n.positions,preserveDataChunks:!0}),a=w(e,r.texts,{name:n.text}),o=r.clipRects?w(e,r.clipRects,{name:n.clipRects,preserveDataChunks:!0}):void 0,s=r.colors?w(e,r.colors,{name:n.colors,format:j.isList(r.colors.type)?`vertex-list<unorm8x4>`:`unorm8x4`,preserveDataChunks:!0}):void 0,c=r.angles?w(e,r.angles,{name:n.angles,preserveDataChunks:!0}):void 0,l=r.sizes?w(e,r.sizes,{name:n.sizes,preserveDataChunks:!0}):void 0,u=r.pixelOffsets?w(e,r.pixelOffsets,{name:n.pixelOffsets,preserveDataChunks:!0}):void 0,d=r.textAnchors?w(e,r.textAnchors,{name:n.textAnchors,preserveDataChunks:!0}):void 0,f=r.alignmentBaselines?w(e,r.alignmentBaselines,{name:n.alignmentBaselines,preserveDataChunks:!0}):void 0,p=!1;return{positions:i,texts:a,...o?{clipRects:o}:{},...s?{colors:s}:{},...c?{angles:c}:{},...l?{sizes:l}:{},...u?{pixelOffsets:u}:{},...d?{textAnchors:d}:{},...f?{alignmentBaselines:f}:{},sourceVectors:r,destroy:()=>{p||(p=!0,i.destroy(),a.destroy(),o?.destroy(),s?.destroy(),c?.destroy(),l?.destroy(),u?.destroy(),d?.destroy(),f?.destroy())}}}function Da(e,t){return Pi(e,t)}function Oa(e,t){return{attributeState:Da(e,t)}}function ka(e,t){if(t.sourceVectors.colors&&j.isList(t.sourceVectors.colors.type))throw Error(`convertArrowTextToStorage requires row colors, not per-character colors`);return Ea(e,t)}function Aa(e,t){if(Ma(e,t))try{return Bi(e,t)}catch(e){if(!Na(e))throw e}return zi(e,t)}function ja(e,t){let n=Aa(e,t),{sourceVectors:r,rowIndexColumn:i,...a}=t;return{...a,storageState:n}}function Ma(e,t){return e.type===`webgpu`&&Rt(e)&&t.rowIndexColumn!==!0&&t.texts.format===`value-list<uint8>`}function Na(e){return e instanceof Error&&/row offset metadata|zero-offset byte buffers|textBatches|clipRects batches/.test(e.message)}function Pa(e,t){if(!j.isDictionary(t.sourceVectors.texts.type))throw Error(`convertArrowTextToDictionary requires Dictionary<Utf8> text`);return ka(e,t)}function Fa(e,t){return Vi(e,t)}function Ia(e,t){let n=Fa(e,t),{sourceVectors:r,rowIndexColumn:i,...a}=t;return{...a,storageState:n}}var La={renderMode:{expression:`textViewport.textFontRenderMode`,kind:`float`},sdfThreshold:`textViewport.textSdfThreshold`,sdfSmoothing:`textViewport.textSdfSmoothing`,msdfDistanceRange:`textViewport.textMsdfDistanceRange`},Ra={renderMode:{expression:`textStorageStyleConfig.fontRenderMode`,kind:`uint`},sdfThreshold:`textStorageStyleConfig.sdfThreshold`,sdfSmoothing:`textStorageStyleConfig.sdfSmoothing`,msdfDistanceRange:`textStorageStyleConfig.msdfDistanceRange`},za=new WeakMap;function Ba(e,t){let n=za.get(e);return n||(n=new Set,za.set(e,n)),n.has(t)||(e.addShaderInjectionTarget({name:`TEXT_ATTRIBUTE_VERTEX_TRANSFORM`,stage:`vertex`,glsl:{parameters:`inout vec4 position, inout vec2 textureCoordinate, inout vec4 textColor, vec2 worldPosition, vec4 glyphFrame, vec2 corner, vec2 glyphSize, vec2 atlasSize`},wgsl:{parameters:`outputs: ptr<function, FragmentInputs>, worldPosition: vec2<f32>, glyphFrame: vec4<f32>, corner: vec2<f32>, glyphSize: vec2<f32>, atlasSize: vec2<f32>`}}),n.add(t)),e}var Va={attributes:[{name:`positions`,location:0,type:`vec2<f32>`,stepMode:`instance`},{name:`clipRects`,location:1,type:`vec4<f32>`,stepMode:`instance`},{name:`colors`,location:2,type:`vec4<f32>`,stepMode:`instance`},{name:`angles`,location:3,type:`f32`,stepMode:`instance`},{name:`sizes`,location:4,type:`f32`,stepMode:`instance`},{name:`pixelOffsets`,location:5,type:`vec2<f32>`,stepMode:`instance`}],bindings:[{name:`texts`,type:`read-only-storage`,group:0,location:0},{name:`textAnchors`,type:`read-only-storage`,group:0,location:1},{name:`alignmentBaselines`,type:`read-only-storage`,group:0,location:2}]},Ha={attributes:[{name:`positions`,location:0,type:`vec2<f32>`,stepMode:`instance`},{name:`glyphOffsets`,location:1,type:`vec2<i32>`,stepMode:`instance`},{name:`glyphFrames`,location:2,type:`vec4<u32>`,stepMode:`instance`},{name:`glyphPages`,location:3,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:4,type:`u32`,stepMode:`instance`},{name:`glyphClipRects`,location:5,type:`vec4<f32>`,stepMode:`instance`},{name:`colors`,location:6,type:`vec4<f32>`,stepMode:`instance`}],bindings:[]},Ua={attributes:[{name:`glyphOffsets`,location:0,type:`vec2<i32>`,stepMode:`instance`},{name:`glyphIndices`,location:1,type:`vec2<u32>`,stepMode:`instance`}],bindings:[]},Wa={attributes:[...Ua.attributes,{name:`glyphRowIndices`,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},Ga={attributes:[],bindings:[]},Ka=`\
struct TextViewportUniforms {
  cameraOffset : vec2<f32>,
  viewportScale : vec2<f32>,
  glyphWorldScale : f32,
  time : f32,
  clippingEnabled : f32,
  colorsEnabled : f32,
  textFontRenderMode : f32,
  textSdfThreshold : f32,
  textSdfSmoothing : f32,
  textMsdfDistanceRange : f32,
};

@group(0) @binding(auto) var<uniform> textViewport : TextViewportUniforms;
@group(0) @binding(auto) var fontAtlasTexture : texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler : sampler;
struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @location(0) positions : vec2<f32>,
  @location(1) glyphOffsets : vec2<i32>,
  @location(2) glyphFrames : vec4<u32>,
  @location(3) glyphPages : u32,
  @location(4) rowIndices : u32,
  @location(5) glyphClipRects : vec4<f32>,
  @location(6) colors : vec4<f32>,
};

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) textureCoordinate : vec2<f32>,
  @location(1) textColor : vec4<f32>,
  @interpolate(flat, either)
  @location(2) objectIndex : i32,
  @interpolate(flat)
  @location(3) atlasPage : u32,
};

struct PickingFragmentOutputs {
  @location(0) fragColor : vec4<f32>,
  @location(1) pickingColor : vec2<i32>,
};

fn getCorner(vertexIndex : u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, 0.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

fn isGlyphVertexClipped(glyphVertexOffset : vec2<f32>, clipRect : vec4<f32>) -> bool {
  if (clipRect.z >= 0) {
    let clipMinX = clipRect.x;
    let clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    let clipMinY = clipRect.y;
    let clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

${Re({functionName:`getGlyphAlpha`,textureCoordinate:`inputs.textureCoordinate`,atlasPage:`inputs.atlasPage`,settings:La})}

@vertex
fn vertexMain(inputs : VertexInputs) -> FragmentInputs {
  var outputs : FragmentInputs;
  let corner = getCorner(inputs.vertexIndex % 6u);
  let glyphFrame = vec4<f32>(inputs.glyphFrames);
  let glyphOffset = vec2<f32>(inputs.glyphOffsets);
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let glyphWorldOffset = glyphVertexOffset * textViewport.glyphWorldScale;
  let worldPosition = inputs.positions + glyphWorldOffset;
  let clipPosition = (worldPosition - textViewport.cameraOffset) * textViewport.viewportScale;
  let atlasSize = vec2<f32>(textureDimensions(fontAtlasTexture));
  let atlasCorner = vec2<f32>(corner.x, 1.0 - corner.y);
  let atlasPixel = glyphFrame.xy + atlasCorner * glyphSize;

  outputs.Position = select(
    vec4<f32>(clipPosition, 0.0, 1.0),
    vec4<f32>(0.0),
    textViewport.clippingEnabled > 0.5 &&
    isGlyphVertexClipped(glyphVertexOffset, inputs.glyphClipRects)
  );
  outputs.textureCoordinate = atlasPixel / atlasSize;
  outputs.atlasPage = inputs.glyphPages;
  let neutralTextColor = vec4<f32>(0.78, 0.86, 0.96, 1.0);
  outputs.textColor = mix(neutralTextColor, inputs.colors, textViewport.colorsEnabled);
  outputs.objectIndex = i32(inputs.rowIndices);
  TEXT_ATTRIBUTE_VERTEX_TRANSFORM(
    &outputs,
    worldPosition,
    glyphFrame,
    corner,
    glyphSize,
    atlasSize
  );
  return outputs;
}

@fragment
fn fragmentMain(inputs : FragmentInputs) -> @location(0) vec4<f32> {
  let glyphAlpha = getGlyphAlpha(inputs);
  let fragColor = vec4<f32>(inputs.textColor.rgb, inputs.textColor.a * glyphAlpha);
  return picking_filterHighlightColor(fragColor, inputs.objectIndex);
}

@fragment
fn fragmentPicking(inputs : FragmentInputs) -> PickingFragmentOutputs {
  if (getGlyphAlpha(inputs) <= 0.0) {
    discard;
  }
  var outputs : PickingFragmentOutputs;
  outputs.fragColor = vec4<f32>(0.0, 0.0, 0.0, 0.0);
  outputs.pickingColor = picking_getPickingColor(inputs.objectIndex);
  return outputs;
}
`,qa=`\
struct TextViewportUniforms {
  cameraOffset : vec2<f32>,
  viewportScale : vec2<f32>,
  glyphWorldScale : f32,
  time : f32,
  clippingEnabled : f32,
  colorsEnabled : f32,
};

@group(0) @binding(auto) var<uniform> textViewport : TextViewportUniforms;
@group(0) @binding(auto) var fontAtlasTexture : texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler : sampler;
@group(0) @binding(auto) var<storage, read> textRowPositions : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowColors : array<u32>;
@group(0) @binding(auto) var<storage, read> textRowAngles : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowSizes : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowPixelOffsets : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowClipRects : array<vec4<f32>>;
@group(0) @binding(auto) var<storage, read> textRowGlyphStarts : array<u32>;
@group(0) @binding(auto) var<storage, read> textGlyphFrames : array<vec4<f32>>;

struct TextStorageStyleConfig {
  constantColor : vec4<f32>,
  constantAngleDegrees : f32,
  constantSize : f32,
  constantPixelOffset : vec2<f32>,
  useRowColors : u32,
  useRowAngles : u32,
  useRowSizes : u32,
  useRowPixelOffsets : u32,
  hasClipRects : u32,
  batchRowIndexBase : u32,
  rowStorageIndexBase : u32,
  _padding : u32,
  sdfThreshold : f32,
  sdfSmoothing : f32,
  fontRenderMode : u32,
  msdfDistanceRange : f32,
};

@group(0) @binding(auto) var<uniform> textStorageStyleConfig : TextStorageStyleConfig;

struct TextStorageRenderConfig {
  glyphIndexBase : u32,
  rowStart : u32,
  rowEnd : u32,
  _padding : u32,
};

@group(0) @binding(auto) var<uniform> textStorageRenderConfig : TextStorageRenderConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @builtin(instance_index) instanceIndex : u32,
  @location(0) glyphOffsets : vec2<i32>,
  @location(1) glyphIndices : vec2<u32>,
};

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) textureCoordinate : vec2<f32>,
  @location(1) textColor : vec4<f32>,
  @interpolate(flat, either)
  @location(2) objectIndex : i32,
  @interpolate(flat)
  @location(3) atlasPage : u32,
};

struct PickingFragmentOutputs {
  @location(0) fragColor : vec4<f32>,
  @location(1) pickingColor : vec2<i32>,
};

fn getCorner(vertexIndex : u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, 0.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

fn unpackLowInt16(word : u32) -> i32 {
  return i32(word << 16u) >> 16;
}

fn unpackHighInt16(word : u32) -> i32 {
  return i32(word) >> 16;
}

fn unpackClipRect(words : vec4<f32>) -> vec4<f32> {
  return words;
}

fn isGlyphVertexClipped(glyphVertexOffset : vec2<f32>, clipRect : vec4<f32>) -> bool {
  if (clipRect.z >= 0) {
    let clipMinX = clipRect.x;
    let clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    let clipMinY = clipRect.y;
    let clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

fn unpackTextColor(colorWord : u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn rotateTextOffset(offset : vec2<f32>, angleDegrees : f32) -> vec2<f32> {
  if (angleDegrees == 0.0) {
    return offset;
  }
  let angleRadians = angleDegrees * 0.017453292519943295;
  let rotation = mat2x2<f32>(
    cos(angleRadians),
    sin(angleRadians),
    -sin(angleRadians),
    cos(angleRadians)
  );
  return rotation * offset;
}

fn findRowIndex(glyphIndex : u32) -> u32 {
  var low = textStorageRenderConfig.rowStart;
  var high = textStorageRenderConfig.rowEnd;
  loop {
    if (low >= high) {
      break;
    }
    let middle = (low + high) / 2u;
    let nextRowGlyphStart = textRowGlyphStarts[middle + 1u];
    if (nextRowGlyphStart <= glyphIndex) {
      low = middle + 1u;
    } else {
      high = middle;
    }
  }
  return low;
}

@vertex
fn vertexMain(inputs : VertexInputs) -> FragmentInputs {
  var outputs : FragmentInputs;
  let corner = getCorner(inputs.vertexIndex % 6u);
  let glyphFrame = textGlyphFrames[inputs.glyphIndices.x];
  let glyphOffset = vec2<f32>(inputs.glyphOffsets);
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let glyphIndex = textStorageRenderConfig.glyphIndexBase + inputs.instanceIndex;
  let rowIndex = findRowIndex(glyphIndex);
  let rowStorageIndex = rowIndex + textStorageStyleConfig.rowStorageIndexBase;
  var angleDegrees = textStorageStyleConfig.constantAngleDegrees;
  if (textStorageStyleConfig.useRowAngles != 0u) {
    angleDegrees = textRowAngles[rowStorageIndex];
  }
  var textSize = textStorageStyleConfig.constantSize;
  if (textStorageStyleConfig.useRowSizes != 0u) {
    textSize = textRowSizes[rowStorageIndex];
  }
  let styledGlyphVertexOffset = rotateTextOffset(
    glyphVertexOffset * (textSize / 32.0),
    angleDegrees
  );
  var pixelOffset = textStorageStyleConfig.constantPixelOffset;
  if (textStorageStyleConfig.useRowPixelOffsets != 0u) {
    pixelOffset = textRowPixelOffsets[rowStorageIndex];
  }
  let glyphWorldOffset =
    (styledGlyphVertexOffset + pixelOffset) * textViewport.glyphWorldScale;
  let labelPosition = textRowPositions[rowStorageIndex];
  let worldPosition = labelPosition + glyphWorldOffset;
  let clipPosition = (worldPosition - textViewport.cameraOffset) * textViewport.viewportScale;
  let atlasSize = vec2<f32>(textureDimensions(fontAtlasTexture));
  let atlasCorner = vec2<f32>(corner.x, 1.0 - corner.y);
  let atlasPixel = glyphFrame.xy + atlasCorner * glyphSize;
  var isClipped = false;
  if (textViewport.clippingEnabled > 0.5 && textStorageStyleConfig.hasClipRects != 0u) {
    let clipRect = unpackClipRect(textRowClipRects[rowIndex]);
    isClipped = isGlyphVertexClipped(glyphVertexOffset, clipRect);
  }

  outputs.Position = select(
    vec4<f32>(clipPosition, 0.0, 1.0),
    vec4<f32>(0.0),
    isClipped
  );
  outputs.textureCoordinate = atlasPixel / atlasSize;
  outputs.atlasPage = inputs.glyphIndices.y;
  outputs.textColor = textStorageStyleConfig.constantColor;
  if (textStorageStyleConfig.useRowColors != 0u) {
    outputs.textColor = unpackTextColor(textRowColors[rowStorageIndex]);
  }
  outputs.objectIndex = i32(textStorageStyleConfig.batchRowIndexBase + rowIndex);
  return outputs;
}

${Re({functionName:`getStorageGlyphAlpha`,textureCoordinate:`inputs.textureCoordinate`,atlasPage:`inputs.atlasPage`,settings:Ra})}

@fragment
fn fragmentMain(inputs : FragmentInputs) -> @location(0) vec4<f32> {
  let glyphAlpha = getStorageGlyphAlpha(inputs);
  let fragColor = vec4<f32>(inputs.textColor.rgb, inputs.textColor.a * glyphAlpha);
  return picking_filterHighlightColor(fragColor, inputs.objectIndex);
}

@fragment
fn fragmentPicking(inputs : FragmentInputs) -> PickingFragmentOutputs {
  if (getStorageGlyphAlpha(inputs) <= 0.0) {
    discard;
  }
  var outputs : PickingFragmentOutputs;
  outputs.fragColor = vec4<f32>(0.0, 0.0, 0.0, 0.0);
  outputs.pickingColor = picking_getPickingColor(inputs.objectIndex);
  return outputs;
}
`,Ja=qa.replace(`@location(1) glyphIndices : vec2<u32>,`,`@location(1) glyphIndices : vec2<u32>,
  @location(2) glyphRowIndices : u32,`).replace(`let rowIndex = findRowIndex(glyphIndex);`,`let rowIndex = inputs.glyphRowIndices;`),Ya=`\
struct TextViewportUniforms {
  cameraOffset : vec2<f32>,
  viewportScale : vec2<f32>,
  glyphWorldScale : f32,
  time : f32,
  clippingEnabled : f32,
  colorsEnabled : f32,
};

@group(0) @binding(auto) var<uniform> textViewport : TextViewportUniforms;
@group(0) @binding(auto) var fontAtlasTexture : texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler : sampler;
@group(0) @binding(auto) var<storage, read> textRowPositions : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowColors : array<u32>;
@group(0) @binding(auto) var<storage, read> textRowAngles : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowSizes : array<f32>;
@group(0) @binding(auto) var<storage, read> textRowPixelOffsets : array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowClipRects : array<vec4<f32>>;
// Dictionary model memory: row buffers hold styling and row starts, dictionary
// buffers hold shared glyph runs, and visible glyph occurrences are implicit
// draw instances. There is no per-visible-glyph occurrence/vertex buffer.
@group(0) @binding(auto) var<storage, read> textRowDictionaryRecords : array<vec2<u32>>;
// textDictionaryGlyphRanges maps one dictionary value to a shared glyph range.
@group(0) @binding(auto) var<storage, read> textDictionaryGlyphRanges : array<vec2<u32>>;
// textDictionaryGlyphRecords stores packed layout offset + glyph id once per
// unique dictionary glyph, then repeated rows reuse those records.
@group(0) @binding(auto) var<storage, read> textDictionaryGlyphRecords : array<vec2<u32>>;
@group(0) @binding(auto) var<storage, read> textGlyphFrames : array<vec4<f32>>;

struct TextStorageStyleConfig {
  constantColor : vec4<f32>,
  constantAngleDegrees : f32,
  constantSize : f32,
  constantPixelOffset : vec2<f32>,
  useRowColors : u32,
  useRowAngles : u32,
  useRowSizes : u32,
  useRowPixelOffsets : u32,
  hasClipRects : u32,
  batchRowIndexBase : u32,
  rowStorageIndexBase : u32,
  _padding : u32,
  sdfThreshold : f32,
  sdfSmoothing : f32,
  fontRenderMode : u32,
  msdfDistanceRange : f32,
};

@group(0) @binding(auto) var<uniform> textStorageStyleConfig : TextStorageStyleConfig;

struct TextDictionaryRenderConfig {
  glyphIndexBase : u32,
  rowStart : u32,
  rowEnd : u32,
  _padding : u32,
};

@group(0) @binding(auto) var<uniform> textDictionaryRenderConfig : TextDictionaryRenderConfig;

struct VertexInputs {
  @builtin(vertex_index) vertexIndex : u32,
  @builtin(instance_index) instanceIndex : u32,
};

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) textureCoordinate : vec2<f32>,
  @location(1) textColor : vec4<f32>,
  @interpolate(flat, either)
  @location(2) objectIndex : i32,
  @interpolate(flat)
  @location(3) atlasPage : u32,
};

struct PickingFragmentOutputs {
  @location(0) fragColor : vec4<f32>,
  @location(1) pickingColor : vec2<i32>,
};

fn getCorner(vertexIndex : u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, 0.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

fn unpackLowInt16(word : u32) -> i32 {
  return i32(word << 16u) >> 16;
}

fn unpackHighInt16(word : u32) -> i32 {
  return i32(word) >> 16;
}

fn unpackClipRect(words : vec4<f32>) -> vec4<f32> {
  return words;
}

fn isGlyphVertexClipped(glyphVertexOffset : vec2<f32>, clipRect : vec4<f32>) -> bool {
  if (clipRect.z >= 0) {
    let clipMinX = clipRect.x;
    let clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    let clipMinY = clipRect.y;
    let clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

fn unpackTextColor(colorWord : u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 0xffu),
    f32((colorWord >> 8u) & 0xffu),
    f32((colorWord >> 16u) & 0xffu),
    f32((colorWord >> 24u) & 0xffu)
  ) / 255.0;
}

fn rotateTextOffset(offset : vec2<f32>, angleDegrees : f32) -> vec2<f32> {
  if (angleDegrees == 0.0) {
    return offset;
  }
  let angleRadians = angleDegrees * 0.017453292519943295;
  let rotation = mat2x2<f32>(
    cos(angleRadians),
    sin(angleRadians),
    -sin(angleRadians),
    cos(angleRadians)
  );
  return rotation * offset;
}

fn emptyFragmentInputs() -> FragmentInputs {
  var outputs : FragmentInputs;
  outputs.Position = vec4<f32>(0.0);
  outputs.textureCoordinate = vec2<f32>(0.0);
  outputs.textColor = vec4<f32>(0.0);
  outputs.objectIndex = -1;
  outputs.atlasPage = 0u;
  return outputs;
}

fn findRowIndex(glyphIndex : u32) -> u32 {
  // Binary-search row glyph starts to recover the row for this instance.
  // This avoids storing a row id for every visible glyph occurrence.
  var low = textDictionaryRenderConfig.rowStart;
  var high = textDictionaryRenderConfig.rowEnd;
  loop {
    if (low >= high) {
      break;
    }
    let middle = (low + high) / 2u;
    let nextRowGlyphStart = textRowDictionaryRecords[middle + 1u].y;
    if (nextRowGlyphStart <= glyphIndex) {
      low = middle + 1u;
    } else {
      high = middle;
    }
  }
  return low;
}

@vertex
fn vertexMain(inputs : VertexInputs) -> FragmentInputs {
  // instanceIndex is the visible glyph occurrence. The row record points to a
  // dictionary value, and the dictionary range points to shared glyph layout.
  let glyphIndex = textDictionaryRenderConfig.glyphIndexBase + inputs.instanceIndex;
  let rowIndex = findRowIndex(glyphIndex);
  if (rowIndex >= textDictionaryRenderConfig.rowEnd) {
    return emptyFragmentInputs();
  }
  let rowDictionaryRecord = textRowDictionaryRecords[rowIndex];
  let rowGlyphStart = rowDictionaryRecord.y;
  let rowGlyphEnd = textRowDictionaryRecords[rowIndex + 1u].y;
  if (glyphIndex < rowGlyphStart || glyphIndex >= rowGlyphEnd) {
    return emptyFragmentInputs();
  }
  let dictionaryGlyphOffset = glyphIndex - rowGlyphStart;
  let dictionaryIndex = rowDictionaryRecord.x;
  if (dictionaryIndex == 4294967295u) {
    return emptyFragmentInputs();
  }
  let dictionaryGlyphRange = textDictionaryGlyphRanges[dictionaryIndex];
  let dictionaryGlyphIndex = dictionaryGlyphRange.x + dictionaryGlyphOffset;
  if (dictionaryGlyphIndex >= dictionaryGlyphRange.y) {
    return emptyFragmentInputs();
  }

  var outputs : FragmentInputs;
  let corner = getCorner(inputs.vertexIndex % 6u);
  let glyphRecord = textDictionaryGlyphRecords[dictionaryGlyphIndex];
  let glyphId = glyphRecord.y & 0xffffu;
  let glyphPage = glyphRecord.y >> 16u;
  let glyphFrame = textGlyphFrames[glyphId];
  let glyphOffset = vec2<f32>(
    f32(unpackLowInt16(glyphRecord.x)),
    f32(unpackHighInt16(glyphRecord.x))
  );
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let rowStorageIndex = rowIndex + textStorageStyleConfig.rowStorageIndexBase;
  var angleDegrees = textStorageStyleConfig.constantAngleDegrees;
  if (textStorageStyleConfig.useRowAngles != 0u) {
    angleDegrees = textRowAngles[rowStorageIndex];
  }
  var textSize = textStorageStyleConfig.constantSize;
  if (textStorageStyleConfig.useRowSizes != 0u) {
    textSize = textRowSizes[rowStorageIndex];
  }
  let styledGlyphVertexOffset = rotateTextOffset(
    glyphVertexOffset * (textSize / 32.0),
    angleDegrees
  );
  var pixelOffset = textStorageStyleConfig.constantPixelOffset;
  if (textStorageStyleConfig.useRowPixelOffsets != 0u) {
    pixelOffset = textRowPixelOffsets[rowStorageIndex];
  }
  let glyphWorldOffset =
    (styledGlyphVertexOffset + pixelOffset) * textViewport.glyphWorldScale;
  let labelPosition = textRowPositions[rowStorageIndex];
  let worldPosition = labelPosition + glyphWorldOffset;
  let clipPosition = (worldPosition - textViewport.cameraOffset) * textViewport.viewportScale;
  let atlasSize = vec2<f32>(textureDimensions(fontAtlasTexture));
  let atlasCorner = vec2<f32>(corner.x, 1.0 - corner.y);
  let atlasPixel = glyphFrame.xy + atlasCorner * glyphSize;
  var isClipped = false;
  if (textViewport.clippingEnabled > 0.5 && textStorageStyleConfig.hasClipRects != 0u) {
    let clipRect = unpackClipRect(textRowClipRects[rowIndex]);
    isClipped = isGlyphVertexClipped(glyphVertexOffset, clipRect);
  }

  outputs.Position = select(
    vec4<f32>(clipPosition, 0.0, 1.0),
    vec4<f32>(0.0),
    isClipped
  );
  outputs.textureCoordinate = atlasPixel / atlasSize;
  outputs.atlasPage = glyphPage;
  outputs.textColor = textStorageStyleConfig.constantColor;
  if (textStorageStyleConfig.useRowColors != 0u) {
    outputs.textColor = unpackTextColor(textRowColors[rowStorageIndex]);
  }
  outputs.objectIndex = i32(textStorageStyleConfig.batchRowIndexBase + rowIndex);
  return outputs;
}

${Re({functionName:`getStorageGlyphAlpha`,textureCoordinate:`inputs.textureCoordinate`,atlasPage:`inputs.atlasPage`,settings:Ra})}

@fragment
fn fragmentMain(inputs : FragmentInputs) -> @location(0) vec4<f32> {
  let glyphAlpha = getStorageGlyphAlpha(inputs);
  let fragColor = vec4<f32>(inputs.textColor.rgb, inputs.textColor.a * glyphAlpha);
  return picking_filterHighlightColor(fragColor, inputs.objectIndex);
}

@fragment
fn fragmentPicking(inputs : FragmentInputs) -> PickingFragmentOutputs {
  if (getStorageGlyphAlpha(inputs) <= 0.0) {
    discard;
  }
  var outputs : PickingFragmentOutputs;
  outputs.fragColor = vec4<f32>(0.0, 0.0, 0.0, 0.0);
  outputs.pickingColor = picking_getPickingColor(inputs.objectIndex);
  return outputs;
}
`,Xa=`\
#version 300 es
precision highp float;

layout(std140) uniform textViewportUniforms {
  vec2 cameraOffset;
  vec2 viewportScale;
  float glyphWorldScale;
  float time;
  float clippingEnabled;
  float colorsEnabled;
  float textFontRenderMode;
  float textSdfThreshold;
  float textSdfSmoothing;
  float textMsdfDistanceRange;
} textViewport;

uniform highp sampler2DArray fontAtlasTexture;

in vec2 vTextureCoordinate;
in vec4 vTextColor;
flat in uint vAtlasPage;
out vec4 fragColor;

${Le({functionName:`getGlyphAlpha`,textureCoordinate:`vTextureCoordinate`,atlasPage:`vAtlasPage`,settings:La})}

void main() {
  float glyphAlpha = getGlyphAlpha();
  fragColor = vec4(vTextColor.rgb, vTextColor.a * glyphAlpha);
  fragColor = picking_filterColor(fragColor);
}
`;`${Le({functionName:`getGlyphAlpha`,textureCoordinate:`vTextureCoordinate`,atlasPage:`vAtlasPage`,settings:La})}`;var Za={name:`textViewport`,uniformTypes:{cameraOffset:`vec2<f32>`,viewportScale:`vec2<f32>`,glyphWorldScale:`f32`,time:`f32`,clippingEnabled:`f32`,colorsEnabled:`f32`,textFontRenderMode:`f32`,textSdfThreshold:`f32`,textSdfSmoothing:`f32`,textMsdfDistanceRange:`f32`,contentCutoffPixels:`vec2<f32>`,contentAlign:`vec2<f32>`},defaultUniforms:{cameraOffset:[0,0],viewportScale:[1,1],glyphWorldScale:1,time:0,clippingEnabled:0,colorsEnabled:0,textFontRenderMode:0,textSdfThreshold:.5,textSdfSmoothing:.1,textMsdfDistanceRange:0,contentCutoffPixels:[0,0],contentAlign:[0,0]}};function Qa(e=Se){return new a({textViewport:Za,picking:e})}function J(e={}){let t=e.selectors??{},n=$a(e.data),r=new Set(n?b(n):[]),i=eo(`positions`,t.positions,n,r),a=eo(`texts`,t.texts,n,r),o=Y(`clipRects`,t.clipRects,n,r),s=Y(`colors`,t.colors,n,r),c=Y(`angles`,t.angles,n,r),l=Y(`sizes`,t.sizes,n,r),u=Y(`pixelOffsets`,t.pixelOffsets,n,r),d=Y(`textAnchors`,t.textAnchors,n,r),f=Y(`alignmentBaselines`,t.alignmentBaselines,n,r);return{positions:i,texts:a,...o?{clipRects:o}:{},...s?{colors:s}:{},...c?{angles:c}:{},...l?{sizes:l}:{},...u?{pixelOffsets:u}:{},...d?{textAnchors:d}:{},...f?{alignmentBaselines:f}:{}}}function $a(e){if(e)return e instanceof O?e:new O([e])}function eo(e,t,n,r){let i=to(e,t,n,r);if(!i)throw Error(`ArrowTextRenderer source mapping requires ${e}`);return i}function Y(e,t,n,r){if(t!==null)return to(e,t,n,r)}function to(e,t,n,r){if(t instanceof A||e===`texts`&&Tr(t))return t;let i=t??e;if(!n){if(t===void 0&&e!==`positions`&&e!==`texts`)return;throw Error(`ArrowTextRenderer source selector "${e}" requires data to resolve column "${i}"`)}if(!r.has(i)){if(t===void 0&&e!==`positions`&&e!==`texts`)return;throw Error(`ArrowTextRenderer source column "${i}" for "${e}" is missing`)}return E(n,i)}var no={depthWriteEnabled:!1,blend:!0,blendColorOperation:`add`,blendAlphaOperation:`add`,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,blendAlphaSrcFactor:`one`,blendAlphaDstFactor:`one-minus-src-alpha`},X={positions:`positions`,texts:`texts`,clipRects:`clipRects`,colors:`colors`,angles:`angles`,sizes:`sizes`,pixelOffsets:`pixelOffsets`,textAnchors:`textAnchors`,alignmentBaselines:`alignmentBaselines`},ro=[128,128,128,255],io=0,ao=32,oo=8,so=10,co=class e extends Ie{device;shaderInputs;props;textInput;textData;textResources;textRenderer;resolvedModel;activeStreamingTextTable=null;dataLoadVersion=0;isDestroyed=!1;textDataOwner;get model(){return zn(this.textRenderer)}constructor(e,t,n){super(),this.device=e,this.props=t;let r=t.modelProps?.modules?.find(e=>e.name===`picking`);this.shaderInputs=t.modelProps?.shaderInputs??Qa(r),t.modelProps?.modules&&this.shaderInputs.addModules(t.modelProps.modules),this.textInput=n,this.textResources=new Wn(e,{id:t.id,fontAtlas:t.fontAtlas}),this.resolvedModel=this.resolveModel(this.props.model??`auto`,this.textInput);let i=this.createTextRenderer(this.resolvedModel,this.props,this.textInput);this.textData=i.textData,this.textRenderer=i.textRenderer}static async create(t,n){let r=n.data&&Symbol.asyncIterator in n.data?n.data:null;if(!r)return new e(t,n,await wo(t,n));let i=_(r),a=await i.next();if(a.done)throw Error(`ArrowTextRenderer data requires at least one Arrow record batch`);let o=a.value,s={...n,data:new O([o])},c=new e(t,s,await wo(t,s)),l=c.beginDataLoad();return c.loadDataBatches({...n,data:Co(o,i)},l,`streamed Arrow text batch`),c}static createFromPreparedInput(t,n,r){return new e(t,n,r)}transferTextDataOwnership(e){return this.textDataOwner=e,this.textData}static prepareData(e,t){let n=jo(ko(t)),r=Ho(n.colors?.type);return j.isDictionary(n.texts.type)&&!r?Pa(e,{sourceVectors:n}):r?Ea(e,{sourceVectors:n}):ka(e,{sourceVectors:n})}static prepareDataFromGPUTable(e){let t=J({data:new O(e.recordBatches),selectors:e.props}),n=jo(t);return{positions:i(e.gpuTable,`positions`,`ArrowTextRenderer data`),texts:i(e.gpuTable,`texts`,`ArrowTextRenderer data`),...t.clipRects?{clipRects:Z(e.gpuTable,`clipRects`)}:{},...t.colors?{colors:Z(e.gpuTable,`colors`)}:{},...t.angles?{angles:Z(e.gpuTable,`angles`)}:{},...t.sizes?{sizes:Z(e.gpuTable,`sizes`)}:{},...t.pixelOffsets?{pixelOffsets:Z(e.gpuTable,`pixelOffsets`)}:{},...t.textAnchors?{textAnchors:Z(e.gpuTable,`textAnchors`)}:{},...t.alignmentBaselines?{alignmentBaselines:Z(e.gpuTable,`alignmentBaselines`)}:{},sourceVectors:n,destroy:()=>{}}}async setProps(e,t=`ArrowTextRenderer props changed`,n={}){let r=this.props,i={...this.props,...e},a=Object.prototype.hasOwnProperty.call(e,`data`)&&e.data!==r.data,o=e.model!==void 0&&e.model!==r.model,s=Fo(e),c=po(e,r,`fontAtlas`);if(!n.preserveDataLoad&&Ro(i,a)){let e=this.beginDataLoad();return this.props=i,this.loadDataBatches(i,e,t),{modelChanged:!0}}let l=!n.preserveDataLoad&&(a||o||s||c),u=l?this.activeStreamingTextTable:null;l&&(this.dataLoadVersion++,this.activeStreamingTextTable=null);let d=s||o,f=s?await wo(this.device,i):o?So(this.device,this.textInput):this.textInput,p=this.resolveModel(i.model??this.props.model??`auto`,f),m=d||e.model!==void 0&&e.model!==r.model||c||zo(e,r)||p!==this.resolvedModel,h=m;if(!m)return this.props=i,h&&this.model.setNeedsRedraw(t),u?.destroy(),{modelChanged:m};let g=this.textRenderer,_=this.textData,v=this.textInput,y=this.textResources;c&&(this.textResources=new Wn(this.device,{id:i.id,fontAtlas:i.fontAtlas}));let b;try{b=this.createTextRenderer(p,i,f)}catch(e){throw this.textResources!==y&&(this.textResources.destroy(),this.textResources=y),e}return this.props=i,this.textInput=f,this.resolvedModel=p,this.textData=b.textData,this.textRenderer=b.textRenderer,g.destroy(),this.releaseReplacedTextData(b.textData,_),y!==this.textResources&&y.destroy(),v!==f&&v.destroy(),u?.destroy(),this.model.setNeedsRedraw(t),{modelChanged:m}}async loadDataBatches(e,t,n){if(!e.data)return;let r=_(e.data),i=[],a=null,o=!1,s=!1;if(this.isDataLoadActive(t))try{for(let c=await r.next();!c.done;c=await r.next()){if(!this.isDataLoadActive(t))return;let r=c.value,l=!s;if(i.push(r),l){let t=this.activeStreamingTextTable;o=Mo(i,e),o?this.activeStreamingTextTable=null:(a=mo(this.device,r,e),this.activeStreamingTextTable=a),s=!0;let c=o?await xo(this.device,i,e):_o(a,i,e),l=this.setPreparedTextInput(e,c,n,{preserveDataLoad:!0});t?.destroy(),e.onDataBatch?.({textInput:c,loadedBatchCount:o?i.length:a.batches.length,isFirstBatch:!0,setPropsResult:l});continue}o||go(this.device,a,r,e);let u=o?await xo(this.device,[r],e):vo(a,r,e),d=this.textInput,f=this.appendPreparedTextInput(e,u,d,n);o?yo(d,u):bo(d,u),e.onDataBatch?.({textInput:d,loadedBatchCount:o?i.length:a.batches.length,isFirstBatch:!1,setPropsResult:f})}}catch(n){this.isDataLoadActive(t)&&e.onDataError?.(n)}}appendPreparedTextInput(e,t,n,r){let i=this.resolveModel(e.model??this.props.model??`auto`,t);if(i!==this.resolvedModel)return this.setPreparedTextInput(e,n,r,{preserveDataLoad:!0});let a=this.textRenderer.stats,o=this.createGPUTextData(i,e,t,{sourceBatchIndex:this.textData.length,rowIndexBase:a.rowCount,glyphIndexBase:a.glyphCount});try{this.textRenderer.appendData(o)}catch(e){throw o.destroy(),e}return this.textData.push(o),this.props=e,this.textInput=n,this.textDataOwner?.({data:this.textData,added:[o],removed:[]}),this.model.setNeedsRedraw(r),{modelChanged:!1}}setPreparedTextInput(e,t,n,r={}){let i=this.props,a=!r.preserveDataLoad&&e.data!==void 0&&e.data!==i.data,o=a?this.activeStreamingTextTable:null;a&&(this.dataLoadVersion++,this.activeStreamingTextTable=null);let s=this.resolveModel(e.model??this.props.model??`auto`,t),c=t!==this.textInput||e.model!==i.model||s!==this.resolvedModel;if(!c)return this.props=e,o?.destroy(),{modelChanged:c};let l=this.textRenderer,u=this.textData,d=this.textInput,f=this.createTextRenderer(s,e,t);return this.props=e,this.textInput=t,this.resolvedModel=s,this.textData=f.textData,this.textRenderer=f.textRenderer,l.destroy(),this.releaseReplacedTextData(f.textData,u),d!==t&&d.destroy(),o?.destroy(),this.model.setNeedsRedraw(n),{modelChanged:c}}needsRedraw(){let e=super.needsRedraw(),t=this.model.needsRedraw();return e||t}setNeedsRedraw(e){super.setNeedsRedraw(e),this.model.setNeedsRedraw(e)}predraw(e){this.model.predraw(e)}draw(e){this.model.draw(e)}destroy(){this.isDestroyed=!0,this.dataLoadVersion++;let e=this.activeStreamingTextTable;if(this.activeStreamingTextTable=null,this.textRenderer.destroy(),!this.textDataOwner)for(let e of this.textData)e.destroy();this.textInput.destroy(),e?.destroy(),this.textResources.destroy()}releaseReplacedTextData(e,t){if(this.textDataOwner)this.textDataOwner({data:e,added:e,removed:t});else for(let e of t)e.destroy()}createTextRenderer(e,t,n){let r=[],i=0,a=0;try{for(let[o,s]of lo(n).entries()){let n=this.createGPUTextData(e,t,s,{sourceBatchIndex:o,rowIndexBase:i,glyphIndexBase:a});r.push(n),i+=n.rowCount,a+=n.glyphCount}}catch(e){for(let e of r)e.destroy();throw e}return{textData:r,textRenderer:new Rn(this.device,{data:r})}}createGPUTextData(e,t,n,r={}){let i=t.color??ro,a=t.angle??io,o=t.size??ao;fo(this.shaderInputs,t.fontAtlas);let s=t.modelProps?.shaderAssembler??(this.device.info.shadingLanguage===`wgsl`?new h:new g);(this.device.info.shadingLanguage===`wgsl`?t.modelProps?.source:t.modelProps?.vs||t.modelProps?.fs)||Ba(s,this.device.info.shadingLanguage);let c={id:t.id,fontAtlas:t.fontAtlas,resources:this.textResources,rowIndexBase:r.rowIndexBase,...t.modelProps,shaderAssembler:s,shaderInputs:this.shaderInputs,modules:Wo(Uo(this.device),t.modelProps?.modules??[]),parameters:no,color:i,angle:a,size:o,pixelOffset:t.pixelOffset,textAnchor:t.textAnchor,alignmentBaseline:t.alignmentBaseline};if(e===`dictionary`){let{storageState:e,...i}=Ia(this.device,{...this.getStorageInputProps(n),...c,source:t.modelProps?.source??Ya,shaderLayout:t.dictionaryStorageShaderLayout??Ga});return Pn({strategy:`dictionary`,modelProps:i,state:e},{resources:this.textResources,rowCount:n.positions.length,...r})}if(e===`storage`||e===`storage-row-indexed`){let{storageState:i,...a}=ja(this.device,{...this.getStorageInputProps(n),...c,rowIndexColumn:e===`storage-row-indexed`,source:t.modelProps?.source??(e===`storage-row-indexed`?Ja:qa),shaderLayout:t.storageShaderLayout??(e===`storage-row-indexed`?Wa:Ua)});return Pn({strategy:e,modelProps:a,state:i},{resources:this.textResources,rowCount:n.positions.length,...r})}let{attributeState:l,...u}=Oa(this.device,{...this.getInputProps(n),...c,source:t.modelProps?.source??Ka,vs:t.modelProps?.vs??`#version 300 es
precision highp float;
precision highp int;

in vec2 positions;
in ivec2 glyphOffsets;
in uvec4 glyphFrames;
in uint glyphPages;
in uint rowIndices;
in vec4 glyphClipRects;
in vec4 colors;

layout(std140) uniform textViewportUniforms {
  vec2 cameraOffset;
  vec2 viewportScale;
  float glyphWorldScale;
  float time;
  float clippingEnabled;
  float colorsEnabled;
  float textFontRenderMode;
  float textSdfThreshold;
  float textSdfSmoothing;
  float textMsdfDistanceRange;
} textViewport;

uniform highp sampler2DArray fontAtlasTexture;
out vec2 vTextureCoordinate;
out vec4 vTextColor;
flat out uint vAtlasPage;

vec2 getCorner(int vertexIndex) {
  if (vertexIndex == 0) return vec2(0.0, 0.0);
  if (vertexIndex == 1) return vec2(1.0, 0.0);
  if (vertexIndex == 2) return vec2(1.0, 1.0);
  if (vertexIndex == 3) return vec2(0.0, 0.0);
  if (vertexIndex == 4) return vec2(1.0, 1.0);
  return vec2(0.0, 1.0);
}

bool isGlyphVertexClipped(vec2 glyphVertexOffset, vec4 clipRect) {
  if (clipRect.z >= 0) {
    float clipMinX = clipRect.x;
    float clipMaxX = clipMinX + clipRect.z;
    if (glyphVertexOffset.x < clipMinX || glyphVertexOffset.x > clipMaxX) {
      return true;
    }
  }
  if (clipRect.w >= 0) {
    float clipMinY = clipRect.y;
    float clipMaxY = clipMinY + clipRect.w;
    if (glyphVertexOffset.y < clipMinY || glyphVertexOffset.y > clipMaxY) {
      return true;
    }
  }
  return false;
}

void main() {
  picking_setObjectIndex(int(rowIndices));
  vec2 corner = getCorner(gl_VertexID % 6);
  vec4 glyphFrame = vec4(glyphFrames);
  vec2 glyphOffset = vec2(glyphOffsets);
  vec2 glyphSize = glyphFrame.zw;
  vec2 glyphVertexOffset = glyphOffset + corner * glyphSize;
  vec2 glyphWorldOffset = glyphVertexOffset * textViewport.glyphWorldScale;
  vec2 worldPosition = positions + glyphWorldOffset;
  vec2 clipPosition = (worldPosition - textViewport.cameraOffset) * textViewport.viewportScale;
  vec2 atlasSize = vec2(textureSize(fontAtlasTexture, 0).xy);
  vec2 atlasCorner = vec2(corner.x, 1.0 - corner.y);
  vec2 atlasPixel = glyphFrame.xy + atlasCorner * glyphSize;

  gl_Position = textViewport.clippingEnabled > 0.5 &&
    isGlyphVertexClipped(glyphVertexOffset, glyphClipRects)
    ? vec4(0.0)
    : vec4(clipPosition, 0.0, 1.0);
  vTextureCoordinate = atlasPixel / atlasSize;
  vAtlasPage = glyphPages;
  vec4 neutralTextColor = vec4(0.78, 0.86, 0.96, 1.0);
  vTextColor = mix(neutralTextColor, colors, textViewport.colorsEnabled);
  TEXT_ATTRIBUTE_VERTEX_TRANSFORM(
    gl_Position,
    vTextureCoordinate,
    vTextColor,
    worldPosition,
    glyphFrame,
    corner,
    glyphSize,
    atlasSize
  );
}
`,fs:t.modelProps?.fs??Xa,shaderLayout:t.attributeShaderLayout??Ha});return Pn({strategy:`attribute`,modelProps:u,state:l},{resources:this.textResources,rowCount:n.positions.length,...r})}resolveModel(e,t){let n=Ho(t.sourceVectors.colors?.type),r=j.isDictionary(t.sourceVectors.texts.type),i=Number(!!t.sourceVectors.textAnchors)+Number(!!t.sourceVectors.alignmentBaselines),a=y(this.device,oo)&&Lt(this.device,i),o=y(this.device,so);return e===`auto`?o&&r&&!n?`dictionary`:a&&!n?`storage`:`attribute`:e!==`attribute`&&n||e===`dictionary`&&!o||(e===`storage`||e===`storage-row-indexed`)&&!a||e===`dictionary`&&!r?`attribute`:e}beginDataLoad(){return this.dataLoadVersion++,this.dataLoadVersion}isDataLoadActive(e){return!this.isDestroyed&&e===this.dataLoadVersion}getInputProps(e){return{positions:e.positions,texts:e.texts,sourceVectors:e.sourceVectors,...e.clipRects?{clipRects:e.clipRects}:{},...e.colors?{colors:e.colors}:{},...e.angles?{angles:e.angles}:{},...e.sizes?{sizes:e.sizes}:{},...e.pixelOffsets?{pixelOffsets:e.pixelOffsets}:{}}}getStorageInputProps(e){return{positions:e.positions,texts:e.texts,sourceVectors:{texts:e.sourceVectors.texts,...e.sourceVectors.clipRects?{clipRects:e.sourceVectors.clipRects}:{}},...e.clipRects?{clipRects:e.clipRects}:{},...e.colors?{colors:e.colors}:{},...e.angles?{angles:e.angles}:{},...e.sizes?{sizes:e.sizes}:{},...e.pixelOffsets?{pixelOffsets:e.pixelOffsets}:{},...e.textAnchors?{textAnchors:e.textAnchors}:{},...e.alignmentBaselines?{alignmentBaselines:e.alignmentBaselines}:{}}}};function lo(e){return e.positions.data.map((t,n)=>{let r={positions:uo(e.positions,n),texts:uo(e.texts,n),sourceVectors:Object.fromEntries(Object.entries(e.sourceVectors).map(([e,t])=>{let r=t.data[n];return[e,new A([r])]})),destroy:()=>{}},i=r,a=e;for(let e of[`clipRects`,`colors`,`angles`,`sizes`,`pixelOffsets`,`textAnchors`,`alignmentBaselines`]){let t=a[e];t&&(i[e]=uo(t,n))}return r})}function uo(e,t){let n=e.data[t];return new f({type:`data`,name:e.name,data:[n],format:e.format,stride:e.stride,valueLength:n.valueLength,byteStride:e.byteStride,rowByteLength:e.rowByteLength,bufferLayout:e.bufferLayout,ownsData:!1,dataType:e.dataType})}function fo(e,t){let n=on(t.renderSettings),r=new Set(e.getModules().map(e=>e.name));r.has(`textViewport`)&&e.setProps({textViewport:{textFontRenderMode:n.renderMode,textSdfThreshold:n.sdfThreshold,textSdfSmoothing:n.sdfSmoothing,textMsdfDistanceRange:n.msdfDistanceRange}}),r.has(`textFont`)&&e.setProps({textFont:n})}function po(e,t,n){return Object.prototype.hasOwnProperty.call(e,n)&&e[n]!==t[n]}function mo(e,t,n={}){let r=new O([t]),{arrowPaths:i,shaderLayout:a}=Eo(r,n);return xe(e,r,{arrowPaths:i,shaderLayout:a})}function ho(e,t,n={}){let{arrowPaths:r,shaderLayout:i}=Eo(t,n);return xe(e,t,{arrowPaths:r,shaderLayout:i})}function go(e,t,n,r={}){let{arrowPaths:i,shaderLayout:a}=Eo(new O([n]),r),o=t.batches.length,s=t.batches.reduce((e,t)=>e+(t.sourceInfo?.sourceRowCount??t.numRows),0);t.addBatch(be(e,n,{arrowPaths:i,shaderLayout:a,sourceInfo:Ce({sourceBatchIndex:o,sourceRowIndexOffset:s,sourceRowCount:n.numRows})}))}function _o(e,t,n={}){let{texts:r}=J({data:new O(t),selectors:n});return{...co.prepareDataFromGPUTable({gpuTable:e,recordBatches:t,props:n}),arrowVectorByteLength:ce(r)}}function vo(e,t,n){let r=e.batches[e.batches.length-1];return _o(new de({batches:[r]}),[t],n)}function yo(e,t){let n=[`positions`,`texts`,`clipRects`,`colors`,`angles`,`sizes`,`pixelOffsets`,`textAnchors`,`alignmentBaselines`],r=e,i=t;for(let e of n){let t=r[e],n=i[e];t&&n&&n.moveDataTo(t)}return bo(e,t),e}function bo(e,t){let n=e.sourceVectors,r=t.sourceVectors;for(let[e,t]of Object.entries(r)){let r=n[e];n[e]=r?new A([...r.data,...t.data]):t}e.arrowVectorByteLength+=t.arrowVectorByteLength,t.destroy()}async function xo(e,t,n){let r=await No(e,Ao(new O(t),n));return{...co.prepareData(e,r),arrowVectorByteLength:ce(r.texts)}}function So(e,t){return{...co.prepareData(e,t.sourceVectors),arrowVectorByteLength:t.arrowVectorByteLength}}async function*Co(e,t){yield e;for(let e=await t.next();!e.done;e=await t.next())yield e.value}async function wo(e,t){if(!t.data){let n=await No(e,ko(t));return{...co.prepareData(e,n),arrowVectorByteLength:ce(n.texts)}}let n=await Go(t.data);if(n.length===0)throw Error(`ArrowTextRenderer data requires at least one Arrow record batch`);if(Mo(n,t))return await xo(e,n,t);let r=ho(e,new O(n),t),i=_o(r,n,t),a=i.destroy,o=!1;return{...i,destroy:()=>{o||(o=!0,a(),r.destroy())}}}function Z(e,t){if(t!==null)return e.gpuVectors[t]??void 0}function To(e){return{positions:typeof e.positions==`string`?e.positions:X.positions,texts:typeof e.texts==`string`?e.texts:X.texts,clipRects:Q(e.clipRects,X.clipRects),colors:Q(e.colors,X.colors),angles:Q(e.angles,X.angles),sizes:Q(e.sizes,X.sizes),pixelOffsets:Q(e.pixelOffsets,X.pixelOffsets),textAnchors:Q(e.textAnchors,X.textAnchors),alignmentBaselines:Q(e.alignmentBaselines,X.alignmentBaselines)}}function Eo(e,t){Io(t);let n=J({data:e,selectors:t});return{arrowPaths:Do(To(t),n),shaderLayout:Oo(n)}}function Do(e,t){return Object.fromEntries([[`positions`,e.positions],[`texts`,e.texts],...t.clipRects?[[`clipRects`,e.clipRects]]:[],...t.colors?[[`colors`,e.colors]]:[],...t.angles?[[`angles`,e.angles]]:[],...t.sizes?[[`sizes`,e.sizes]]:[],...t.pixelOffsets?[[`pixelOffsets`,e.pixelOffsets]]:[],...t.textAnchors?[[`textAnchors`,e.textAnchors]]:[],...t.alignmentBaselines?[[`alignmentBaselines`,e.alignmentBaselines]]:[]].filter(([,e])=>e!==null))}function Oo(e){let t=new Set([`positions`,`texts`,...e.clipRects?[`clipRects`]:[],...e.colors?[`colors`]:[],...e.angles?[`angles`]:[],...e.sizes?[`sizes`]:[],...e.pixelOffsets?[`pixelOffsets`]:[],...e.textAnchors?[`textAnchors`]:[],...e.alignmentBaselines?[`alignmentBaselines`]:[]]);return{...Va,attributes:Va.attributes.filter(e=>t.has(e.name)),bindings:Va.bindings.filter(e=>t.has(e.name))}}function Q(e,t){return e===null?null:typeof e==`string`?e:t}function ko(e){return J({selectors:e})}function Ao(e,t){return J({data:e,selectors:t})}function jo(e){return{...e,texts:Er(e.texts)}}function Mo(e,t){if(Lo(t))return!0;let n=J({data:new O(e),selectors:t});return Ho(n.colors?.type)||Po(n.colors)||Sr(n.texts)||wr(n.texts)}async function No(e,t){if(!Po(t.colors))return t;let n=await v(e,t.colors,{name:`arrow-text-colors`,semantic:`color`,format:`unorm8x4`}),r;try{r=await ve(n.vector)}finally{n.destroy()}return{...t,colors:r}}function Po(e){return!(!e||!se(e)||j.isFixedSizeList(e.type)&&e.type.listSize===4&&e.type.children[0]?.type instanceof k)}function Fo(e){return e.data!==void 0||e.positions!==void 0||e.texts!==void 0||e.clipRects!==void 0||e.colors!==void 0||e.angles!==void 0||e.sizes!==void 0||e.pixelOffsets!==void 0||e.textAnchors!==void 0||e.alignmentBaselines!==void 0}function Io(e){if(Lo(e))throw Error(`Arrow text GPU table upload requires data-backed string column selectors`)}function Lo(e){return[e.positions,e.texts,e.clipRects,e.colors,e.angles,e.sizes,e.pixelOffsets,e.textAnchors,e.alignmentBaselines].some(e=>e instanceof A)}function Ro(e,t){return!!(e.data&&t)}function zo(e,t){return e.color!==void 0&&!Vo(e.color,t.color)||e.angle!==void 0&&e.angle!==t.angle||e.size!==void 0&&e.size!==t.size||e.pixelOffset!==void 0&&!Bo(e.pixelOffset,t.pixelOffset)||e.textAnchor!==void 0&&e.textAnchor!==t.textAnchor||e.alignmentBaseline!==void 0&&e.alignmentBaseline!==t.alignmentBaseline}function Bo(e,t){return e===t||!!(e&&t&&e[0]===t[0]&&e[1]===t[1])}function Vo(e,t){return e===t||e!==void 0&&t!==void 0&&e[0]===t[0]&&e[1]===t[1]&&e[2]===t[2]&&e[3]===t[3]}function Ho(e){return!!e&&j.isList(e)}function Uo(e){return we(e)}function Wo(e,t){let n=new Set(t.map(e=>e.name));return[...e.filter(e=>{let t=e.name;return!t||!n.has(t)}),...t]}async function Go(e){let t=[],n=_(e);for(let e=await n.next();!e.done;e=await n.next())t.push(e.value);return t}var Ko={attributes:[{name:`glyphOffsets`,location:0,type:`vec2<i32>`,stepMode:`instance`},{name:`glyphIndices`,location:1,type:`vec2<u32>`,stepMode:`instance`}],bindings:[]},qo={attributes:[...Ko.attributes,{name:`glyphRowIndices`,location:2,type:`u32`,stepMode:`instance`}],bindings:[]},Jo=`
${he}

@group(0) @binding(auto) var fontAtlasTexture: texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler: sampler;
@group(0) @binding(auto) var<storage, read> textRowPositions: array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowColors: array<u32>;
@group(0) @binding(auto) var<storage, read> textRowAngles: array<f32>;
@group(0) @binding(auto) var<storage, read> textRowSizes: array<f32>;
@group(0) @binding(auto) var<storage, read> textRowPixelOffsets: array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> textRowClipRects: array<vec4<f32>>;
@group(0) @binding(auto) var<storage, read> textRowGlyphStarts: array<u32>;
@group(0) @binding(auto) var<storage, read> textGlyphFrames: array<vec4<f32>>;

struct TextStorageStyleConfig {
  constantColor: vec4<f32>,
  constantAngleDegrees: f32,
  constantSize: f32,
  constantPixelOffset: vec2<f32>,
  useRowColors: u32,
  useRowAngles: u32,
  useRowSizes: u32,
  useRowPixelOffsets: u32,
  hasClipRects: u32,
  batchRowIndexBase: u32,
  rowStorageIndexBase: u32,
  _padding: u32,
};

@group(0) @binding(auto) var<uniform> textStorageStyleConfig: TextStorageStyleConfig;

struct TextStorageRenderConfig {
  glyphIndexBase: u32,
  rowStart: u32,
  rowEnd: u32,
  _padding: u32,
};

@group(0) @binding(auto) var<uniform> textStorageRenderConfig: TextStorageRenderConfig;

struct TextStorageVertexInputs {
  @location(0) glyphOffsets: vec2<i32>,
  @location(1) glyphIndices: vec2<u32>,
};

struct TextStorageVertexOutputs {
  @builtin(position) position: vec4<f32>,
  @location(0) textureCoordinate: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) @interpolate(flat) pickingColor: vec3<f32>,
  @location(3) @interpolate(flat) visible: f32,
  @location(4) @interpolate(flat) atlasPage: u32,
};

fn getStorageTextCorner(vertexIndex: u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, 0.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

fn unpackStorageTextColor(colorWord: u32) -> vec4<f32> {
  return vec4<f32>(
    f32(colorWord & 255u),
    f32((colorWord >> 8u) & 255u),
    f32((colorWord >> 16u) & 255u),
    f32((colorWord >> 24u) & 255u)
  ) / 255.0;
}

fn rotateStorageTextOffset(offset: vec2<f32>, angleDegrees: f32) -> vec2<f32> {
  if (angleDegrees == 0.0) { return offset; }
  let angleRadians = radians(angleDegrees);
  return mat2x2<f32>(
    cos(angleRadians),
    sin(angleRadians),
    -sin(angleRadians),
    cos(angleRadians)
  ) * offset;
}

fn findStorageTextRowIndex(glyphIndex: u32) -> u32 {
  var low = textStorageRenderConfig.rowStart;
  var high = textStorageRenderConfig.rowEnd;
  loop {
    if (low >= high) { break; }
    let middle = (low + high) / 2u;
    if (textRowGlyphStarts[middle + 1u] <= glyphIndex) {
      low = middle + 1u;
    } else {
      high = middle;
    }
  }
  return low;
}

@vertex
fn vertexMain(
  inputs: TextStorageVertexInputs,
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> TextStorageVertexOutputs {
  let corner = getStorageTextCorner(vertexIndex % 6u);
  let glyphFrame = textGlyphFrames[inputs.glyphIndices.x];
  let glyphOffset = vec2<f32>(inputs.glyphOffsets);
  let glyphVertexOffset = glyphOffset + corner * glyphFrame.zw;
  let glyphIndex = textStorageRenderConfig.glyphIndexBase + instanceIndex;
  let rowIndex = findStorageTextRowIndex(glyphIndex);
  let rowStorageIndex = rowIndex + textStorageStyleConfig.rowStorageIndexBase;

  var angleDegrees = textStorageStyleConfig.constantAngleDegrees;
  if (textStorageStyleConfig.useRowAngles != 0u) {
    angleDegrees = textRowAngles[rowStorageIndex];
  }
  var textSize = textStorageStyleConfig.constantSize;
  if (textStorageStyleConfig.useRowSizes != 0u) {
    textSize = textRowSizes[rowStorageIndex];
  }
  var pixelOffset = textStorageStyleConfig.constantPixelOffset;
  if (textStorageStyleConfig.useRowPixelOffsets != 0u) {
    pixelOffset = textRowPixelOffsets[rowStorageIndex];
  }
  var glyphPixelOffset =
    rotateStorageTextOffset(glyphVertexOffset * (textSize / 32.0), angleDegrees) * 0.36 +
    pixelOffset;
  glyphPixelOffset.y *= -1.0;
  let anchorPosition = deck_projectPosition(vec3<f32>(textRowPositions[rowStorageIndex], 0.0));
  let clipRect = textRowClipRects[rowStorageIndex];
  glyphPixelOffset += deck_getTextContentOffset(anchorPosition, clipRect);
  var clipPosition = anchorPosition;
  clipPosition.x += glyphPixelOffset.x * deckArrowViewport.pixelToClipScale.x * clipPosition.w;
  clipPosition.y += glyphPixelOffset.y * deckArrowViewport.pixelToClipScale.y * clipPosition.w;

  var visible = true;
  if (textStorageStyleConfig.hasClipRects != 0u) {
    visible = deck_isTextContentVisible(glyphPixelOffset, anchorPosition, clipRect);
  }
  let atlasPixel = glyphFrame.xy + corner * glyphFrame.zw;

  var outputs: TextStorageVertexOutputs;
  outputs.position = select(vec4<f32>(0.0), clipPosition, visible);
  outputs.textureCoordinate = atlasPixel / vec2<f32>(textureDimensions(fontAtlasTexture));
  outputs.color = textStorageStyleConfig.constantColor;
  if (textStorageStyleConfig.useRowColors != 0u) {
    outputs.color = unpackStorageTextColor(textRowColors[rowStorageIndex]);
  }
  outputs.pickingColor = deck_encodePickingColor(
    textStorageStyleConfig.batchRowIndexBase + rowIndex
  );
  outputs.visible = 1.0;
  outputs.atlasPage = inputs.glyphIndices.y;
  return outputs;
}

@fragment
fn fragmentMain(inputs: TextStorageVertexOutputs) -> @location(0) vec4<f32> {
  if (inputs.visible < 0.5) { discard; }
  let sampledAlpha = textureSample(
    fontAtlasTexture,
    fontAtlasTextureSampler,
    inputs.textureCoordinate,
    i32(inputs.atlasPage)
  ).a;
  let glyphAlpha = smoothstep(0.68, 0.82, sampledAlpha);
  if (picking.isActive > 0.5 && glyphAlpha <= 0.0) { discard; }
  return deck_filterColor(
    vec4<f32>(inputs.color.rgb, inputs.color.a * glyphAlpha),
    inputs.pickingColor
  );
}
`,Yo=Jo.replace(`@location(1) glyphIndices: vec2<u32>,`,`@location(1) glyphIndices: vec2<u32>,
  @location(2) glyphRowIndices: u32,`).replace(`let rowIndex = findStorageTextRowIndex(glyphIndex);`,`let rowIndex = inputs.glyphRowIndices;`),Xo=[199,219,245,255],Zo={renderMode:{expression:`textViewport.textFontRenderMode`,kind:`float`},sdfThreshold:`textViewport.textSdfThreshold`,sdfSmoothing:`textViewport.textSdfSmoothing`,msdfDistanceRange:`textViewport.textMsdfDistanceRange`},Qo=`#version 300 es
precision highp float;
precision highp int;

in vec2 positions;
in ivec2 glyphOffsets;
in uvec4 glyphFrames;
in uint glyphPages;
in uint rowIndices;
in vec4 glyphClipRects;
in vec4 colors;
in float angles;
in float sizes;
in vec2 pixelOffsets;

layout(std140) uniform textViewportUniforms {
  vec2 cameraOffset;
  vec2 viewportScale;
  float glyphWorldScale;
  float time;
  float clippingEnabled;
  float colorsEnabled;
  float textFontRenderMode;
  float textSdfThreshold;
  float textSdfSmoothing;
  float textMsdfDistanceRange;
  vec2 contentCutoffPixels;
  vec2 contentAlign;
} textViewport;

uniform highp sampler2DArray fontAtlasTexture;
out vec2 vTextureCoordinate;
out vec4 vTextColor;
flat out uint vAtlasPage;

vec3 encodeDeckPickingColor(int objectIndex) {
  int colorIndex = objectIndex + 1;
  return vec3(
    float(colorIndex % 256),
    float((colorIndex / 256) % 256),
    float((colorIndex / 65536) % 256)
  );
}

vec2 getCorner(int vertexIndex) {
  if (vertexIndex == 0) return vec2(0.0, 0.0);
  if (vertexIndex == 1) return vec2(1.0, 0.0);
  if (vertexIndex == 2) return vec2(1.0, 1.0);
  if (vertexIndex == 3) return vec2(0.0, 0.0);
  if (vertexIndex == 4) return vec2(1.0, 1.0);
  return vec2(0.0, 1.0);
}

float getContentAlignmentOffset(float anchor, float extent, float start, float end, float mode) {
  if (end < start) return 0.0;
  if (mode == 1.0) return max(-(anchor + start), 0.0);
  if (mode == 2.0) {
    float visibleStart = max(0.0, anchor + start);
    float visibleEnd = min(extent, anchor + end);
    return visibleStart < visibleEnd ? (visibleStart + visibleEnd) * 0.5 - anchor : 0.0;
  }
  if (mode == 3.0) return min(extent - (anchor + end), 0.0);
  return 0.0;
}

void main() {
  vec2 corner = getCorner(gl_VertexID % 6);
  vec4 glyphFrame = vec4(glyphFrames);
  vec2 glyphOffset = vec2(glyphOffsets);
  vec2 glyphSize = glyphFrame.zw;
  vec2 glyphVertexOffset = glyphOffset + corner * glyphSize;
  float rowSize = sizes;
  float rowAngle = radians(angles);
  vec2 glyphPixelOffset = glyphVertexOffset * textViewport.glyphWorldScale * (rowSize / 32.0);
  mat2 rowRotation = mat2(cos(rowAngle), sin(rowAngle), -sin(rowAngle), cos(rowAngle));
  glyphPixelOffset = rowRotation * glyphPixelOffset + pixelOffsets;
  glyphPixelOffset.y *= -1.0;
  vec4 anchorPosition = project_position_to_clipspace(vec3(positions, 0.0), vec3(0.0), vec3(0.0));
  vec2 anchorScreen = vec2(
    anchorPosition.x / anchorPosition.w + 1.0,
    1.0 - anchorPosition.y / anchorPosition.w
  ) * 0.5 * project.viewportSize / project.devicePixelRatio;
  vec2 clipOrigin = project_size_to_pixel(glyphClipRects.xy);
  vec2 clipSize = project_size_to_pixel(glyphClipRects.zw);
  vec2 viewportPixels = project.viewportSize / project.devicePixelRatio;
  vec2 contentOffset = vec2(
    getContentAlignmentOffset(
      anchorScreen.x,
      viewportPixels.x,
      clipOrigin.x,
      clipOrigin.x + clipSize.x,
      textViewport.contentAlign.x
    ),
    -getContentAlignmentOffset(
      anchorScreen.y,
      viewportPixels.y,
      -clipOrigin.y - clipSize.y,
      -clipOrigin.y,
      textViewport.contentAlign.y
    )
  );
  glyphPixelOffset += contentOffset;
  vec4 clipPosition = anchorPosition;
  clipPosition.xy += project_pixel_size_to_clipspace(glyphPixelOffset);
  vec2 atlasSize = vec2(textureSize(fontAtlasTexture, 0).xy);
  vec2 atlasPixel = glyphFrame.xy + corner * glyphSize;

  bool visible = true;
  if (textViewport.clippingEnabled > 0.5 && glyphClipRects.z >= 0.0) {
    visible = glyphPixelOffset.x >= clipOrigin.x &&
      glyphPixelOffset.x <= clipOrigin.x + clipSize.x;
    float visibleStart = max(anchorScreen.x + clipOrigin.x, 0.0);
    float visibleEnd = min(anchorScreen.x + clipOrigin.x + clipSize.x, viewportPixels.x);
    visible = visible && visibleEnd - visibleStart >= textViewport.contentCutoffPixels.x;
  }
  if (textViewport.clippingEnabled > 0.5 && glyphClipRects.w >= 0.0) {
    visible = visible && glyphPixelOffset.y >= clipOrigin.y &&
      glyphPixelOffset.y <= clipOrigin.y + clipSize.y;
    float visibleStart = max(anchorScreen.y - clipOrigin.y - clipSize.y, 0.0);
    float visibleEnd = min(anchorScreen.y - clipOrigin.y, viewportPixels.y);
    visible = visible && visibleEnd - visibleStart >= textViewport.contentCutoffPixels.y;
  }
  gl_Position = visible ? clipPosition : vec4(0.0);
  geometry.position = gl_Position;
  geometry.pickingColor = encodeDeckPickingColor(int(rowIndices));
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vTextureCoordinate = atlasPixel / atlasSize;
  vAtlasPage = glyphPages;
  vTextColor = colors;
  DECKGL_FILTER_COLOR(vTextColor, geometry);
}
`,$o=`#version 300 es
precision highp float;

layout(std140) uniform textViewportUniforms {
  vec2 cameraOffset;
  vec2 viewportScale;
  float glyphWorldScale;
  float time;
  float clippingEnabled;
  float colorsEnabled;
  float textFontRenderMode;
  float textSdfThreshold;
  float textSdfSmoothing;
  float textMsdfDistanceRange;
  vec2 contentCutoffPixels;
  vec2 contentAlign;
} textViewport;

uniform highp sampler2DArray fontAtlasTexture;

in vec2 vTextureCoordinate;
in vec4 vTextColor;
flat in uint vAtlasPage;
out vec4 fragColor;

${Le({functionName:`getGlyphAlpha`,textureCoordinate:`vTextureCoordinate`,atlasPage:`vAtlasPage`,settings:Zo})}

void main() {
  float glyphAlpha = getGlyphAlpha();
  fragColor = vec4(vTextColor.rgb, vTextColor.a * glyphAlpha);
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`,es=`
${he}

@group(0) @binding(auto) var fontAtlasTexture: texture_2d_array<f32>;
@group(0) @binding(auto) var fontAtlasTextureSampler: sampler;

struct TextVertexInputs {
  @location(0) positions: vec2<f32>,
  @location(1) glyphOffsets: vec2<i32>,
  @location(2) glyphFrames: vec4<u32>,
  @location(3) glyphPages: u32,
  @location(4) rowIndices: u32,
  @location(5) glyphClipRects: vec4<f32>,
  @location(6) colors: vec4<f32>,
  @location(7) angles: f32,
  @location(8) sizes: f32,
  @location(9) pixelOffsets: vec2<f32>,
};

struct TextVertexOutputs {
  @builtin(position) position: vec4<f32>,
  @location(0) textureCoordinate: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) @interpolate(flat) pickingColor: vec3<f32>,
  @location(3) @interpolate(flat) visible: f32,
  @location(4) @interpolate(flat) atlasPage: u32,
};

fn getCorner(vertexIndex: u32) -> vec2<f32> {
  if (vertexIndex == 0u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 1u) { return vec2<f32>(1.0, 0.0); }
  if (vertexIndex == 2u) { return vec2<f32>(1.0, 1.0); }
  if (vertexIndex == 3u) { return vec2<f32>(0.0, 0.0); }
  if (vertexIndex == 4u) { return vec2<f32>(1.0, 1.0); }
  return vec2<f32>(0.0, 1.0);
}

@vertex
fn vertexMain(inputs: TextVertexInputs, @builtin(vertex_index) vertexIndex: u32) -> TextVertexOutputs {
  var outputs: TextVertexOutputs;
  let corner = getCorner(vertexIndex % 6u);
  let glyphFrame = vec4<f32>(inputs.glyphFrames);
  let glyphOffset = vec2<f32>(inputs.glyphOffsets);
  let glyphSize = glyphFrame.zw;
  let glyphVertexOffset = glyphOffset + corner * glyphSize;
  let rowAngle = radians(inputs.angles);
  var glyphPixelOffset = glyphVertexOffset * 0.36 * (inputs.sizes / 32.0);
  let rowRotation = mat2x2<f32>(cos(rowAngle), sin(rowAngle), -sin(rowAngle), cos(rowAngle));
  glyphPixelOffset = rowRotation * glyphPixelOffset + inputs.pixelOffsets;
  glyphPixelOffset.y *= -1.0;
  let anchorPosition = deck_projectPosition(vec3<f32>(inputs.positions, 0.0));
  glyphPixelOffset += deck_getTextContentOffset(anchorPosition, inputs.glyphClipRects);
  var clipPosition = anchorPosition;
  clipPosition.x += glyphPixelOffset.x * deckArrowViewport.pixelToClipScale.x * clipPosition.w;
  clipPosition.y += glyphPixelOffset.y * deckArrowViewport.pixelToClipScale.y * clipPosition.w;
  let atlasSize = vec2<f32>(textureDimensions(fontAtlasTexture));
  let atlasPixel = glyphFrame.xy + corner * glyphSize;

  let visible = deck_isTextContentVisible(glyphPixelOffset, anchorPosition, inputs.glyphClipRects);
  outputs.position = select(vec4<f32>(0.0), clipPosition, visible);
  outputs.textureCoordinate = atlasPixel / atlasSize;
  outputs.color = inputs.colors;
  outputs.pickingColor = deck_encodePickingColor(inputs.rowIndices);
  outputs.visible = 1.0;
  outputs.atlasPage = inputs.glyphPages;
  return outputs;
}

@fragment
fn fragmentMain(inputs: TextVertexOutputs) -> @location(0) vec4<f32> {
  if (inputs.visible < 0.5) { discard; }
  let sampledAlpha = textureSample(
    fontAtlasTexture,
    fontAtlasTextureSampler,
    inputs.textureCoordinate,
    i32(inputs.atlasPage)
  ).a;
  let glyphAlpha = smoothstep(0.68, 0.82, sampledAlpha);
  if (picking.isActive > 0.5 && glyphAlpha <= 0.0) { discard; }
  return deck_filterColor(
    vec4<f32>(inputs.color.rgb, inputs.color.a * glyphAlpha),
    inputs.pickingColor
  );
}
`,ts={attributes:[{name:`positions`,location:0,type:`vec2<f32>`,stepMode:`instance`},{name:`glyphOffsets`,location:1,type:`vec2<i32>`,stepMode:`instance`},{name:`glyphFrames`,location:2,type:`vec4<u32>`,stepMode:`instance`},{name:`glyphPages`,location:3,type:`u32`,stepMode:`instance`},{name:`rowIndices`,location:4,type:`u32`,stepMode:`instance`},{name:`glyphClipRects`,location:5,type:`vec4<f32>`,stepMode:`instance`},{name:`colors`,location:6,type:`vec4<f32>`,stepMode:`instance`},{name:`angles`,location:7,type:`f32`,stepMode:`instance`},{name:`sizes`,location:8,type:`f32`,stepMode:`instance`},{name:`pixelOffsets`,location:9,type:`vec2<f32>`,stepMode:`instance`}],bindings:[]},ns=class extends c{static{this.layerName=`ArrowTextLayer`}static{this.defaultProps={data:{type:`object`,value:null,optional:!0},parameters:te,contentCutoffPixels:{type:`array`,value:[0,0]},contentAlignHorizontal:`none`,contentAlignVertical:`none`}}getAttributeManager(){return null}setShaderModuleProps(e){super.setShaderModuleProps(this.context.device.type===`webgpu`?{layer:e.layer,picking:e.picking}:{layer:e.layer,project:e.project,picking:e.picking})}initializeState(){this.setState({renderer:null,textData:[],constantBuffers:[],loadVersion:0,sourceInitialized:!1,sourceInfos:[],gpuVectorSourceCache:new Map})}updateState(e){let{props:t,oldProps:n,changeFlags:r}=e,i=this.getLayerState();if(!i.sourceInitialized||r.dataChanged||t.positions!==n.positions||t.texts!==n.texts||t.clipRects!==n.clipRects||t.angles!==n.angles||t.sizes!==n.sizes||t.pixelOffsets!==n.pixelOffsets||t.textAnchors!==n.textAnchors||t.alignmentBaselines!==n.alignmentBaselines||t.model!==n.model||t.color!==n.color||t.angle!==n.angle||t.size!==n.size||t.pixelOffset!==n.pixelOffset||t.textAnchor!==n.textAnchor||t.alignmentBaseline!==n.alignmentBaseline){i.sourceInitialized=!0,i.sourceInfos=[],this.createRenderer(t);return}let a=this.getRendererOrNull();a&&a.setProps({model:t.model,fontAtlas:t.fontAtlas,angle:t.angle,size:t.size,pixelOffset:t.pixelOffset,textAnchor:t.textAnchor,alignmentBaseline:t.alignmentBaseline})}getModels(){let e=this.getRendererOrNull()?.model;return e?[e]:[]}draw({renderPass:e,context:t}){let n=this.getRendererOrNull();n&&(n.model.device.type===`webgpu`?ge(n.model,t.viewport,{contentCutoffPixels:this.props.contentCutoffPixels,contentAlignHorizontal:this.props.contentAlignHorizontal,contentAlignVertical:this.props.contentAlignVertical}):n.shaderInputs.setProps({textViewport:{cameraOffset:[0,0],viewportScale:[2/Math.max(t.viewport.width,1),2/Math.max(t.viewport.height,1)],glyphWorldScale:.36,time:0,clippingEnabled:this.props.clipRects===null?0:1,colorsEnabled:+!!me(this.props.color,fe),contentCutoffPixels:this.props.contentCutoffPixels??[0,0],contentAlign:[as(this.props.contentAlignHorizontal),as(this.props.contentAlignVertical)]}}),this.drawTextRenderer(n,e))}drawTextRenderer(e,t){e.draw(t)}getPickingInfo({info:e}){let t=e,n=t.index,r=this.getLayerState().sourceInfos.find(e=>n>=e.sourceRowIndexOffset&&n<e.sourceRowIndexOffset+e.sourceRowCount);return r&&(t.arrow={rowIndex:n,batchIndex:r.sourceBatchIndex,batchRowIndex:n-r.sourceRowIndexOffset}),t}finalizeState(e){let t=this.getLayerState();t.loadVersion++,t.renderer?.destroy();for(let e of t.textData)e.destroy();cs(t.constantBuffers),this.setState({renderer:null,textData:[],constantBuffers:[],loadVersion:t.loadVersion,sourceInitialized:!0,sourceInfos:[],gpuVectorSourceCache:new Map}),super.finalizeState(e)}async createRenderer(e){let n=this.getLayerState(),r=n.loadVersion+1;n.loadVersion=r;let i=rs(this.context.device,e.model),s=os();try{let n=e,c=me(e.color,fe);if(typeof c==`string`){if(e.data){let t=await ae(e.data,c);if(this.getLayerState().loadVersion!==r){await t.cancel();return}n={...e,data:t.data},t.hasColumn||(this.warnMissingColorColumn(e,c),c=void 0)}else this.warnMissingColorColumn(e,c),c=void 0}c instanceof A&&(c=await re(this.context.device,c,`${this.id}-colors`)),ue(c)&&this.assertTextColorGPUVector(c,n);let l=await this.resolveTextColorSource(c,n),u=le(e.color,Xo,fe);s=i===`attribute`?ss(this.context.device,n,!!c,u):os();let d={...n,colors:l??null,color:u,model:i,attributeShaderLayout:ts,storageShaderLayout:i===`storage-row-indexed`?qo:Ko,modelProps:{...n.modelProps,...this.getShaders(this.context.device.type===`webgpu`?{shaderAssembler:this.context.shaderAssembler,modules:[_e,o],source:i===`storage-row-indexed`?Yo:i===`storage`?Jo:es}:{shaderAssembler:this.context.shaderAssembler,modules:[t,o],vs:Qo,fs:$o}),shaderInputs:this.context.device.type===`webgpu`?new a({}):void 0,bufferLayout:[...n.modelProps?.bufferLayout??[],...s.bufferLayout],attributes:{...n.modelProps?.attributes,...s.attributes},constantAttributes:{...n.modelProps?.constantAttributes,...s.constantAttributes}},onDataBatch:t=>this.handleDataBatch(t,e.onDataBatch)},f=await co.create(this.context.device,d),p=[...f.transferTextDataOwnership(({data:e,removed:t})=>{for(let e of t)e.destroy();p=[...e];let n=this.getLayerState();n.renderer===f&&(n.textData=p)})];if(this.getLayerState().loadVersion!==r){f.destroy();for(let e of p)e.destroy();cs(s.buffers);return}let m=this.getRendererOrNull(),h=this.getLayerState().textData,g=this.getLayerState().constantBuffers;this.setState({renderer:f,textData:p,constantBuffers:s.buffers,loadVersion:r,sourceInitialized:!0,sourceInfos:this.getLayerState().sourceInfos,gpuVectorSourceCache:this.getLayerState().gpuVectorSourceCache}),m?.destroy();for(let e of h)e.destroy();cs(g),this.setNeedsRedraw(),this.watchRendererPipeline(f)}catch(t){cs(s.buffers),this.getLayerState().loadVersion===r&&(e.onDataError?e.onDataError(t):this.raiseError(is(t),`loading Arrow data in ${this}`))}}async resolveTextColorSource(e,t){if(!ue(e))return e;this.assertTextColorGPUVector(e,t);let n=this.getLayerState().gpuVectorSourceCache,r=n.get(e);return r||(r=oe(this.context.device,e,`${this.id}-colors`,!0),n.set(e,r)),await r}warnMissingColorColumn(e,t){let n=le(e.color,Xo,fe);s.warn(`${this.id}: ArrowTextLayer color column "${t}" is missing; using color default ${JSON.stringify(n)}`)()}assertTextColorGPUVector(e,t){if(t.data)throw Error(`ArrowTextLayer direct GPUVector color requires direct text vectors rather than streamed data`);let n=t.positions&&typeof t.positions!=`string`?t.positions.length:void 0;ne(`ArrowTextLayer color`,e,n)}handleDataBatch(e,t){let n=0;this.getLayerState().sourceInfos=e.textInput.sourceVectors.positions.data.map((e,t)=>{let r={sourceBatchIndex:t,sourceRowIndexOffset:n,sourceRowCount:e.length};return n+=e.length,r}),this.setNeedsRedraw();let r=this.getRendererOrNull();r&&this.watchRendererPipeline(r),t?.(e)}getRendererOrNull(){return this.state?.renderer??null}watchRendererPipeline(e){let t=e.model;T(t,()=>{this.getRendererOrNull()===e&&e.model===t&&this.setNeedsRedraw()},n=>{this.getRendererOrNull()===e&&e.model===t&&(this.props.onDataError?this.props.onDataError(n):this.raiseError(n,`linking Arrow shaders in ${this}`))})}getLayerState(){return this.state}};function rs(e,t=`auto`){if((t===`storage`||t===`storage-row-indexed`)&&e.type!==`webgpu`)throw Error(`ArrowTextLayer storage rendering requires WebGPU`);let n=Lt(e);if(t===`auto`)return n?`storage`:`attribute`;if(t!==`attribute`&&t!==`storage`&&t!==`storage-row-indexed`)throw Error(`ArrowTextLayer does not support the ${t} model`);return(t===`storage`||t===`storage-row-indexed`)&&!n?`attribute`:t}function is(e){return e instanceof Error?e:Error(String(e))}function as(e){switch(e){case`start`:return 1;case`center`:return 2;case`end`:return 3;default:return 0}}function os(){return{bufferLayout:[],attributes:{},constantAttributes:{},buffers:[]}}function ss(e,t,n,r){let i={bufferLayout:[],attributes:{},constantAttributes:{},buffers:[]},a=t.id??`arrow-text`;return(t.clipRects===void 0||t.clipRects===null)&&$(e,i,`${a}-constant-clip-rect`,`glyphClipRects`,{name:`constantTextClipRect`,byteStride:0,stepMode:`instance`,attributes:[{attribute:`glyphClipRects`,format:`float32x4`,byteOffset:0}]},new Float32Array([0,0,-1,-1])),n||$(e,i,`${a}-constant-color`,`colors`,{name:`constantTextColor`,byteStride:0,stepMode:`instance`,attributes:[{attribute:`colors`,format:`float32x4`,byteOffset:0}]},new Float32Array(r.map(e=>e/255))),(t.angles===void 0||t.angles===null)&&$(e,i,`${a}-constant-angle`,`angles`,{name:`constantTextAngle`,byteStride:0,stepMode:`instance`,attributes:[{attribute:`angles`,format:`float32`,byteOffset:0}]},new Float32Array([t.angle??0])),(t.sizes===void 0||t.sizes===null)&&$(e,i,`${a}-constant-size`,`sizes`,{name:`constantTextSize`,byteStride:0,stepMode:`instance`,attributes:[{attribute:`sizes`,format:`float32`,byteOffset:0}]},new Float32Array([t.size??32])),(t.pixelOffsets===void 0||t.pixelOffsets===null)&&$(e,i,`${a}-constant-pixel-offset`,`pixelOffsets`,{name:`constantTextPixelOffset`,byteStride:0,stepMode:`instance`,attributes:[{attribute:`pixelOffsets`,format:`float32x2`,byteOffset:0}]},new Float32Array([0,0])),i}function $(e,t,n,r,i,a){if(t.bufferLayout.push(i),e.type===`webgl`)t.constantAttributes[r]=a;else{let r=e.createBuffer({id:n,data:a});t.attributes[i.name]=r,t.buffers.push(r)}}function cs(e){for(let t of e)t.destroy()}export{fr as n,ns as t};