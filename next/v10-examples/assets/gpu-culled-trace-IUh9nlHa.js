import{K as q,w as pt,x as Ut,B as _,y as vt,A as Nt,j as Pt}from"./deck-example-device-DCnBGn16.js";import{O as Mt}from"./orthographic-view-Bf_IZsNB.js";import{A as Ft,b as Lt}from"./arrow-text-layer-CIp7k1s3.js";import{D as tt}from"./draw-command-buffer-kSsodK1V.js";import{v as mt,G,h as et,i as B,d as wt,f as yt,e as S,k as Dt,j as kt,l as Et,o as Gt,b as Bt,p as j,q as L,r as $t}from"./gpu-scan-D-6hjfiI.js";import{A as Vt,m as Wt}from"./arrow-example-panels-CuHNWv5Z.js";import{m as nt}from"./arrow-shader-layout-B6roXLKe.js";import{T as Yt,s as ot,v as Ht,U as zt}from"./recordbatch-S1BoZKEa.js";import"./arrow-picking-CoAKMsjn.js";import"./Arrow-nHKNqX0v.js";import"./render-kernel-BFSQddqv.js";import"./arrow-column-utils-BuR7d7zi.js";const N=256;class Tt{id;input;flags;output;count;constructor(t){if(this.id=t.id??"gpu-compaction",this.input=t.input,this.flags=t.flags,this.output=t.output,this.count=t.count,Y(this.input,`${this.id} input`),Y(this.flags,`${this.id} flags`),Y(this.output,`${this.id} output`),mt(this.count,`${this.id} count`),this.flags.length!==this.input.length)throw new Error(`${this.id} flags.length must equal input.length`);if(this.output.length<this.input.length)throw new Error(`${this.id} output must contain at least input.length rows`);if(this.count.length<1)throw new Error(`${this.id} count must contain one uint32 row`)}getCommandNodes(t){const n=[];return n.push(...Xt(this,t,t.device.limits.maxComputeWorkgroupsPerDimension)),n}}function Xt(e,t,n){const o=[];for(const a of[...v(e.input),...v(e.flags),...v(e.output),e.count])if(a.buffer.graph!==t)throw new Error(`${e.id} views must belong to the target graph`);if(e.input.length===0)return o.push(...qt(t,e.id,e.count)),o;const r=e.flags instanceof G?et(t,`${e.id}-offsets`,e.flags):B(t,`${e.id}-offsets`,"uint32",e.flags.length),c=e.flags instanceof G?et(t,`${e.id}-flags`,e.flags):B(t,`${e.id}-flags`,"uint32",e.flags.length);for(const[a,s]of v(e.flags).entries()){if(!s.length)continue;const u=v(c)[a],i=wt(e.id,s.length,N,n);o.push(...xt(t,{id:`${e.id}-normalize-${a}`,source:`
@group(0) @binding(0) var<storage, read> inputValues: array<u32>;
@group(0) @binding(1) var<storage, read_write> outputValues: array<u32>;
@compute @workgroup_size(${N}) fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${yt(i,N)}
  if (index >= ${s.length}u) { return; }
  outputValues[${S(u)}u + index] = min(inputValues[${S(s)}u + index], 1u);
}`,resources:[{buffer:s,usage:"storage-read"},{buffer:u,usage:"storage-write"}],bindings:{inputValues:s,outputValues:u},dispatchLayout:i}))}const d=new Dt({id:`${e.id}-scan`,input:c,output:r});return o.push(...kt(d,t,n)),o.push(...jt(t,e.id,e.input,e.flags,r,e.output,e.count,n)),o}function qt(e,t,n){return[Et({command:"dispatch",id:`${t}-clear-count`,source:`const COUNT_OFFSET: u32 = ${S(n)}u;
@group(0) @binding(0) var<storage, read_write> outputCount: array<u32>;
@compute @workgroup_size(1) fn main() { outputCount[COUNT_OFFSET] = 0u; }`,workgroups:[1,1,1],bindings:[{name:"outputCount",buffer:n,usage:"storage-write"}]})]}function jt(e,t,n,o,r,c,d,a){const s=[],u=Bt(e,[n,o,r]),i=u.map(m=>m[0]),h=u.map(m=>m[1]),l=u.map(m=>m[2]),g=v(c),p=i.map((m,E)=>m.length>0?E:-1).filter(m=>m>=0),f=g.map((m,E)=>m.length>0?E:-1).filter(m=>m>=0),w=p[p.length-1],y=f[f.length-1],b=u.length>1||c instanceof G;let T=0;for(let m=0;m<g.length;m++){const E=g[m],C=T+E.length;if(E.length>0)for(const A of p){const U=A===w&&m===y;s.push(...Kt(e,{id:b?`${t}-scatter-input-${A}-output-${m}`:`${t}-scatter`,input:i[A],flags:h[A],offsets:l[A],output:E,outputStart:T,outputEnd:C,count:U?d:void 0,dispatchLayout:wt("GPUCompaction",i[A].length,N,a)}))}T=C}return s}function Kt(e,t){const n=[],o=t.count?"@group(0) @binding(4) var<storage, read_write> outputCount: array<u32>;":"",r=t.count?`if (index == ELEMENT_COUNT - 1u) {
    outputCount[COUNT_OFFSET] = outputIndex + flag;
  }`:"",c=`
const ELEMENT_COUNT: u32 = ${t.input.length}u;
const INPUT_OFFSET: u32 = ${S(t.input)}u;
const FLAGS_OFFSET: u32 = ${S(t.flags)}u;
const OFFSETS_OFFSET: u32 = ${S(t.offsets)}u;
const OUTPUT_OFFSET: u32 = ${S(t.output)}u;
const OUTPUT_START: u32 = ${t.outputStart}u;
const OUTPUT_END: u32 = ${t.outputEnd}u;
${t.count?`const COUNT_OFFSET: u32 = ${S(t.count)}u;`:""}
@group(0) @binding(0) var<storage, read> inputValues: array<u32>;
@group(0) @binding(1) var<storage, read> flags: array<u32>;
@group(0) @binding(2) var<storage, read> offsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputValues: array<u32>;
${o}

@compute @workgroup_size(${N}) fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${yt(t.dispatchLayout,N)}
  if (index >= ELEMENT_COUNT) { return; }
  let flag = min(flags[FLAGS_OFFSET + index], 1u);
  let outputIndex = offsets[OFFSETS_OFFSET + index];
  if (flag != 0u && outputIndex >= OUTPUT_START && outputIndex < OUTPUT_END) {
    outputValues[OUTPUT_OFFSET + outputIndex - OUTPUT_START] = inputValues[INPUT_OFFSET + index];
  }
  ${r}
}`;return n.push(...xt(e,{id:t.id,source:c,resources:[{buffer:t.input,usage:"storage-read"},{buffer:t.flags,usage:"storage-read"},{buffer:t.offsets,usage:"storage-read"},{buffer:t.output,usage:"storage-write"},...t.count?[{buffer:t.count,usage:"storage-write"}]:[]],bindings:{inputValues:t.input,flags:t.flags,offsets:t.offsets,outputValues:t.output,...t.count?{outputCount:t.count}:{}},dispatchLayout:t.dispatchLayout})),n}function xt(e,t){const n=[];return n.push(Et({command:"dispatch",id:t.id,workload:{operation:"GPUCompaction",commandCount:1,maximumWorkgroupCount:t.dispatchLayout.x*t.dispatchLayout.y*t.dispatchLayout.z,maximumInvocationCount:t.dispatchLayout.x*t.dispatchLayout.y*t.dispatchLayout.z*N,readByteLength:t.resources.reduce((o,r)=>o+(r.usage==="storage-read"||r.usage==="storage-read-write"?r.buffer.length*r.buffer.rowByteLength:0),0),writeByteLength:t.resources.reduce((o,r)=>o+(r.usage==="storage-write"||r.usage==="storage-read-write"?r.buffer.length*r.buffer.rowByteLength:0),0)},source:t.source,workgroups:[t.dispatchLayout.x,t.dispatchLayout.y,t.dispatchLayout.z],bindings:Gt(t.bindings,t.resources)})),n}function v(e){return e instanceof G?e.data:[e]}function Y(e,t){for(const n of v(e))mt(n,t)}const $=256;class Zt{id;glyphRows;rowFlags;output;count;sourceRecords;outputRecords;recordWordLength;constructor(t){if(this.id=t.id??"gpu-text-selection",this.glyphRows=t.glyphRows,this.rowFlags=t.rowFlags,this.output=t.output,this.count=t.count,this.sourceRecords=t.sourceRecords,this.outputRecords=t.outputRecords,this.output.length<this.glyphRows.length)throw new Error(`${this.id} output must contain at least glyphRows.length rows`);if(this.count.length<1)throw new Error(`${this.id} count must contain one uint32 row`);if(!!this.sourceRecords!=!!this.outputRecords)throw new Error(`${this.id} sourceRecords and outputRecords must be supplied together`);const n=this.sourceRecords&&this.glyphRows.length>0?this.sourceRecords.length/this.glyphRows.length:0;if(this.recordWordLength=t.recordWordLength??n,this.sourceRecords){if(!Number.isSafeInteger(this.recordWordLength)||this.recordWordLength<1)throw new Error(`${this.id} recordWordLength must be a positive integer`);const o=this.glyphRows.length*this.recordWordLength;if(this.sourceRecords.length<o||this.outputRecords.length<o)throw new Error(`${this.id} record buffers are smaller than the glyph record stream`);if(this.sourceRecords.byteStride!==Uint32Array.BYTES_PER_ELEMENT||this.outputRecords.byteStride!==Uint32Array.BYTES_PER_ELEMENT)throw new Error(`${this.id} record buffers must be packed uint32 words`)}}getCommandNodes(t){const n=[];for(const c of[this.glyphRows,this.rowFlags,this.output,this.count,this.sourceRecords,this.outputRecords])if(c){if(c.buffer.graph!==t)throw new Error(`${this.id} views must belong to the target graph`);if(c.format!=="uint32")throw new Error(`${this.id} views must use uint32 format`)}if(this.glyphRows.length===0)return n.push(...te(t,this.id,this.count)),n;const o=B(t,`${this.id}-glyph-ids`,"uint32",this.glyphRows.length),r=B(t,`${this.id}-glyph-flags`,"uint32",this.glyphRows.length);return n.push(...Qt(t,this,o,r)),n.push(...new Tt({id:`${this.id}-compaction`,input:o,flags:r,output:this.output,count:this.count}).getCommandNodes(t)),this.sourceRecords&&this.outputRecords&&n.push(...Jt(t,this)),n}}function Jt(e,t){const n=[],o=t.sourceRecords,r=t.outputRecords,c=`${t.id}-gather-records`,d=o.byteOffset/Uint32Array.BYTES_PER_ELEMENT,a=r.byteOffset/Uint32Array.BYTES_PER_ELEMENT,s=t.output.byteOffset/Uint32Array.BYTES_PER_ELEMENT,u=t.count.byteOffset/Uint32Array.BYTES_PER_ELEMENT,i=t.output.byteStride/Uint32Array.BYTES_PER_ELEMENT,h=`
const GLYPH_COUNT: u32 = ${t.glyphRows.length}u;
const RECORD_WORD_LENGTH: u32 = ${t.recordWordLength}u;
const SOURCE_OFFSET: u32 = ${d}u;
const OUTPUT_OFFSET: u32 = ${a}u;
const SELECTED_OFFSET: u32 = ${s}u;
const SELECTED_STRIDE: u32 = ${i}u;
const COUNT_OFFSET: u32 = ${u}u;
@group(0) @binding(0) var<storage, read> sourceRecords: array<u32>;
@group(0) @binding(1) var<storage, read> selectedGlyphIds: array<u32>;
@group(0) @binding(2) var<storage, read> selectedCount: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputRecords: array<u32>;

@compute @workgroup_size(${$}) fn main(
  @builtin(global_invocation_id) globalId: vec3<u32>
) {
  let selectedIndex = globalId.x;
  if (selectedIndex >= GLYPH_COUNT || selectedIndex >= selectedCount[COUNT_OFFSET]) { return; }
  let sourceIndex = selectedGlyphIds[SELECTED_OFFSET + selectedIndex * SELECTED_STRIDE];
  for (var wordIndex = 0u; wordIndex < RECORD_WORD_LENGTH; wordIndex++) {
    outputRecords[OUTPUT_OFFSET + selectedIndex * RECORD_WORD_LENGTH + wordIndex] =
      sourceRecords[SOURCE_OFFSET + sourceIndex * RECORD_WORD_LENGTH + wordIndex];
  }
}`;return n.push(j({id:c,resources:[{buffer:o,usage:"storage-read"},{buffer:t.output,usage:"storage-read"},{buffer:t.count,usage:"storage-read"},{buffer:r,usage:"storage-write"}],compile:({device:l})=>{const g=new q(l,{id:c,source:h,shaderLayout:{bindings:[{name:"sourceRecords",type:"storage",group:0,location:0},{name:"selectedGlyphIds",type:"storage",group:0,location:1},{name:"selectedCount",type:"storage",group:0,location:2},{name:"outputRecords",type:"storage",group:0,location:3}]}});return{encode:({computePass:p,getBuffer:f})=>{g.dispatch(p,{bindings:{sourceRecords:f(o),selectedGlyphIds:f(t.output),selectedCount:f(t.count),outputRecords:f(r)},x:Math.ceil(t.glyphRows.length/$)})},destroy:()=>g.destroy()}}})),n}function Qt(e,t,n,o){const r=[],c=`${t.id}-visibility`,d=`
const GLYPH_COUNT: u32 = ${t.glyphRows.length}u;
const ROW_COUNT: u32 = ${t.rowFlags.length}u;
const GLYPH_ROW_OFFSET: u32 = ${S(t.glyphRows)}u;
const GLYPH_ROW_STRIDE: u32 = ${t.glyphRows.byteStride/Uint32Array.BYTES_PER_ELEMENT}u;
const ROW_FLAG_OFFSET: u32 = ${S(t.rowFlags)}u;
const ROW_FLAG_STRIDE: u32 = ${t.rowFlags.byteStride/Uint32Array.BYTES_PER_ELEMENT}u;
@group(0) @binding(0) var<storage, read> glyphRows: array<u32>;
@group(0) @binding(1) var<storage, read> rowFlags: array<u32>;
@group(0) @binding(2) var<storage, read_write> glyphIds: array<u32>;
@group(0) @binding(3) var<storage, read_write> glyphFlags: array<u32>;

@compute @workgroup_size(${$}) fn main(
  @builtin(global_invocation_id) globalId: vec3<u32>
) {
  let glyphIndex = globalId.x;
  if (glyphIndex >= GLYPH_COUNT) { return; }
  let rowIndex = glyphRows[GLYPH_ROW_OFFSET + glyphIndex * GLYPH_ROW_STRIDE];
  glyphIds[glyphIndex] = glyphIndex;
  glyphFlags[glyphIndex] = 0u;
  if (rowIndex < ROW_COUNT) {
    glyphFlags[glyphIndex] = rowFlags[ROW_FLAG_OFFSET + rowIndex * ROW_FLAG_STRIDE];
  }
}`;return r.push(j({id:c,resources:[{buffer:t.glyphRows,usage:"storage-read"},{buffer:t.rowFlags,usage:"storage-read"},{buffer:n,usage:"storage-write"},{buffer:o,usage:"storage-write"}],compile:({device:a})=>{const s=new q(a,{id:c,source:d,shaderLayout:{bindings:[{name:"glyphRows",type:"storage",group:0,location:0},{name:"rowFlags",type:"storage",group:0,location:1},{name:"glyphIds",type:"storage",group:0,location:2},{name:"glyphFlags",type:"storage",group:0,location:3}]}});return{encode:({computePass:u,getBuffer:i})=>{s.dispatch(u,{bindings:{glyphRows:L(t.glyphRows,i),rowFlags:L(t.rowFlags,i),glyphIds:L(n,i),glyphFlags:L(o,i)},x:Math.ceil(t.glyphRows.length/$)})},destroy:()=>s.destroy()}}})),r}function te(e,t,n){const o=[];return o.push(j({id:`${t}-clear-count`,resources:[{buffer:n,usage:"storage-write"}],compile:({device:r})=>{const c=new q(r,{id:`${t}-clear-count`,source:`const COUNT_OFFSET: u32 = ${S(n)}u;
@group(0) @binding(0) var<storage, read_write> count: array<u32>;
@compute @workgroup_size(1) fn main() { count[COUNT_OFFSET] = 0u; }`,shaderLayout:{bindings:[{name:"count",type:"storage",group:0,location:0}]}});return{encode:({computePass:d,getBuffer:a})=>{const s={count:L(n,a)};c.dispatch(d,{bindings:s,x:1})},destroy:()=>c.destroy()}}})),o}class ee extends Ft{static layerName="GPUCulledArrowTextLayer";culledDraw=null;setCulledDraw(t){this.culledDraw=t}getSelectionPreparation(){const t=this.getRendererOrNull();if(!t)return{source:null,status:"Preparing Arrow text renderer"};if(t.resolvedModel!=="storage-row-indexed")return{source:null,status:`GPU row-indexed text unavailable (resolved ${t.resolvedModel})`};const n=t.model,o=n.storageState.renderBatches[0];return o?n.storageState.renderBatches.length!==1?{source:null,status:"Multiple text batches are not supported by this example"}:{source:{glyphRecords:o.compactGlyphVertexData,glyphCount:o.glyphCount,recordWordLength:3},status:"Ready"}:{source:null,status:"Expanding Arrow glyph records on the GPU"}}drawTextRenderer(t,n){if(!this.culledDraw||t.resolvedModel!=="storage-row-indexed")return;const o=t.model;o.setAttributes({compactGlyphVertexData:this.culledDraw.selectedGlyphRecords}),o.setInstanceCount(0),pt.prototype.draw.call(o,n)&&this.culledDraw.drawCommands.draw(n,0)}}const rt={depthWriteEnabled:!1,blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"src-alpha",blendColorDstFactor:"one-minus-src-alpha",blendAlphaSrcFactor:"one",blendAlphaDstFactor:"one-minus-src-alpha"},ne=`
struct TraceSpan {
  start: f32,
  duration: f32,
  lane: u32,
  group: u32,
};

struct ViewUniforms { timeMin: f32, timeMax: f32, laneMin: f32, laneMax: f32 };
struct RenderUniforms { pickingActive: f32, opacity: f32, _padding: vec2<f32> };

@group(0) @binding(auto) var<storage, read> spans: array<TraceSpan>;
@group(0) @binding(auto) var<storage, read> visibleIds: array<u32>;
@group(0) @binding(auto) var<uniform> viewUniforms: ViewUniforms;
@group(0) @binding(auto) var<uniform> renderUniforms: RenderUniforms;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
  @location(1) @interpolate(flat) pickingColor: vec3<f32>,
};

fn getCorner(vertexIndex: u32) -> vec2<f32> {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 0.08), vec2<f32>(1.0, 0.08), vec2<f32>(0.0, 0.92),
    vec2<f32>(0.0, 0.92), vec2<f32>(1.0, 0.08), vec2<f32>(1.0, 0.92)
  );
  return corners[vertexIndex];
}

fn getGroupColor(group: u32) -> vec3<f32> {
  let colors = array<vec3<f32>, 3>(
    vec3<f32>(0.30, 0.78, 1.00),
    vec3<f32>(0.74, 0.46, 1.00),
    vec3<f32>(1.00, 0.63, 0.22)
  );
  return colors[min(group, 2u)];
}

fn encodePickingColor(rowIndex: u32) -> vec3<f32> {
  let colorIndex = rowIndex + 1u;
  return vec3<f32>(
    f32(colorIndex % 256u),
    f32((colorIndex / 256u) % 256u),
    f32((colorIndex / 65536u) % 256u)
  ) / 255.0;
}

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> VertexOutput {
  let rowIndex = visibleIds[instanceIndex];
  let span = spans[rowIndex];
  let corner = getCorner(vertexIndex);
  let worldPosition = vec2<f32>(
    span.start + span.duration * corner.x,
    f32(span.lane) + corner.y
  );
  let viewSize = max(
    vec2<f32>(viewUniforms.timeMax - viewUniforms.timeMin, viewUniforms.laneMax - viewUniforms.laneMin),
    vec2<f32>(0.0001)
  );
  let normalized = (worldPosition - vec2<f32>(viewUniforms.timeMin, viewUniforms.laneMin)) / viewSize;
  var output: VertexOutput;
  output.position = vec4<f32>(normalized.x * 2.0 - 1.0, 1.0 - normalized.y * 2.0, 0.0, 1.0);
  output.color = vec4<f32>(getGroupColor(span.group), 0.92);
  output.pickingColor = encodePickingColor(rowIndex);
  return output;
}

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  if (renderUniforms.pickingActive > 0.5) {
    return vec4<f32>(input.pickingColor, 1.0);
  }
  return vec4<f32>(input.color.rgb, input.color.a * renderUniforms.opacity);
}`;class oe extends Ut{static layerName="GPUCulledTraceLayer";static defaultProps={parameters:rt};getAttributeManager(){return null}setShaderModuleProps(){}initializeState({device:t}){if(t.type!=="webgpu")throw new Error("GPUCulledTraceLayer requires WebGPU");const n=t.createBuffer({id:`${this.id}-render-uniforms`,byteLength:16,usage:_.UNIFORM|_.COPY_DST}),o=new pt(t,{id:`${this.id}-model`,source:ne,topology:"triangle-list",isInstanced:!0,vertexCount:6,instanceCount:0,bufferLayout:[],bindings:{spans:this.props.spans,visibleIds:this.props.visibleIds,viewUniforms:this.props.viewUniforms,renderUniforms:n},parameters:rt});this.setState({model:o,renderUniforms:n})}getModels(){const t=this.state.model;return t?[t]:[]}draw({renderPass:t,shaderModuleProps:n}){const{model:o,renderUniforms:r}=this.state;!o||!r||(r.write(new Float32Array([n?.picking?.isActive??0,this.props.opacity??1,0,0])),o.setInstanceCount(0),o.draw(t)&&this.props.drawCommands.draw(t,0))}getPickingInfo({info:t}){return t}finalizeState(t){const n=this.state;n.model?.destroy(),n.renderUniforms?.destroy(),this.setState({model:null,renderUniforms:null}),super.finalizeState(t)}}const I=Uint32Array.BYTES_PER_ELEMENT,re=1;class se{id="gpu-trace-culling-effect";props={};useInPicking=!0;resources;device;count;compiled=null;textSelection=null;textLayer=null;labelStatus="Waiting for label layer";onStats;visibleBlocks=0;outsideBlocks=0;smallBlocks=0;visibleGlyphs=0;encodeTimeMilliseconds=0;frameIndex=0;statsReadPending=!1;isFinalized=!1;constructor(t,n,o={}){if(t.type!=="webgpu")throw new Error("GPUTraceCullingEffect requires WebGPU");this.device=t,this.count=n.count,this.onStats=o.onStats,this.resources={spans:t.createBuffer({id:"deck-gpu-trace-spans",data:n.spans,usage:_.STORAGE|_.COPY_DST}),visibleIds:t.createBuffer({id:"deck-gpu-trace-visible-ids",byteLength:n.count*I,usage:_.STORAGE|_.COPY_SRC}),rowFlags:t.createBuffer({id:"deck-gpu-trace-row-flags",byteLength:n.count*I,usage:_.STORAGE|_.COPY_SRC}),cullingCounts:t.createBuffer({id:"deck-gpu-trace-culling-counts",byteLength:I*2,usage:_.STORAGE|_.COPY_DST|_.COPY_SRC}),viewUniforms:t.createBuffer({id:"deck-gpu-trace-view-uniforms",byteLength:32,usage:_.UNIFORM|_.COPY_DST}),blockDrawCommands:new tt(t,{id:"deck-gpu-trace-block-draw",type:"draw",commands:[{vertexCount:6,instanceCount:0}]})},this.rebuildGraph()}setup(t){}setTextLayer(t){this.textLayer=t,this.labelStatus="Preparing Arrow text renderer",this.publishStats()}setLabelError(t){this.labelStatus=t instanceof Error?t.message:String(t),this.publishStats()}preRender(t){const n=t.viewports[0];if(!n)return;const o=n.unproject([0,0]),r=n.unproject([n.width,n.height]),c=Math.min(o[0],r[0]),d=Math.max(o[0],r[0]),a=Math.min(o[1],r[1]),s=Math.max(o[1],r[1]);this.resources.viewUniforms.write(new Float32Array([c,d,a,s,(d-c)/n.width,(s-a)/n.height,re,0]));const u=this.textLayer,i=u?.getSelectionPreparation(),h=i?.source??null;this.labelStatus=i?.status??this.labelStatus,h&&h.glyphRecords!==this.textSelection?.source.glyphRecords&&this.createTextSelection(h),u?.setCulledDraw(this.textSelection?{selectedGlyphRecords:this.textSelection.selectedGlyphRecords,drawCommands:this.textSelection.drawCommands}:null);const l=performance.now();this.resources.cullingCounts.write(new Uint32Array(2)),this.compiled?.encode(this.device.commandEncoder,{parameters:void 0}),this.encodeTimeMilliseconds=performance.now()-l,this.frameIndex++,this.frameIndex%30===0&&this.sampleStats()}cleanup(t){this.isFinalized||(this.isFinalized=!0,this.compiled?.destroy(),this.destroyTextSelection(),this.resources.blockDrawCommands.destroy(),this.resources.spans.destroy(),this.resources.visibleIds.destroy(),this.resources.rowFlags.destroy(),this.resources.cullingCounts.destroy(),this.resources.viewUniforms.destroy(),this.textLayer=null)}createTextSelection(t){this.destroyTextSelection();const n=t.recordWordLength*I;this.textSelection={source:t,selectedGlyphIds:this.device.createBuffer({id:"deck-gpu-trace-selected-glyph-ids",byteLength:Math.max(t.glyphCount*I,I),usage:_.STORAGE|_.COPY_SRC}),selectedGlyphRecords:this.device.createBuffer({id:"deck-gpu-trace-selected-glyph-records",byteLength:Math.max(t.glyphCount*n,n),usage:_.STORAGE|_.VERTEX|_.COPY_SRC}),drawCommands:new tt(this.device,{id:"deck-gpu-trace-label-draw",type:"draw",commands:[{vertexCount:6,instanceCount:0}]})},this.rebuildGraph()}rebuildGraph(){this.compiled?.destroy();const t=new $t(this.device,{id:"deck-gpu-trace-graph"}),n=O(t,"spans",this.resources.spans),o=O(t,"visible-ids",this.resources.visibleIds),r=O(t,"row-flags",this.resources.rowFlags),c=O(t,"culling-counts",this.resources.cullingCounts),d=O(t,"view-uniforms",this.resources.viewUniforms),a=O(t,"block-draw-commands",this.resources.blockDrawCommands.buffer),s=t.createTransientBuffer({id:"source-ids",byteLength:this.count*I,usage:_.STORAGE}),u=t.createDataView(s,{format:"uint32",length:this.count}),i=t.createDataView(r,{format:"uint32",length:this.count}),h=t.createDataView(o,{format:"uint32",length:this.count}),l=t.createDataView(a,{format:"uint32",length:1,byteOffset:this.resources.blockDrawCommands.getInstanceCountByteOffset(0)});if(ae(t,{count:this.count,spans:n,viewUniforms:d,sourceIds:u,rowFlags:i,cullingCounts:c}),t.add(new Tt({id:"visible-block-compaction",input:u,flags:i,output:h,count:l})),this.textSelection){const{source:g,selectedGlyphIds:p,selectedGlyphRecords:f,drawCommands:w}=this.textSelection,y=O(t,"glyph-records",g.glyphRecords),b=O(t,"selected-glyph-ids",p),T=O(t,"selected-glyph-records",f),m=O(t,"text-draw-commands",w.buffer),E=t.createDataView(y,{format:"uint32",length:g.glyphCount,byteOffset:I*2,byteStride:g.recordWordLength*I});t.add(new Zt({id:"visible-text-selection",glyphRows:E,rowFlags:i,output:t.createDataView(b,{format:"uint32",length:g.glyphCount}),count:t.createDataView(m,{format:"uint32",length:1,byteOffset:w.getInstanceCountByteOffset(0)}),sourceRecords:t.createDataView(y,{format:"uint32",length:g.glyphCount*g.recordWordLength}),outputRecords:t.createDataView(T,{format:"uint32",length:g.glyphCount*g.recordWordLength}),recordWordLength:g.recordWordLength}))}this.compiled=t.compile(),this.publishStats()}async sampleStats(){if(this.statsReadPending||this.isFinalized)return;this.statsReadPending=!0;const t=this.textSelection;try{const n=await this.resources.blockDrawCommands.buffer.readAsync(this.resources.blockDrawCommands.getInstanceCountByteOffset(0),I);if(this.isFinalized)return;this.visibleBlocks=new Uint32Array(n.buffer,n.byteOffset,1)[0];const o=await this.resources.cullingCounts.readAsync(0,I*2);if(this.isFinalized)return;const r=new Uint32Array(o.buffer,o.byteOffset,2);if(this.outsideBlocks=r[0],this.smallBlocks=r[1],t){const c=await t.drawCommands.buffer.readAsync(t.drawCommands.getInstanceCountByteOffset(0),I);this.textSelection===t&&(this.visibleGlyphs=new Uint32Array(c.buffer,c.byteOffset,1)[0])}this.isFinalized||this.publishStats()}catch{}finally{this.statsReadPending=!1}}publishStats(){const t=this.compiled?.stats;this.onStats?.({totalBlocks:this.count,visibleBlocks:this.visibleBlocks,outsideBlocks:this.outsideBlocks,smallBlocks:this.smallBlocks,totalGlyphs:this.textSelection?.source.glyphCount??0,visibleGlyphs:this.visibleGlyphs,encodeTimeMilliseconds:this.encodeTimeMilliseconds,graphNodeCount:t?.nodeOrder.length??0,logicalTransientBytes:t?.logicalTransientBytes??0,physicalTransientBytes:t?.physicalTransientBytes??0,transientReusePercentage:t?.reusePercentage??0,labelStatus:this.labelStatus})}destroyTextSelection(){this.textSelection&&(this.textSelection.selectedGlyphIds.destroy(),this.textSelection.selectedGlyphRecords.destroy(),this.textSelection.drawCommands.destroy(),this.textSelection=null)}}function O(e,t,n){return e.importBuffer({id:t,byteLength:n.byteLength,usage:n.usage},n)}function ae(e,t){const n=`
struct TraceSpan { start: f32, duration: f32, lane: u32, group: u32 };
struct ViewUniforms {
  timeMin: f32,
  timeMax: f32,
  laneMin: f32,
  laneMax: f32,
  timeUnitsPerPixel: f32,
  laneUnitsPerPixel: f32,
  minimumBlockPixels: f32,
  padding: f32
};
struct CullingCounts { outside: atomic<u32>, tooSmall: atomic<u32> };
const SPAN_COUNT: u32 = ${t.count}u;
@group(0) @binding(0) var<storage, read> spans: array<TraceSpan>;
@group(0) @binding(1) var<uniform> viewUniforms: ViewUniforms;
@group(0) @binding(2) var<storage, read_write> sourceIds: array<u32>;
@group(0) @binding(3) var<storage, read_write> rowFlags: array<u32>;
@group(0) @binding(4) var<storage, read_write> cullingCounts: CullingCounts;
@compute @workgroup_size(256) fn main(@builtin(global_invocation_id) globalId: vec3<u32>) {
  let rowIndex = globalId.x;
  if (rowIndex >= SPAN_COUNT) { return; }
  let span = spans[rowIndex];
  let timeVisible = span.start + span.duration >= viewUniforms.timeMin &&
    span.start <= viewUniforms.timeMax;
  let lane = f32(span.lane);
  let laneVisible = lane + 1.0 >= viewUniforms.laneMin && lane <= viewUniforms.laneMax;
  let largeEnough = span.duration >=
      viewUniforms.timeUnitsPerPixel * viewUniforms.minimumBlockPixels &&
    1.0 >= viewUniforms.laneUnitsPerPixel * viewUniforms.minimumBlockPixels;
  let insideView = timeVisible && laneVisible;
  if (!insideView) {
    atomicAdd(&cullingCounts.outside, 1u);
  } else if (!largeEnough) {
    atomicAdd(&cullingCounts.tooSmall, 1u);
  }
  sourceIds[rowIndex] = rowIndex;
  rowFlags[rowIndex] = select(0u, 1u, insideView && largeEnough);
}`;e.addComputePass({id:"trace-visibility",resources:[{buffer:t.spans,usage:"storage-read"},{buffer:t.viewUniforms,usage:"uniform"},{buffer:t.sourceIds,usage:"storage-write"},{buffer:t.rowFlags,usage:"storage-write"},{buffer:t.cullingCounts,usage:"storage-write"}],compile:({device:o})=>{const r=new vt(o,{id:"trace-visibility",source:n,shaderLayout:{bindings:[{name:"spans",type:"storage",group:0,location:0},{name:"viewUniforms",type:"uniform",group:0,location:1},{name:"sourceIds",type:"storage",group:0,location:2},{name:"rowFlags",type:"storage",group:0,location:3},{name:"cullingCounts",type:"storage",group:0,location:4}]}});return{encode:({computePass:c,getBuffer:d})=>{r.setBindings({spans:d(t.spans),viewUniforms:d(t.viewUniforms),sourceIds:d(t.sourceIds),rowFlags:d(t.rowFlags),cullingCounts:d(t.cullingCounts)}),r.dispatch(c,Math.ceil(t.count/256))},destroy:()=>r.destroy()}}})}const ie=8,ue=4,ce=1e3,le=25e4,k=["compute","network","storage"],bt=16,_t=4,z=4,K=bt*_t,P=K*z,x=ie,R=ue,st=9,at=8,de=4,ge=256,it=6,he=256,Ct=128,fe=64*1024*1024,pe=4,ut=0,ct=1,me=1,we=8,ye=16,Ee=256,Te=512,xe=1024,be=2048,_e=1,Ce=.25,D=4294967295,Ie=Math.ceil(le/P),X=ce/Ie,Re=73,Se=.9,Ae=24,Oe=8,lt=6,Ue=4093,ve=120,Ne=180;function Pe(e){if(!Number.isSafeInteger(e)||e<0||e>4294967295)throw new RangeError("Trace span count must be a nonnegative uint32");return Math.max(Math.ceil(e/P),1)*X}function Me(e,t=4294967295,n){if(!Number.isSafeInteger(e)||e<0||e>4294967295)throw new RangeError("Trace span count must be a nonnegative uint32");if(!Number.isSafeInteger(t)||t<0||t>4294967295)throw new RangeError("Trace dependency count must be a nonnegative uint32");const o=new Uint32Array(e*x),r=new Float32Array(o.buffer),c=[],d=Math.floor(e/k.length),a=e%k.length;let s=0;for(const[C,A]of k.entries()){const U=d+ +(C<a);c.push({name:A,groupIndex:C,count:U,firstSpanIndex:s,data:o.subarray(s*x,(s+U)*x)}),s+=U}const u=$e(o,r,c,e),i=Ve(o,e,t),h=i.dependencies.length/R,{spanBatches:l,spanBatchIndex:g}=Le(o,c),p=De(l),f=new Uint32Array(e),w=new Uint32Array(e),{dependencyBatches:y,dependencyBatchIndex:b}=Fe(o,i.dependencies,i.parentSpans,Ct,new Float32Array(f.buffer),new Float32Array(w.buffer)),T=Ge(i.dependencies,y,fe),m=Ye(i.dependencies,e,f,w);return{spans:o,groups:c,spanBatches:l,spanBatchIndex:g,temporalIndex:p,dependencies:i.dependencies,dependencyBatches:y,dependencyChunks:T,dependencyBatchIndex:b,parentSpans:i.parentSpans,outgoing:m.outgoing,incoming:m.incoming,duration:Math.max(Pe(e),u),spanCount:e,dependencyCount:h,processCount:bt,threadCount:K}}function Fe(e,t,n,o,r,c){if(!Number.isSafeInteger(o)||o<1)throw new RangeError("Trace dependency batch capacity must be a positive safe integer");const d=e.length/x,a=t.length/R,s=new Float32Array(e.buffer,e.byteOffset,e.length);if(r.length<d||c.length<d)throw new RangeError("Trace dependency scratch storage is smaller than the span count");for(let l=0;l<d;l++){const g=l*x,p=s[g],f=p+s[g+1],w=n[l];r[l]=w===D?p:Math.min(p,r[w]),c[l]=w===D?f:Math.max(f,c[w])}const u=[];for(let l=0;l<a;l+=o){const g=Math.min(o,a-l);let p=Number.POSITIVE_INFINITY,f=Number.NEGATIVE_INFINITY,w=0;for(let y=0;y<g;y++){const b=(l+y)*R,T=t[b],m=t[b+1];p=Math.min(p,r[T],r[m]),f=Math.max(f,c[T],c[m]),w|=1<<t[b+2]}u.push({batchIndex:u.length,count:g,firstDependencyIndex:l,timeMin:p,timeMax:f,familyMask:w})}const i=new Uint32Array(u.length*it),h=new Float32Array(i.buffer);for(const l of u){const g=l.batchIndex*it;i[g]=l.firstDependencyIndex,i[g+1]=l.count,h[g+2]=l.timeMin,h[g+3]=l.timeMax,i[g+4]=l.familyMask,i[g+5]=l.batchIndex}return{dependencyBatches:u,dependencyBatchIndex:i}}function Le(e,t,n=he){if(!Number.isSafeInteger(n)||n<1)throw new RangeError("Trace span batch capacity must be a positive safe integer");const o=new Float32Array(e.buffer,e.byteOffset,e.length),r=[];for(const a of t)for(let s=0;s<a.count;s+=n){const u=Math.min(n,a.count-s),i=a.firstSpanIndex+s;let h=Number.POSITIVE_INFINITY,l=Number.NEGATIVE_INFINITY,g=P,p=0,f=0;for(let w=0;w<u;w++){const y=(i+w)*x,b=o[y],T=o[y+1],m=b+T,E=e[y+2];h=Math.min(h,b),l=Math.max(l,m),g=Math.min(g,E),p=Math.max(p,E+1),f=Math.max(f,T)}r.push({batchIndex:r.length,groupIndex:a.groupIndex,name:a.name,count:u,firstSpanIndex:i,timeMin:h,timeMax:l,laneMin:g,laneMax:p,maximumDuration:f,data:e.subarray(i*x,(i+u)*x)})}const c=new Uint32Array(r.length*st),d=new Float32Array(c.buffer);for(const a of r){const s=a.batchIndex*st;c[s]=a.firstSpanIndex,c[s+1]=a.count,d[s+2]=a.timeMin,d[s+3]=a.timeMax,c[s+4]=a.laneMin,c[s+5]=a.laneMax,c[s+6]=a.groupIndex,c[s+7]=a.batchIndex,d[s+8]=a.maximumDuration}return{spanBatches:r,spanBatchIndex:c}}function De(e,t=de,n=ge){return ke(e,t,n)}function ke(e,t,n,o){if(!Number.isSafeInteger(t)||t<2)throw new RangeError("Trace temporal index fanout must be at least two");if(!Number.isSafeInteger(n)||n<t)throw new RangeError("Trace temporal index maximum batch count must cover one fanout");let r=e.map(u=>({timeMin:Math.fround(u.timeMin),timeMax:Math.fround(u.timeMax),maximumDuration:Math.fround(u.maximumDuration),groupIndex:u.groupIndex,firstBatchIndex:u.batchIndex,batchCount:1,laneMin:u.laneMin,laneMax:u.laneMax}));const c=[],d=[];for(;r.length>0;){const u=[];let i=0;for(;i<r.length;){const l=r[i];let g=1,p=l.batchCount;for(;i+g<r.length&&g<t;){const m=r[i+g];if(m.groupIndex!==l.groupIndex||Math.floor(m.firstBatchIndex/n)!==Math.floor(l.firstBatchIndex/n)||p+m.batchCount>n)break;p+=m.batchCount,g++}let f=l.timeMin,w=l.timeMax,y=l.maximumDuration,b=l.laneMin,T=l.laneMax;for(let m=1;m<g;m++){const E=r[i+m];f=Math.min(f,E.timeMin),w=Math.max(w,E.timeMax),y=Math.max(y,E.maximumDuration),b=Math.min(b,E.laneMin),T=Math.max(T,E.laneMax)}u.push({timeMin:f,timeMax:w,maximumDuration:y,groupIndex:l.groupIndex,firstBatchIndex:l.firstBatchIndex,batchCount:p,laneMin:b,laneMax:T}),i+=g}if(u.length>=r.length)break;const h=c.length;c.push(...u),d.push({firstNodeIndex:h,nodeCount:u.length,maximumBatchCount:Math.max(...u.map(l=>l.batchCount)),averageTimeSpan:u.reduce((l,g)=>l+g.timeMax-g.timeMin,0)/u.length}),r=u}const a=new Uint32Array(c.length*at),s=new Float32Array(a.buffer);for(const[u,i]of c.entries()){const h=u*at;s[h]=Number.POSITIVE_INFINITY,s[h+1]=Number.NEGATIVE_INFINITY,s[h+2]=0,a[h+3]=i.groupIndex,a[h+4]=i.firstBatchIndex,a[h+5]=i.batchCount,a[h+6]=4294967295,a[h+7]=0}return{data:a,levels:d,partitionBatchCount:n,partitionCount:Math.ceil(e.length/n)}}function Ge(e,t,n){const o=R*Uint32Array.BYTES_PER_ELEMENT,r=Math.floor(n/o);if(r<Ct)throw new RangeError;const c=[];let d=0;for(;d<t.length;){const a=t[d];let s=0,u=0;for(;d+s<t.length;){const h=t[d+s];if(s>0&&u+h.count>r)break;u+=h.count,s++}const i=a.firstDependencyIndex;c.push({chunkIndex:c.length,firstDependencyIndex:i,dependencyCount:u,firstBatchIndex:d,batchCount:s,data:e.subarray(i*R,(i+u)*R)}),d+=s}return c}function Be(e){return Me(e).groups}function $e(e,t,n,o){let r=2654435769;const c=()=>(r^=r<<13,r^=r>>>17,r^=r<<5,(r>>>0)/4294967296),d=new Float64Array(P),a=new Uint32Array(n.length);let s=0;for(let u=0;u<o;u++){const i=Math.floor(u/P),h=(u+i*Re)%P,l=Math.floor(h/z),g=Math.floor(l/_t),p=Math.floor(i/Ae),f=h%z,w=(g+f)%n.length,y=p%Oe,b=y<lt?w:(w+y-lt+1)%n.length;let T=b;for(let V=0;V<n.length;V++){const W=(b+V)%n.length;if(a[W]<n[W].count){T=W;break}}const m=a[T]++,E=n[T].firstSpanIndex+m,C=E*x,A=(.02+c()*.04)*X,U=c(),F=c(),Rt=(u+1)%Ue===0?ve+F*Ne:U<.58?.04+F*.21:U<.89?.35+F*.85:U<.98?1.5+F*4:10+F*20,Z=d[h]+A,J=Rt*Se*X,Q=Z+J;d[h]=Q,s=Math.max(s,Q);const St=Math.floor(c()*pe),At=E%11===0?Ee:0,Ot=E%37===0?Te:0;t[C]=Z,t[C+1]=J,e[C+2]=h,e[C+3]=T,e[C+4]=g,e[C+5]=l,e[C+6]=E,e[C+7]=St|At|Ot}return s}function Ve(e,t,n){const o=t,r=Math.min(n,o),c=new Uint32Array(r*R),d=new Float32Array(e.buffer,e.byteOffset,e.length),a=new Uint32Array(K);a.fill(D);const s=new Uint32Array(t);s.fill(D);let u=0;for(let i=0;i<t;i++){const h=i*x,l=e[h+5],g=a[l];if(u<r&&i%5===0&&g!==D&&(H(c,e,u++,g,i,ut),s[i]=g,We(e,d,g,i)),u<r&&i>7&&i%29===0){const p=e[h+4];let f=i-7;for(;f>0&&e[f*x+4]===p;)f--;e[f*x+4]!==p&&(H(c,e,u++,f,i,ct),s[i]=f)}a[l]=i}for(let i=0;u<r;i++,u++){const h=1+i*73%(t-1),l=Math.min(h,P*2),g=1+i*17%l;let p=h-g;const f=h*x;let w=p*x;for(;p>0&&e[w+4]===e[f+4]&&e[w+5]!==e[f+5];)p--,w-=x;const y=e[w+5]===e[f+5]?ut:ct;H(c,e,u,p,h,y)}return{dependencies:c.subarray(0,u*R),parentSpans:s}}function We(e,t,n,o){const r=n*x,c=o*x,d=t[r],a=t[r+1],s=t[c],u=t[c+1];u<=_e&&s>=d&&s+u<=d+a&&(e[c+7]|=xe),Math.abs(a-u)<=Math.max(a,u)*Ce&&(e[r+7]|=be)}function H(e,t,n,o,r,c){const d=n*R;e[d]=o,e[d+1]=r,e[d+2]=c;const a=t[o*x+4],s=t[r*x+4];e[d+3]=me|a<<we|s<<ye}function Ye(e,t,n=new Uint32Array(t),o=new Uint32Array(t)){const r=e.length/R;if(n.length<t||o.length<t)throw new RangeError("Trace adjacency scratch storage is smaller than the span count");n.fill(0),o.fill(0);for(let a=0;a<r;a++){const s=a*R;n[e[s]]++,o[e[s+1]]++}const c=dt(n,r),d=dt(o,r);for(let a=0;a<r;a++){const s=a*R,u=e[s],i=e[s+1];c.neighbors[n[u]++]=i,d.neighbors[o[i]++]=u}return{outgoing:c,incoming:d}}function dt(e,t){let n=0;for(const s of e)n+=+(s>0);const o=new Uint32Array(n),r=new Uint32Array(n+1),c=new Uint32Array(t);let d=0,a=0;for(let s=0;s<e.length;s++){const u=e[s];u!==0&&(o[d]=s,r[d]=a,e[s]=a,a+=u,d++)}return r[n]=a,{nodes:o,offsets:r,neighbors:c}}function He(e){const t=Be(e),n=new Uint32Array(e*4),o=new Float32Array(e*2),r=new Float32Array(e*4),c=new Array(e),d=new Float32Array(n.buffer);let a=0;for(const s of t){const u=new Float32Array(s.data.buffer,s.data.byteOffset,s.data.length);for(let i=0;i<s.count;i++,a++){const h=i*x,l=a*4,g=u[h],p=u[h+1],f=s.data[h+2];d[l]=g,d[l+1]=p,n[l+2]=f,n[l+3]=s.groupIndex,o[a*2]=g,o[a*2+1]=f+.5,r[l]=0,r[l+1]=-.5,r[l+2]=p,r[l+3]=1,c[a]=Xe(s.name,a)}}return{count:e,spans:n,names:c,textTable:new Yt({positions:nt(new ot,2,o),texts:Ht(c,new zt),clipRects:nt(new ot,4,r)})}}function ze(e,t){if(t<0||t>=e.count)return null;const n=t*4,o=new Float32Array(e.spans.buffer,e.spans.byteOffset,e.spans.length);return{name:e.names[t],group:k[e.spans[n+3]],start:o[n],duration:o[n+1],lane:e.spans[n+2]}}function Xe(e,t){return`${e} ${e==="compute"?"μtask":e==="network"?"café":"parse"}-${String(t).padStart(6,"0")}`}class qe{panelManager;traceData;statsElement=null;cullingStats;constructor(t,n){this.traceData=t,this.cullingStats=n,this.panelManager=new Vt({descriptionHtml:'<p style="margin:0;line-height:1.45">One WebGPU command graph culls trace blocks and row-indexed Arrow glyph records before deck.gl draws both layers indirectly.</p>',settingsPanel:()=>Wt({id:"gpu-culled-trace-culling",title:"Culling",html:"<div data-gpu-trace-culling-stats></div>",onRender:o=>(this.statsElement=o.querySelector("[data-gpu-trace-culling-stats]"),gt(this.statsElement,this.cullingStats),()=>{this.statsElement=null})})}),this.panelManager.setTableEntries([{id:"gpu-trace-text",label:"Trace text",kind:"source",table:t.textTable}])}mount(){this.panelManager.mount()}finalize(){this.panelManager.finalize()}updateCullingStats(t){this.cullingStats=t,gt(this.statsElement,t)}getTooltip(t){const n=ze(this.traceData,t.index);return n?{html:`<div><strong>${It(n.name)}</strong></div>
        <div>group: ${n.group}</div>
        <div>start: ${n.start.toFixed(3)}</div>
        <div>duration: ${n.duration.toFixed(3)}</div>
        <div>lane: ${n.lane}</div>`}:null}}function gt(e,t){if(!e)return;const n=t.totalGlyphs?`${M(t.visibleGlyphs)} / ${M(t.totalGlyphs)}`:It(t.labelStatus);e.innerHTML=`<div style="display:grid;grid-template-columns:1fr auto;gap:5px 16px;font:12px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums">
    <span>Visible blocks</span><strong>${M(t.visibleBlocks)} / ${M(t.totalBlocks)}</strong>
    <span>Outside view</span><strong>${M(t.outsideBlocks)}</strong>
    <span>Too small (&lt;1 px)</span><strong>${M(t.smallBlocks)}</strong>
    <span>Visible glyphs</span><strong>${n}</strong>
    <span>Graph nodes</span><strong>${t.graphNodeCount}</strong>
    <span>CPU graph encode</span><strong>${t.encodeTimeMilliseconds.toFixed(2)} ms</strong>
    <span>Logical scratch</span><strong>${ht(t.logicalTransientBytes)}</strong>
    <span>Physical scratch</span><strong>${ht(t.physicalTransientBytes)}</strong>
    <span>Transient reuse</span><strong>${t.transientReusePercentage.toFixed(0)}%</strong>
  </div>`}function It(e){return e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"})[t])}function M(e){return new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1}).format(e)}function ht(e){return e<1024?`${e} B`:e<1024*1024?`${(e/1024).toFixed(1)} KiB`:`${(e/1024/1024).toFixed(1)} MiB`}const je=25e3,Ke=72;let ft;function Ze(e,t={}){const n=He(je);let o=null,r=0,c=0,d=!0,a={target:[150,Ke/2,0],zoom:0},s={totalBlocks:n.count,visibleBlocks:0,outsideBlocks:0,smallBlocks:0,totalGlyphs:0,visibleGlyphs:0,encodeTimeMilliseconds:0,graphNodeCount:0,logicalTransientBytes:0,physicalTransientBytes:0,transientReusePercentage:0,labelStatus:"Waiting for label layer"};const u=new qe(n,s);u.mount();let i;i=new Nt({parent:e,...Pt({...t,deviceType:"webgpu"}),views:new Mt({id:"main"}),viewState:a,controller:{dragPan:!0,scrollZoom:{smooth:!0,speed:.02},doubleClickZoom:!0,touchZoom:!0},layers:[],effects:[],getTooltip:l=>u.getTooltip(l),onViewStateChange:({viewState:l})=>{a=l,d=!1,i.setProps({viewState:a})},onLoad:({deck:l,device:g})=>{if(g.type!=="webgpu")throw new Error("GPU-culled deck trace requires WebGPU");o=new se(g,n,{onStats:w=>{s=w,u.updateCullingStats(w)}});const p=o.resources,f=new ee({id:"gpu-culled-trace-labels",data:n.textTable,pickable:!0,fontAtlas:Je(),model:"storage-row-indexed",positions:"positions",texts:"texts",clipRects:"clipRects",angles:null,sizes:null,pixelOffsets:null,textAnchors:null,alignmentBaselines:null,color:[245,248,255,255],size:24,pixelOffset:[2,0],textAnchor:"start",alignmentBaseline:"center",contentAlignHorizontal:"start",contentAlignVertical:"none",contentCutoffPixels:[0,0],onDataError:w=>o?.setLabelError(w)});o.setTextLayer(f),l.setProps({effects:[o],layers:[new oe({id:"gpu-culled-trace-blocks",data:[],pickable:!0,spans:p.spans,visibleIds:p.visibleIds,viewUniforms:p.viewUniforms,drawCommands:p.blockDrawCommands}),f]})},onFinalize:()=>{cancelAnimationFrame(r),u.finalize()}});const h=l=>{const g=o&&s.totalGlyphs===0;o&&(d||g)&&l-c>=1e3/30&&(c=l,d&&(a={...a,target:[150+l*.025%1e3,a.target[1],0]},i.setProps({viewState:a})),i.redraw("trace animation")),r=requestAnimationFrame(h)};return r=requestAnimationFrame(h),i}function Je(){return ft??=Lt({characterSet:" abcdefghijklmnopqrstuvwxyz0123456789-μé",fontFamily:"Monaco, Menlo, monospace",fontWeight:"600",fontSize:48,buffer:5,radius:10}),ft}Ze(void 0,{deviceType:"webgpu"});
