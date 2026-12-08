import{p as e}from"./render-pipeline-BhEEdgWm.js";import{t}from"./texture-C48wq4bk.js";var n=[0,1,1,1],r={isActive:`i32`,indexMode:`i32`,batchIndex:`i32`,isHighlightActive:`i32`,highlightedBatchIndex:`i32`,highlightedObjectIndex:`i32`,highlightColor:`vec4<f32>`},i=`precision highp float;
precision highp int;

layout(std140) uniform pickingUniforms {
  int isActive;
  int indexMode;
  int batchIndex;

  int isHighlightActive;
  int highlightedBatchIndex;
  int highlightedObjectIndex;
  vec4 highlightColor;
} picking;
`,a=`struct pickingUniforms {
  isActive: i32,
  indexMode: i32,
  batchIndex: i32,

  isHighlightActive: i32,
  highlightedBatchIndex: i32,
  highlightedObjectIndex: i32,
  highlightColor: vec4<f32>,
};

@group(0) @binding(auto) var<uniform> picking: pickingUniforms;
`;function o(e={},t){let n={...t};switch(e.isActive!==void 0&&(n.isActive=!!e.isActive),e.indexMode){case`instance`:n.indexMode=0;break;case`attribute`:n.indexMode=1;break;case`vertex`:n.indexMode=2;break;case void 0:}switch(typeof e.batchIndex==`number`&&(n.batchIndex=e.batchIndex),e.highlightedObjectIndex){case void 0:break;case null:n.isHighlightActive=!1,n.highlightedObjectIndex=-1;break;default:n.isHighlightActive=!0,n.highlightedObjectIndex=e.highlightedObjectIndex}switch(e.highlightedBatchIndex){case void 0:break;case null:n.isHighlightActive=!1,n.highlightedBatchIndex=-1;break;default:n.isHighlightActive=!0,n.highlightedBatchIndex=e.highlightedBatchIndex}return e.highlightColor&&(n.highlightColor=e.highlightColor),n}var s={props:{},uniforms:{},name:`picking`,uniformTypes:r,defaultUniforms:{isActive:!1,indexMode:0,batchIndex:0,isHighlightActive:!1,highlightedBatchIndex:-1,highlightedObjectIndex:-1,highlightColor:n},getUniforms:o},c=1,l=new Int32Array([-1,-1,0,0]),u=14,d=8;function f(e,t=`color`,n=e===`webgpu`){if(t===`auto`)return n?`index`:`color`;if(t===`index`&&!n)throw Error(`Picking mode "${t}" requires WebGPU or a WebGL device that supports renderable rg32sint textures.`);return t}function p(e){return e.type===`webgpu`||e.type===`webgl`&&e.isTextureFormatRenderable(`rg32sint`)}function m(e){return{objectIndex:e[0]===-1?null:e[0],batchIndex:e[1]===-1?null:e[1]}}function h(e){let t=e[0]+e[1]*256+e[2]*65536;if(t===0)return{objectIndex:null,batchIndex:null};let n=e[3]>0?e[3]-1:0;return{objectIndex:t-1,batchIndex:n}}var g=class n{device;props;mode;pickInfo={batchIndex:null,objectIndex:null};framebuffer=null;lastMousePosition=null;tooltipElement=null;static defaultProps={shaderInputs:void 0,onObjectPicked:()=>{},getTooltip:()=>null,mode:`color`,backend:`color`};constructor(e,t){this.device=e,this.props={...n.defaultProps,...t};let r=t.mode??t.backend??n.defaultProps.mode;this.props.mode=r,this.props.backend=r,this.mode=f(this.device.type,r,p(this.device))}destroy(){this.framebuffer?.destroy(),this.tooltipElement?.remove(),this.tooltipElement=null}getFramebuffer(){return this.framebuffer||=this.mode===`index`?this.createIndexFramebuffer():this.createColorFramebuffer(),this.framebuffer}clearPickState(){this.lastMousePosition=null,this.setPickingProps({highlightedBatchIndex:null,highlightedObjectIndex:null}),this.hideTooltip()}shouldPick(e,t={}){if(!e)return this.lastMousePosition&&this.clearPickState(),!1;let[n,r]=e;return!t.force&&this.lastMousePosition&&this.lastMousePosition[0]===n&&this.lastMousePosition[1]===r?!1:(this.lastMousePosition=[n,r],!0)}beginRenderPass(){let e=this.getFramebuffer();return e.resize(this.device.getDefaultCanvasContext().getDevicePixelSize()),this.setPickingProps({isActive:!0}),this.mode===`index`?this.device.beginRenderPass({framebuffer:e,clearColors:[new Float32Array([0,0,0,0]),l],clearDepth:1}):this.device.beginRenderPass({framebuffer:e,clearColor:[0,0,0,0],clearDepth:1})}async updatePickInfo(e){let t=this.getFramebuffer(),n=this.getPickPosition(e),r=await this.readPickInfo(t,n);return r?(this.hasPickInfoChanged(r)&&(this.pickInfo=r,this.props.onObjectPicked(r)),this.updateTooltip(r,e),this.setPickingProps({isActive:!1,highlightedBatchIndex:r.batchIndex,highlightedObjectIndex:r.objectIndex}),this.pickInfo):null}getPickPosition(e){let t=this.device.type!==`webgpu`,n=this.device.getDefaultCanvasContext().cssToDevicePixels(e,t);return[n.x+Math.floor(n.width/2),n.y+Math.floor(n.height/2)]}createIndexFramebuffer(){let e=this.device.createTexture({format:`rgba8unorm`,width:1,height:1,usage:t.RENDER_ATTACHMENT}),n=this.device.createTexture({format:`rg32sint`,width:1,height:1,usage:t.RENDER_ATTACHMENT|t.COPY_SRC});return this.device.createFramebuffer({colorAttachments:[e,n],depthStencilAttachment:`depth24plus`})}createColorFramebuffer(){let e=this.device.createTexture({format:`rgba8unorm`,width:1,height:1,usage:t.RENDER_ATTACHMENT|t.COPY_SRC});return this.device.createFramebuffer({colorAttachments:[e],depthStencilAttachment:`depth24plus`})}setPickingProps(e){this.props.shaderInputs?.setProps({picking:e})}async readPickInfo(e,t){return this.mode===`index`?this.readIndexPickInfo(e,t):this.readColorPickInfo(e,t)}async readIndexPickInfo(t,[n,r]){if(this.device.type===`webgpu`){let i=t.colorAttachments[c]?.texture;if(!i)return null;let a=i.computeMemoryLayout({width:1,height:1}),o=this.device.createBuffer({byteLength:a.byteLength,usage:e.COPY_DST|e.MAP_READ});try{i.readBuffer({x:n,y:r,width:1,height:1},o);let e=await o.readAsync(0,a.byteLength);return m(new Int32Array(e.buffer,e.byteOffset,2))}finally{o.destroy()}}let i=this.device.readPixelsToArrayWebGL(t,{sourceX:n,sourceY:r,sourceWidth:1,sourceHeight:1,sourceAttachment:c});return i?m(new Int32Array(i.buffer,i.byteOffset,2)):null}async readColorPickInfo(t,[n,r]){if(this.device.type===`webgpu`){let i=t.colorAttachments[0]?.texture;if(!i)return null;let a=i.computeMemoryLayout({width:1,height:1}),o=this.device.createBuffer({byteLength:a.byteLength,usage:e.COPY_DST|e.MAP_READ});try{i.readBuffer({x:n,y:r,width:1,height:1},o);let e=await o.readAsync(0,a.byteLength);return h(new Uint8Array(e.buffer,e.byteOffset,4))}finally{o.destroy()}}let i=this.device.readPixelsToArrayWebGL(t,{sourceX:n,sourceY:r,sourceWidth:1,sourceHeight:1,sourceAttachment:0});return i?h(new Uint8Array(i.buffer,i.byteOffset,4)):null}hasPickInfoChanged(e){return e.objectIndex!==this.pickInfo.objectIndex||e.batchIndex!==this.pickInfo.batchIndex}updateTooltip(e,t){let n=this.props.getTooltip(e);if(!n){this.hideTooltip();return}let r=this.getOrCreateTooltipElement();r&&(r.textContent=n,r.style.display=`block`,this.positionTooltip(r,t))}hideTooltip(){this.tooltipElement&&(this.tooltipElement.style.display=`none`)}getOrCreateTooltipElement(){if(this.tooltipElement)return this.tooltipElement;if(typeof document>`u`||typeof window>`u`||typeof HTMLCanvasElement>`u`||typeof this.device.getDefaultCanvasContext!=`function`)return null;let e=this.device.getDefaultCanvasContext().canvas;if(!(e instanceof HTMLCanvasElement)||!e.parentElement)return null;let t=document.createElement(`div`);t.style.position=`absolute`,t.style.zIndex=`12`,t.style.display=`none`,t.style.maxWidth=`220px`,t.style.padding=`8px 10px`,t.style.borderRadius=`6px`,t.style.background=`rgba(15, 23, 42, 0.92)`,t.style.color=`#f8fafc`,t.style.font=`600 13px/1.35 system-ui, sans-serif`,t.style.pointerEvents=`none`,t.style.whiteSpace=`nowrap`,t.style.boxShadow=`0 10px 24px rgba(15, 23, 42, 0.22)`;let n=e.parentElement;return window.getComputedStyle(n).position===`static`&&(n.style.position=`relative`),n.appendChild(t),this.tooltipElement=t,t}positionTooltip(e,t){if(typeof HTMLCanvasElement>`u`||typeof this.device.getDefaultCanvasContext!=`function`)return;let n=this.device.getDefaultCanvasContext().canvas;if(!(n instanceof HTMLCanvasElement))return;let r=Math.max(d,n.clientWidth-e.offsetWidth-d),i=Math.max(d,n.clientHeight-e.offsetHeight-d),a=Math.min(t[0]+u,r),o=Math.min(t[1]+u,i);e.style.left=`${Math.max(d,a)}px`,e.style.top=`${Math.max(d,o)}px`}},_=`\
${a}

const COLOR_PICKING_INVALID_INDEX = -1;
const COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const COLOR_PICKING_MAX_BATCH_INDEX = 254;

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_canEncodePickInfo(objectIndex: i32) -> bool {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

fn picking_getPickingColor(objectIndex: i32) -> vec4<f32> {
  if (!picking_canEncodePickInfo(objectIndex)) {
    return vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }

  let encodedObjectIndex = objectIndex + 1;
  let red = encodedObjectIndex % 256;
  let green = (encodedObjectIndex / 256) % 256;
  let blue = (encodedObjectIndex / 65536) % 256;
  let alpha = picking.batchIndex + 1;

  return vec4<f32>(
    f32(red) / 255.0,
    f32(green) / 255.0,
    f32(blue) / 255.0,
    f32(alpha) / 255.0
  );
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0) {
    if (!picking_canEncodePickInfo(objectIndex)) {
      discard;
    }
    return picking_getPickingColor(objectIndex);
  }

  return color;
}
`,v=`\
${i}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_CUSTOM = 1;

const int COLOR_PICKING_INVALID_INDEX = -1;

flat out int picking_objectIndex;

void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_CUSTOM:
      picking_objectIndex = objectIndex;
      break;
  }
}
`,y=`\
${i}

const int COLOR_PICKING_INVALID_INDEX = -1;
const int COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const int COLOR_PICKING_MAX_BATCH_INDEX = 254;

flat in int picking_objectIndex;

bool picking_isFragmentHighlighted() {
  return
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

vec4 picking_filterHighlightColor(vec4 color) {
  if (bool(picking.isActive)) {
    return color;
  }

  if (!picking_isFragmentHighlighted()) {
    return color;
  }

  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

bool picking_canEncodePickInfo(int objectIndex) {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

vec4 picking_getPickingColor() {
  if (!picking_canEncodePickInfo(picking_objectIndex)) {
    return vec4(0.0);
  }

  int encodedObjectIndex = picking_objectIndex + 1;
  int red = encodedObjectIndex % 256;
  int green = (encodedObjectIndex / 256) % 256;
  int blue = (encodedObjectIndex / 65536) % 256;
  int alpha = picking.batchIndex + 1;

  return vec4(float(red), float(green), float(blue), float(alpha)) / 255.0;
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (!picking_canEncodePickInfo(picking_objectIndex)) {
      discard;
    }
    return picking_getPickingColor();
  }

  return color;
}

vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,b={...s,name:`picking`,source:_,vs:v,fs:y},x=`\
${a}

const COLOR_PICKING_INVALID_INDEX = -1;
const COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const COLOR_PICKING_MAX_BATCH_INDEX = 254;

fn picking_getInstanceObjectIndex(instanceIndex: u32) -> i32 {
  return i32(instanceIndex);
}

fn picking_getVertexObjectIndex(vertexIndex: u32) -> i32 {
  return i32(vertexIndex);
}

fn picking_getAttributeObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return picking_getAttributeObjectIndex(objectIndex);
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_canEncodePickInfo(objectIndex: i32) -> bool {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

fn picking_getPickingColor(objectIndex: i32) -> vec4<f32> {
  if (!picking_canEncodePickInfo(objectIndex)) {
    return vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }

  let encodedObjectIndex = objectIndex + 1;
  let red = encodedObjectIndex % 256;
  let green = (encodedObjectIndex / 256) % 256;
  let blue = (encodedObjectIndex / 65536) % 256;
  let alpha = picking.batchIndex + 1;

  return vec4<f32>(
    f32(red) / 255.0,
    f32(green) / 255.0,
    f32(blue) / 255.0,
    f32(alpha) / 255.0
  );
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0) {
    if (!picking_canEncodePickInfo(objectIndex)) {
      discard;
    }
    return picking_getPickingColor(objectIndex);
  }

  return color;
}

fn picking_filterColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  var outColor = color;
  outColor = picking_filterHighlightColor(outColor, objectIndex);
  outColor = picking_filterPickingColor(outColor, objectIndex);
  return outColor;
}
`,S=`\
${i}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_ATTRIBUTE = 1;
const int INDEX_PICKING_MODE_VERTEX = 2;

flat out int picking_objectIndex;

void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_ATTRIBUTE:
      picking_objectIndex = objectIndex;
      break;
    case INDEX_PICKING_MODE_VERTEX:
      picking_objectIndex = gl_VertexID;
      break;
  }
}
`,C=`\
${i}

const int COLOR_PICKING_INVALID_INDEX = -1;
const int COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const int COLOR_PICKING_MAX_BATCH_INDEX = 254;

flat in int picking_objectIndex;

bool picking_isFragmentHighlighted() {
  return
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

vec4 picking_filterHighlightColor(vec4 color) {
  if (bool(picking.isActive)) {
    return color;
  }

  if (!picking_isFragmentHighlighted()) {
    return color;
  }

  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

bool picking_canEncodePickInfo(int objectIndex) {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

vec4 picking_getPickingColor() {
  if (!picking_canEncodePickInfo(picking_objectIndex)) {
    return vec4(0.0);
  }

  int encodedObjectIndex = picking_objectIndex + 1;
  int red = encodedObjectIndex % 256;
  int green = (encodedObjectIndex / 256) % 256;
  int blue = (encodedObjectIndex / 65536) % 256;
  int alpha = picking.batchIndex + 1;

  return vec4(float(red), float(green), float(blue), float(alpha)) / 255.0;
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (!picking_canEncodePickInfo(picking_objectIndex)) {
      discard;
    }
    return picking_getPickingColor();
  }

  return color;
}

vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,w={...s,name:`picking`,source:x,vs:S,fs:C},T=`\
${a}

const INDEX_PICKING_MODE_INSTANCE = 0;
const INDEX_PICKING_MODE_ATTRIBUTE = 1;
const INDEX_PICKING_MODE_VERTEX = 2;
const INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

/**
 * WGSL shaders need to carry the returned object index through their own stage outputs.
 */
fn picking_getInstanceObjectIndex(instanceIndex: u32) -> i32 {
  return i32(instanceIndex);
}

fn picking_getVertexObjectIndex(vertexIndex: u32) -> i32 {
  return i32(vertexIndex);
}

fn picking_getAttributeObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return picking_getAttributeObjectIndex(objectIndex);
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 && objectIndex == INDEX_PICKING_INVALID_INDEX) {
    discard;
  }
  return color;
}

fn picking_getPickingColor(objectIndex: i32) -> vec2<i32> {
  return vec2<i32>(objectIndex, picking.batchIndex);
}

`,E=`\
${i}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_ATTRIBUTE = 1;
const int INDEX_PICKING_MODE_VERTEX = 2;

const int INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

flat out int picking_objectIndex;

/**
 * Vertex shaders should call this function to set the object index.
 * If using instance or vertex mode, the argument is ignored and 0 can be supplied.
 */
void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_ATTRIBUTE:
      picking_objectIndex = objectIndex;
      break;
    case INDEX_PICKING_MODE_VERTEX:
      picking_objectIndex = gl_VertexID;
      break;
  }
}
`,D=`\
${i}

const int INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

flat in int picking_objectIndex;

/**
 * Check if this vertex is highlighted (part of the selected batch and object)
 */ 
bool picking_isFragmentHighlighted() {
  return 
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

/**
 * Returns highlight color if this item is selected.
 */
vec4 picking_filterHighlightColor(vec4 color) {
  // If we are still picking, we don't highlight
  if (bool(picking.isActive)) {
    return color;
  }

  // If we are not highlighted, return color as is
  if (!picking_isFragmentHighlighted()) {
    return color;
  }
   
  // Blend in highlight color based on its alpha value
  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

/*
 * Returns picking color if picking enabled else unmodified argument.
 */
ivec4 picking_getPickingColor() {
  // Assumes that colorAttachment0 is rg32int
  // TODO? - we could render indices into a second color attachment and not mess with fragColor
  return ivec4(picking_objectIndex, picking.batchIndex, 0, 0);
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (picking_objectIndex == INDEX_PICKING_INVALID_INDEX) {
      discard;
    }
  }
  return color;
}

/*
 * Returns picking color if picking is enabled if not
 * highlight color if this item is selected, otherwise unmodified argument.
 */
vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,O={...s,name:`picking`,source:T,vs:E,fs:D},k={...s,name:`picking`,source:O.source,vs:b.vs,fs:b.fs};function A(e){return p(e)?O:w}var j={batchIndex:null,objectIndex:null};function M(e){return A(e)}function N(e){return[M(e)]}function P(e,t){return new g(e,{mode:`auto`,...t})}function F(e,t){let n=e.pickInfo.batchIndex!==null||e.pickInfo.objectIndex!==null;e.clearPickState(),e.pickInfo=j,n&&t?.(j)}function I({picker:e,mousePosition:t,pickingOptions:n,shaderInputs:r,draw:i}){if(!e.shouldPick(t,n))return!1;let a=e.beginRenderPass(),o=!1;try{o=i(a)!==!1}finally{a.end(),r?.setProps({picking:{isActive:!1}})}return o&&e.updatePickInfo(t),o}function L({sourceBatchIndex:e=0,sourceRowIndexOffset:t=0,sourceRowCount:n}){return{sourceBatchIndex:e,sourceRowIndexOffset:t,sourceRowCount:n}}function R(e,t){if(e.batchIndex===null||e.objectIndex===null)return{batchIndex:null,rowIndex:null,batchRowIndex:null};let n=z(t,e.batchIndex);return{batchIndex:n===null?null:n?.sourceBatchIndex??e.batchIndex,rowIndex:e.objectIndex,batchRowIndex:B(e.objectIndex,n)}}function z(e,t){if(!e)return;if(Array.isArray(e))return e[t];if(`batches`in e)return e.batches[t]?.sourceInfo;let n=e,r=n.sourceInfos?.[t];return r===void 0?n.table?.batches[t]?.sourceInfo:r}function B(e,t){if(!t)return null;let n=e-t.sourceRowIndexOffset;return n>=0&&n<t.sourceRowCount?n:null}export{R as a,k as c,L as i,O as l,P as n,I as o,N as r,A as s,F as t,p as u};