import{D as e,E as t,i as n,r,t as i}from"./deck-example-device-DabWDrY5.js";import{t as a}from"./orthographic-view-DAgCORiD.js";import{n as o,t as s}from"./arrow-text-layer-DSchShmp.js";import{p as c}from"./render-pipeline-BhEEdgWm.js";import{t as l}from"./draw-command-buffer-CGchvcAb.js";import{C as u,_ as d,a as f,c as p,d as m,f as h,i as g,m as _,n as v,o as y,p as b,t as x,u as S,x as C,y as w}from"./gpu-scan-8Guxel5o.js";import{h as T}from"./webgpu-MQbWiWJf.js";import{i as E,t as D}from"./arrow-example-panels-BL0fHQbP.js";import{t as O}from"./arrow-shader-layout-CI0e2Z90.js";import{Zt as k,jn as ee,r as te,u as ne}from"./recordbatch-Bq-8QsUM.js";var A=256,j=class{id;input;flags;output;count;constructor(e){if(this.id=e.id??`gpu-compaction`,this.input=e.input,this.flags=e.flags,this.output=e.output,this.count=e.count,F(this.input,`${this.id} input`),F(this.flags,`${this.id} flags`),F(this.output,`${this.id} output`),C(this.count,`${this.id} count`),this.flags.length!==this.input.length)throw Error(`${this.id} flags.length must equal input.length`);if(this.output.length<this.input.length)throw Error(`${this.id} output must contain at least input.length rows`);if(this.count.length<1)throw Error(`${this.id} count must contain one uint32 row`)}getCommandNodes(e){let t=[];return t.push(...re(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)),t}};function re(e,t,n){let r=[];for(let n of[...P(e.input),...P(e.flags),...P(e.output),e.count])if(n.buffer.graph!==t)throw Error(`${e.id} views must belong to the target graph`);if(e.input.length===0)return r.push(...ie(t,e.id,e.count)),r;let i=e.flags instanceof u?b(t,`${e.id}-offsets`,e.flags):_(t,`${e.id}-offsets`,`uint32`,e.flags.length),a=e.flags instanceof u?b(t,`${e.id}-flags`,e.flags):_(t,`${e.id}-flags`,`uint32`,e.flags.length);for(let[i,o]of P(e.flags).entries()){if(!o.length)continue;let s=P(a)[i],c=g(e.id,o.length,A,n);r.push(...N(t,{id:`${e.id}-normalize-${i}`,source:`
@group(0) @binding(0) var<storage, read> inputValues: array<u32>;
@group(0) @binding(1) var<storage, read_write> outputValues: array<u32>;
@compute @workgroup_size(${A}) fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${f(c,A)}
  if (index >= ${o.length}u) { return; }
  outputValues[${w(s)}u + index] = min(inputValues[${w(o)}u + index], 1u);
}`,resources:[{buffer:o,usage:`storage-read`},{buffer:s,usage:`storage-write`}],bindings:{inputValues:o,outputValues:s},dispatchLayout:c}))}let o=new x({id:`${e.id}-scan`,input:a,output:i});return r.push(...v(o,t,n)),r.push(...ae(t,e.id,e.input,e.flags,i,e.output,e.count,n)),r}function ie(e,t,n){return[h({command:`dispatch`,id:`${t}-clear-count`,source:`const COUNT_OFFSET: u32 = ${w(n)}u;
@group(0) @binding(0) var<storage, read_write> outputCount: array<u32>;
@compute @workgroup_size(1) fn main() { outputCount[COUNT_OFFSET] = 0u; }`,workgroups:[1,1,1],bindings:[{name:`outputCount`,buffer:n,usage:`storage-write`}]})]}function ae(e,t,n,r,i,a,o,s){let c=[],l=y(e,[n,r,i]),d=l.map(e=>e[0]),f=l.map(e=>e[1]),p=l.map(e=>e[2]),m=P(a),h=d.map((e,t)=>e.length>0?t:-1).filter(e=>e>=0),_=m.map((e,t)=>e.length>0?t:-1).filter(e=>e>=0),v=h[h.length-1],b=_[_.length-1],x=l.length>1||a instanceof u,S=0;for(let n=0;n<m.length;n++){let r=m[n],i=S+r.length;if(r.length>0)for(let a of h){let l=a===v&&n===b;c.push(...M(e,{id:x?`${t}-scatter-input-${a}-output-${n}`:`${t}-scatter`,input:d[a],flags:f[a],offsets:p[a],output:r,outputStart:S,outputEnd:i,count:l?o:void 0,dispatchLayout:g(`GPUCompaction`,d[a].length,A,s)}))}S=i}return c}function M(e,t){let n=[],r=t.count?`@group(0) @binding(4) var<storage, read_write> outputCount: array<u32>;`:``,i=t.count?`if (index == ELEMENT_COUNT - 1u) {
    outputCount[COUNT_OFFSET] = outputIndex + flag;
  }`:``,a=`
const ELEMENT_COUNT: u32 = ${t.input.length}u;
const INPUT_OFFSET: u32 = ${w(t.input)}u;
const FLAGS_OFFSET: u32 = ${w(t.flags)}u;
const OFFSETS_OFFSET: u32 = ${w(t.offsets)}u;
const OUTPUT_OFFSET: u32 = ${w(t.output)}u;
const OUTPUT_START: u32 = ${t.outputStart}u;
const OUTPUT_END: u32 = ${t.outputEnd}u;
${t.count?`const COUNT_OFFSET: u32 = ${w(t.count)}u;`:``}
@group(0) @binding(0) var<storage, read> inputValues: array<u32>;
@group(0) @binding(1) var<storage, read> flags: array<u32>;
@group(0) @binding(2) var<storage, read> offsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputValues: array<u32>;
${r}

@compute @workgroup_size(${A}) fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${f(t.dispatchLayout,A)}
  if (index >= ELEMENT_COUNT) { return; }
  let flag = min(flags[FLAGS_OFFSET + index], 1u);
  let outputIndex = offsets[OFFSETS_OFFSET + index];
  if (flag != 0u && outputIndex >= OUTPUT_START && outputIndex < OUTPUT_END) {
    outputValues[OUTPUT_OFFSET + outputIndex - OUTPUT_START] = inputValues[INPUT_OFFSET + index];
  }
  ${i}
}`;return n.push(...N(e,{id:t.id,source:a,resources:[{buffer:t.input,usage:`storage-read`},{buffer:t.flags,usage:`storage-read`},{buffer:t.offsets,usage:`storage-read`},{buffer:t.output,usage:`storage-write`},...t.count?[{buffer:t.count,usage:`storage-write`}]:[]],bindings:{inputValues:t.input,flags:t.flags,offsets:t.offsets,outputValues:t.output,...t.count?{outputCount:t.count}:{}},dispatchLayout:t.dispatchLayout})),n}function N(e,t){let n=[];return n.push(h({command:`dispatch`,id:t.id,workload:{operation:`GPUCompaction`,commandCount:1,maximumWorkgroupCount:t.dispatchLayout.x*t.dispatchLayout.y*t.dispatchLayout.z,maximumInvocationCount:t.dispatchLayout.x*t.dispatchLayout.y*t.dispatchLayout.z*A,readByteLength:t.resources.reduce((e,t)=>e+(t.usage===`storage-read`||t.usage===`storage-read-write`?t.buffer.length*t.buffer.rowByteLength:0),0),writeByteLength:t.resources.reduce((e,t)=>e+(t.usage===`storage-write`||t.usage===`storage-read-write`?t.buffer.length*t.buffer.rowByteLength:0),0)},source:t.source,workgroups:[t.dispatchLayout.x,t.dispatchLayout.y,t.dispatchLayout.z],bindings:m(t.bindings,t.resources)})),n}function P(e){return e instanceof u?e.data:[e]}function F(e,t){for(let n of P(e))C(n,t)}var I=256,oe=class{id;glyphRows;rowFlags;output;count;sourceRecords;outputRecords;recordWordLength;constructor(e){if(this.id=e.id??`gpu-text-selection`,this.glyphRows=e.glyphRows,this.rowFlags=e.rowFlags,this.output=e.output,this.count=e.count,this.sourceRecords=e.sourceRecords,this.outputRecords=e.outputRecords,this.output.length<this.glyphRows.length)throw Error(`${this.id} output must contain at least glyphRows.length rows`);if(this.count.length<1)throw Error(`${this.id} count must contain one uint32 row`);if(!!this.sourceRecords!=!!this.outputRecords)throw Error(`${this.id} sourceRecords and outputRecords must be supplied together`);let t=this.sourceRecords&&this.glyphRows.length>0?this.sourceRecords.length/this.glyphRows.length:0;if(this.recordWordLength=e.recordWordLength??t,this.sourceRecords){if(!Number.isSafeInteger(this.recordWordLength)||this.recordWordLength<1)throw Error(`${this.id} recordWordLength must be a positive integer`);let e=this.glyphRows.length*this.recordWordLength;if(this.sourceRecords.length<e||this.outputRecords.length<e)throw Error(`${this.id} record buffers are smaller than the glyph record stream`);if(this.sourceRecords.byteStride!==Uint32Array.BYTES_PER_ELEMENT||this.outputRecords.byteStride!==Uint32Array.BYTES_PER_ELEMENT)throw Error(`${this.id} record buffers must be packed uint32 words`)}}getCommandNodes(e){let t=[];for(let t of[this.glyphRows,this.rowFlags,this.output,this.count,this.sourceRecords,this.outputRecords])if(t){if(t.buffer.graph!==e)throw Error(`${this.id} views must belong to the target graph`);if(t.format!==`uint32`)throw Error(`${this.id} views must use uint32 format`)}if(this.glyphRows.length===0)return t.push(...le(e,this.id,this.count)),t;let n=_(e,`${this.id}-glyph-ids`,`uint32`,this.glyphRows.length),r=_(e,`${this.id}-glyph-flags`,`uint32`,this.glyphRows.length);return t.push(...ce(e,this,n,r)),t.push(...new j({id:`${this.id}-compaction`,input:n,flags:r,output:this.output,count:this.count}).getCommandNodes(e)),this.sourceRecords&&this.outputRecords&&t.push(...se(e,this)),t}};function se(e,t){let n=[],r=t.sourceRecords,i=t.outputRecords,a=`${t.id}-gather-records`,o=r.byteOffset/Uint32Array.BYTES_PER_ELEMENT,s=i.byteOffset/Uint32Array.BYTES_PER_ELEMENT,c=t.output.byteOffset/Uint32Array.BYTES_PER_ELEMENT,l=t.count.byteOffset/Uint32Array.BYTES_PER_ELEMENT,u=t.output.byteStride/Uint32Array.BYTES_PER_ELEMENT,d=`
const GLYPH_COUNT: u32 = ${t.glyphRows.length}u;
const RECORD_WORD_LENGTH: u32 = ${t.recordWordLength}u;
const SOURCE_OFFSET: u32 = ${o}u;
const OUTPUT_OFFSET: u32 = ${s}u;
const SELECTED_OFFSET: u32 = ${c}u;
const SELECTED_STRIDE: u32 = ${u}u;
const COUNT_OFFSET: u32 = ${l}u;
@group(0) @binding(0) var<storage, read> sourceRecords: array<u32>;
@group(0) @binding(1) var<storage, read> selectedGlyphIds: array<u32>;
@group(0) @binding(2) var<storage, read> selectedCount: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputRecords: array<u32>;

@compute @workgroup_size(${I}) fn main(
  @builtin(global_invocation_id) globalId: vec3<u32>
) {
  let selectedIndex = globalId.x;
  if (selectedIndex >= GLYPH_COUNT || selectedIndex >= selectedCount[COUNT_OFFSET]) { return; }
  let sourceIndex = selectedGlyphIds[SELECTED_OFFSET + selectedIndex * SELECTED_STRIDE];
  for (var wordIndex = 0u; wordIndex < RECORD_WORD_LENGTH; wordIndex++) {
    outputRecords[OUTPUT_OFFSET + selectedIndex * RECORD_WORD_LENGTH + wordIndex] =
      sourceRecords[SOURCE_OFFSET + sourceIndex * RECORD_WORD_LENGTH + wordIndex];
  }
}`;return n.push(S({id:a,resources:[{buffer:r,usage:`storage-read`},{buffer:t.output,usage:`storage-read`},{buffer:t.count,usage:`storage-read`},{buffer:i,usage:`storage-write`}],compile:({device:e})=>{let n=new T(e,{id:a,source:d,shaderLayout:{bindings:[{name:`sourceRecords`,type:`storage`,group:0,location:0},{name:`selectedGlyphIds`,type:`storage`,group:0,location:1},{name:`selectedCount`,type:`storage`,group:0,location:2},{name:`outputRecords`,type:`storage`,group:0,location:3}]}});return{encode:({computePass:e,getBuffer:a})=>{n.dispatch(e,{bindings:{sourceRecords:a(r),selectedGlyphIds:a(t.output),selectedCount:a(t.count),outputRecords:a(i)},x:Math.ceil(t.glyphRows.length/I)})},destroy:()=>n.destroy()}}})),n}function ce(e,t,n,r){let i=[],a=`${t.id}-visibility`,o=`
const GLYPH_COUNT: u32 = ${t.glyphRows.length}u;
const ROW_COUNT: u32 = ${t.rowFlags.length}u;
const GLYPH_ROW_OFFSET: u32 = ${w(t.glyphRows)}u;
const GLYPH_ROW_STRIDE: u32 = ${t.glyphRows.byteStride/Uint32Array.BYTES_PER_ELEMENT}u;
const ROW_FLAG_OFFSET: u32 = ${w(t.rowFlags)}u;
const ROW_FLAG_STRIDE: u32 = ${t.rowFlags.byteStride/Uint32Array.BYTES_PER_ELEMENT}u;
@group(0) @binding(0) var<storage, read> glyphRows: array<u32>;
@group(0) @binding(1) var<storage, read> rowFlags: array<u32>;
@group(0) @binding(2) var<storage, read_write> glyphIds: array<u32>;
@group(0) @binding(3) var<storage, read_write> glyphFlags: array<u32>;

@compute @workgroup_size(${I}) fn main(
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
}`;return i.push(S({id:a,resources:[{buffer:t.glyphRows,usage:`storage-read`},{buffer:t.rowFlags,usage:`storage-read`},{buffer:n,usage:`storage-write`},{buffer:r,usage:`storage-write`}],compile:({device:e})=>{let i=new T(e,{id:a,source:o,shaderLayout:{bindings:[{name:`glyphRows`,type:`storage`,group:0,location:0},{name:`rowFlags`,type:`storage`,group:0,location:1},{name:`glyphIds`,type:`storage`,group:0,location:2},{name:`glyphFlags`,type:`storage`,group:0,location:3}]}});return{encode:({computePass:e,getBuffer:a})=>{i.dispatch(e,{bindings:{glyphRows:d(t.glyphRows,a),rowFlags:d(t.rowFlags,a),glyphIds:d(n,a),glyphFlags:d(r,a)},x:Math.ceil(t.glyphRows.length/I)})},destroy:()=>i.destroy()}}})),i}function le(e,t,n){let r=[];return r.push(S({id:`${t}-clear-count`,resources:[{buffer:n,usage:`storage-write`}],compile:({device:e})=>{let r=new T(e,{id:`${t}-clear-count`,source:`const COUNT_OFFSET: u32 = ${w(n)}u;
@group(0) @binding(0) var<storage, read_write> count: array<u32>;
@compute @workgroup_size(1) fn main() { count[COUNT_OFFSET] = 0u; }`,shaderLayout:{bindings:[{name:`count`,type:`storage`,group:0,location:0}]}});return{encode:({computePass:e,getBuffer:t})=>{let i={count:d(n,t)};r.dispatch(e,{bindings:i,x:1})},destroy:()=>r.destroy()}}})),r}var ue=class extends s{static layerName=`GPUCulledArrowTextLayer`;culledDraw=null;setCulledDraw(e){this.culledDraw=e}getSelectionPreparation(){let e=this.getRendererOrNull();if(!e)return{source:null,status:`Preparing Arrow text renderer`};if(e.resolvedModel!==`storage-row-indexed`)return{source:null,status:`GPU row-indexed text unavailable (resolved ${e.resolvedModel})`};let t=e.model,n=t.storageState.renderBatches[0];return n?t.storageState.renderBatches.length===1?{source:{glyphRecords:n.compactGlyphVertexData,glyphCount:n.glyphCount,recordWordLength:3},status:`Ready`}:{source:null,status:`Multiple text batches are not supported by this example`}:{source:null,status:`Expanding Arrow glyph records on the GPU`}}drawTextRenderer(e,t,n){let{culledDraw:r}=this;if(!r||e.resolvedModel!==`storage-row-indexed`)return;let i=e.model;i.setAttributes({compactGlyphVertexData:r.selectedGlyphRecords});let a=n&&this.getModelDrawOptions(i,n);i.drawIndirect(t,r.drawCommands.buffer,0,a)}},L={depthWriteEnabled:!1,blend:!0,blendColorOperation:`add`,blendAlphaOperation:`add`,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,blendAlphaSrcFactor:`one`,blendAlphaDstFactor:`one-minus-src-alpha`},de=`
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
}`,fe=class extends n{static layerName=`GPUCulledTraceLayer`;static defaultProps={parameters:L};getAttributeManager(){return null}setShaderModuleProps(){}initializeState({device:t}){if(t.type!==`webgpu`)throw Error(`GPUCulledTraceLayer requires WebGPU`);let n=t.createBuffer({id:`${this.id}-render-uniforms`,byteLength:16,usage:c.UNIFORM|c.COPY_DST}),r=new e(t,{id:`${this.id}-model`,source:de,topology:`triangle-list`,isInstanced:!0,vertexCount:6,instanceCount:0,bufferLayout:[],bindings:{spans:this.props.spans,visibleIds:this.props.visibleIds,viewUniforms:this.props.viewUniforms,renderUniforms:n},parameters:L});this.setState({model:r,renderUniforms:n})}getModels(){let e=this.state.model;return e?[e]:[]}draw(e){let{renderPass:t,shaderModuleProps:n}=e,{model:r,renderUniforms:i}=this.state;if(!r||!i)return;i.write(new Float32Array([n?.picking?.isActive??0,this.props.opacity??1,0,0]));let{drawCommands:a}=this.props;r.drawIndirect(t,a.buffer,0,this.getModelDrawOptions(r,e))}getPickingInfo({info:e}){return e}finalizeState(e){let t=this.state;t.model?.destroy(),t.renderUniforms?.destroy(),this.setState({model:null,renderUniforms:null}),super.finalizeState(e)}},R=Uint32Array.BYTES_PER_ELEMENT,pe=1,me=class{id=`gpu-trace-culling-effect`;props={};useInPicking=!0;resources;device;count;compiled=null;textSelection=null;textLayer=null;labelStatus=`Waiting for label layer`;onStats;visibleBlocks=0;outsideBlocks=0;smallBlocks=0;visibleGlyphs=0;encodeTimeMilliseconds=0;frameIndex=0;statsReadPending=!1;isFinalized=!1;constructor(e,t,n={}){if(e.type!==`webgpu`)throw Error(`GPUTraceCullingEffect requires WebGPU`);this.device=e,this.count=t.count,this.onStats=n.onStats,this.resources={spans:e.createBuffer({id:`deck-gpu-trace-spans`,data:t.spans,usage:c.STORAGE|c.COPY_DST}),visibleIds:e.createBuffer({id:`deck-gpu-trace-visible-ids`,byteLength:t.count*R,usage:c.STORAGE|c.COPY_SRC}),rowFlags:e.createBuffer({id:`deck-gpu-trace-row-flags`,byteLength:t.count*R,usage:c.STORAGE|c.COPY_SRC}),cullingCounts:e.createBuffer({id:`deck-gpu-trace-culling-counts`,byteLength:R*2,usage:c.STORAGE|c.COPY_DST|c.COPY_SRC}),viewUniforms:e.createBuffer({id:`deck-gpu-trace-view-uniforms`,byteLength:32,usage:c.UNIFORM|c.COPY_DST}),blockDrawCommands:new l(e,{id:`deck-gpu-trace-block-draw`,type:`draw`,commands:[{vertexCount:6,instanceCount:0}]})},this.rebuildGraph()}setup(e){}setTextLayer(e){this.textLayer=e,this.labelStatus=`Preparing Arrow text renderer`,this.publishStats()}setLabelError(e){this.labelStatus=e instanceof Error?e.message:String(e),this.publishStats()}preRender(e){let t=e.viewports[0];if(!t)return;let n=t.unproject([0,0]),r=t.unproject([t.width,t.height]),i=Math.min(n[0],r[0]),a=Math.max(n[0],r[0]),o=Math.min(n[1],r[1]),s=Math.max(n[1],r[1]);this.resources.viewUniforms.write(new Float32Array([i,a,o,s,(a-i)/t.width,(s-o)/t.height,pe,0]));let c=this.textLayer,l=c?.getSelectionPreparation(),u=l?.source??null;this.labelStatus=l?.status??this.labelStatus,u&&u.glyphRecords!==this.textSelection?.source.glyphRecords&&this.createTextSelection(u),c?.setCulledDraw(this.textSelection?{selectedGlyphRecords:this.textSelection.selectedGlyphRecords,drawCommands:this.textSelection.drawCommands}:null);let d=performance.now();this.resources.cullingCounts.write(new Uint32Array(2)),this.compiled?.encode(this.device.commandEncoder,{parameters:void 0}),this.encodeTimeMilliseconds=performance.now()-d,this.frameIndex++,this.frameIndex%30==0&&this.sampleStats()}cleanup(e){this.isFinalized||(this.isFinalized=!0,this.compiled?.destroy(),this.destroyTextSelection(),this.resources.blockDrawCommands.destroy(),this.resources.spans.destroy(),this.resources.visibleIds.destroy(),this.resources.rowFlags.destroy(),this.resources.cullingCounts.destroy(),this.resources.viewUniforms.destroy(),this.textLayer=null)}createTextSelection(e){this.destroyTextSelection();let t=e.recordWordLength*R;this.textSelection={source:e,selectedGlyphIds:this.device.createBuffer({id:`deck-gpu-trace-selected-glyph-ids`,byteLength:Math.max(e.glyphCount*R,R),usage:c.STORAGE|c.COPY_SRC}),selectedGlyphRecords:this.device.createBuffer({id:`deck-gpu-trace-selected-glyph-records`,byteLength:Math.max(e.glyphCount*t,t),usage:c.STORAGE|c.VERTEX|c.COPY_SRC}),drawCommands:new l(this.device,{id:`deck-gpu-trace-label-draw`,type:`draw`,commands:[{vertexCount:6,instanceCount:0}]})},this.rebuildGraph()}rebuildGraph(){this.compiled?.destroy();let e=new p(this.device,{id:`deck-gpu-trace-graph`}),t=z(e,`spans`,this.resources.spans),n=z(e,`visible-ids`,this.resources.visibleIds),r=z(e,`row-flags`,this.resources.rowFlags),i=z(e,`culling-counts`,this.resources.cullingCounts),a=z(e,`view-uniforms`,this.resources.viewUniforms),o=z(e,`block-draw-commands`,this.resources.blockDrawCommands.buffer),s=e.createTransientBuffer({id:`source-ids`,byteLength:this.count*R,usage:c.STORAGE}),l=e.createDataView(s,{format:`uint32`,length:this.count}),u=e.createDataView(r,{format:`uint32`,length:this.count}),d=e.createDataView(n,{format:`uint32`,length:this.count}),f=e.createDataView(o,{format:`uint32`,length:1,byteOffset:this.resources.blockDrawCommands.getInstanceCountByteOffset(0)});if(he(e,{count:this.count,spans:t,viewUniforms:a,sourceIds:l,rowFlags:u,cullingCounts:i}),e.add(new j({id:`visible-block-compaction`,input:l,flags:u,output:d,count:f})),this.textSelection){let{source:t,selectedGlyphIds:n,selectedGlyphRecords:r,drawCommands:i}=this.textSelection,a=z(e,`glyph-records`,t.glyphRecords),o=z(e,`selected-glyph-ids`,n),s=z(e,`selected-glyph-records`,r),c=z(e,`text-draw-commands`,i.buffer),l=e.createDataView(a,{format:`uint32`,length:t.glyphCount,byteOffset:R*2,byteStride:t.recordWordLength*R});e.add(new oe({id:`visible-text-selection`,glyphRows:l,rowFlags:u,output:e.createDataView(o,{format:`uint32`,length:t.glyphCount}),count:e.createDataView(c,{format:`uint32`,length:1,byteOffset:i.getInstanceCountByteOffset(0)}),sourceRecords:e.createDataView(a,{format:`uint32`,length:t.glyphCount*t.recordWordLength}),outputRecords:e.createDataView(s,{format:`uint32`,length:t.glyphCount*t.recordWordLength}),recordWordLength:t.recordWordLength}))}this.compiled=e.compile(),this.publishStats()}async sampleStats(){if(this.statsReadPending||this.isFinalized)return;this.statsReadPending=!0;let e=this.textSelection;try{let t=await this.resources.blockDrawCommands.buffer.readAsync(this.resources.blockDrawCommands.getInstanceCountByteOffset(0),R);if(this.isFinalized)return;this.visibleBlocks=new Uint32Array(t.buffer,t.byteOffset,1)[0];let n=await this.resources.cullingCounts.readAsync(0,R*2);if(this.isFinalized)return;let r=new Uint32Array(n.buffer,n.byteOffset,2);if(this.outsideBlocks=r[0],this.smallBlocks=r[1],e){let t=await e.drawCommands.buffer.readAsync(e.drawCommands.getInstanceCountByteOffset(0),R);this.textSelection===e&&(this.visibleGlyphs=new Uint32Array(t.buffer,t.byteOffset,1)[0])}this.isFinalized||this.publishStats()}catch{}finally{this.statsReadPending=!1}}publishStats(){let e=this.compiled?.stats;this.onStats?.({totalBlocks:this.count,visibleBlocks:this.visibleBlocks,outsideBlocks:this.outsideBlocks,smallBlocks:this.smallBlocks,totalGlyphs:this.textSelection?.source.glyphCount??0,visibleGlyphs:this.visibleGlyphs,encodeTimeMilliseconds:this.encodeTimeMilliseconds,graphNodeCount:e?.nodeOrder.length??0,logicalTransientBytes:e?.logicalTransientBytes??0,physicalTransientBytes:e?.physicalTransientBytes??0,transientReusePercentage:e?.reusePercentage??0,labelStatus:this.labelStatus})}destroyTextSelection(){this.textSelection&&=(this.textSelection.selectedGlyphIds.destroy(),this.textSelection.selectedGlyphRecords.destroy(),this.textSelection.drawCommands.destroy(),null)}};function z(e,t,n){return e.importBuffer({id:t,byteLength:n.byteLength,usage:n.usage},n)}function he(e,n){let r=`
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
const SPAN_COUNT: u32 = ${n.count}u;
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
}`;e.addComputePass({id:`trace-visibility`,resources:[{buffer:n.spans,usage:`storage-read`},{buffer:n.viewUniforms,usage:`uniform`},{buffer:n.sourceIds,usage:`storage-write`},{buffer:n.rowFlags,usage:`storage-write`},{buffer:n.cullingCounts,usage:`storage-write`}],compile:({device:e})=>{let i=new t(e,{id:`trace-visibility`,source:r,shaderLayout:{bindings:[{name:`spans`,type:`storage`,group:0,location:0},{name:`viewUniforms`,type:`uniform`,group:0,location:1},{name:`sourceIds`,type:`storage`,group:0,location:2},{name:`rowFlags`,type:`storage`,group:0,location:3},{name:`cullingCounts`,type:`storage`,group:0,location:4}]}});return{encode:({computePass:e,getBuffer:t})=>{i.setBindings({spans:t(n.spans),viewUniforms:t(n.viewUniforms),sourceIds:t(n.sourceIds),rowFlags:t(n.rowFlags),cullingCounts:t(n.cullingCounts)}),i.dispatch(e,Math.ceil(n.count/256))},destroy:()=>i.destroy()}}})}var ge=1e3,_e=25e4,B=[`compute`,`network`,`storage`],V=8,H=4,ve=67108864,ye=1024,be=2048,U=0xffffffff,W=ge/Math.ceil(_e/256),xe=73,G=.9,Se=24,Ce=8,K=6,we=30,Te=4093,Ee=120,De=180;Math.floor(we*G*W*100)/100;function Oe(e){if(!Number.isSafeInteger(e)||e<0||e>0xffffffff)throw RangeError(`Trace span count must be a nonnegative uint32`);return Math.max(Math.ceil(e/256),1)*W}function ke(e){return e>1?e:0}function Ae(e,t=0xffffffff,n){if(!Number.isSafeInteger(e)||e<0||e>0xffffffff)throw RangeError(`Trace span count must be a nonnegative uint32`);if(!Number.isSafeInteger(t)||t<0||t>0xffffffff)throw RangeError(`Trace dependency count must be a nonnegative uint32`);let r=new Uint32Array(e*V),i=new Float32Array(r.buffer),a=[],o=Math.floor(e/B.length),s=e%B.length,c=0;for(let[e,t]of B.entries()){let n=o+Number(e<s);a.push({name:t,groupIndex:e,count:n,firstSpanIndex:c,data:r.subarray(c*V,(c+n)*V)}),c+=n}let l=Le(r,i,a,e);n?.(`spans`);let u=Re(r,e,t);n?.(`dependencies`);let d=u.dependencies.length/H,{spanBatches:f,spanBatchIndex:p}=Me(r,a),m=Ne(f),h=new Uint32Array(e),g=new Uint32Array(e),{dependencyBatches:_,dependencyBatchIndex:v}=je(r,u.dependencies,u.parentSpans,128,new Float32Array(h.buffer),new Float32Array(g.buffer));n?.(`indexes`);let y=Fe(u.dependencies,_,ve),b=J(u.dependencies,e,h,g);n?.(`adjacency`);let x={spans:r,groups:a,spanBatches:f,spanBatchIndex:p,temporalIndex:m,dependencies:u.dependencies,dependencyBatches:_,dependencyChunks:y,dependencyBatchIndex:v,parentSpans:u.parentSpans,outgoing:b.outgoing,incoming:b.incoming,duration:Math.max(Oe(e),l),spanCount:e,dependencyCount:d,processCount:16,threadCount:64};return n?.(`complete`),x}function je(e,t,n,r,i,a){if(!Number.isSafeInteger(r)||r<1)throw RangeError(`Trace dependency batch capacity must be a positive safe integer`);let o=e.length/V,s=t.length/H,c=new Float32Array(e.buffer,e.byteOffset,e.length);if(i.length<o||a.length<o)throw RangeError(`Trace dependency scratch storage is smaller than the span count`);for(let e=0;e<o;e++){let t=e*V,r=c[t],o=r+c[t+1],s=n[e];i[e]=s===0xffffffff?r:Math.min(r,i[s]),a[e]=s===0xffffffff?o:Math.max(o,a[s])}let l=[];for(let e=0;e<s;e+=r){let n=Math.min(r,s-e),o=1/0,c=-1/0,u=0;for(let r=0;r<n;r++){let n=(e+r)*H,s=t[n],l=t[n+1];o=Math.min(o,i[s],i[l]),c=Math.max(c,a[s],a[l]),u|=1<<t[n+2]}l.push({batchIndex:l.length,count:n,firstDependencyIndex:e,timeMin:o,timeMax:c,familyMask:u})}let u=new Uint32Array(l.length*6),d=new Float32Array(u.buffer);for(let e of l){let t=e.batchIndex*6;u[t]=e.firstDependencyIndex,u[t+1]=e.count,d[t+2]=e.timeMin,d[t+3]=e.timeMax,u[t+4]=e.familyMask,u[t+5]=e.batchIndex}return{dependencyBatches:l,dependencyBatchIndex:u}}function Me(e,t,n=256){if(!Number.isSafeInteger(n)||n<1)throw RangeError(`Trace span batch capacity must be a positive safe integer`);let r=new Float32Array(e.buffer,e.byteOffset,e.length),i=[];for(let a of t)for(let t=0;t<a.count;t+=n){let o=Math.min(n,a.count-t),s=a.firstSpanIndex+t,c=1/0,l=-1/0,u=256,d=0,f=0;for(let t=0;t<o;t++){let n=(s+t)*V,i=r[n],a=r[n+1],o=i+a,p=e[n+2];c=Math.min(c,i),l=Math.max(l,o),u=Math.min(u,p),d=Math.max(d,p+1),f=Math.max(f,a)}i.push({batchIndex:i.length,groupIndex:a.groupIndex,name:a.name,count:o,firstSpanIndex:s,timeMin:c,timeMax:l,laneMin:u,laneMax:d,maximumDuration:f,data:e.subarray(s*V,(s+o)*V)})}let a=new Uint32Array(i.length*9),o=new Float32Array(a.buffer);for(let e of i){let t=e.batchIndex*9;a[t]=e.firstSpanIndex,a[t+1]=e.count,o[t+2]=e.timeMin,o[t+3]=e.timeMax,a[t+4]=e.laneMin,a[t+5]=e.laneMax,a[t+6]=e.groupIndex,a[t+7]=e.batchIndex,o[t+8]=e.maximumDuration}return{spanBatches:i,spanBatchIndex:a}}function Ne(e,t=4,n=256){return Pe(e,t,n,!1)}function Pe(e,t,n,r){if(!Number.isSafeInteger(t)||t<2)throw RangeError(`Trace temporal index fanout must be at least two`);if(!Number.isSafeInteger(n)||n<t)throw RangeError(`Trace temporal index maximum batch count must cover one fanout`);let i=e.map(e=>({timeMin:Math.fround(e.timeMin),timeMax:Math.fround(e.timeMax),maximumDuration:Math.fround(e.maximumDuration),groupIndex:e.groupIndex,firstBatchIndex:e.batchIndex,batchCount:1,laneMin:e.laneMin,laneMax:e.laneMax})),a=[],o=[];for(;i.length>0;){let e=[],r=0;for(;r<i.length;){let a=i[r],o=1,s=a.batchCount;for(;r+o<i.length&&o<t;){let e=i[r+o];if(e.groupIndex!==a.groupIndex||Math.floor(e.firstBatchIndex/n)!==Math.floor(a.firstBatchIndex/n)||s+e.batchCount>n)break;s+=e.batchCount,o++}let c=a.timeMin,l=a.timeMax,u=a.maximumDuration,d=a.laneMin,f=a.laneMax;for(let e=1;e<o;e++){let t=i[r+e];c=Math.min(c,t.timeMin),l=Math.max(l,t.timeMax),u=Math.max(u,t.maximumDuration),d=Math.min(d,t.laneMin),f=Math.max(f,t.laneMax)}e.push({timeMin:c,timeMax:l,maximumDuration:u,groupIndex:a.groupIndex,firstBatchIndex:a.firstBatchIndex,batchCount:s,laneMin:d,laneMax:f}),r+=o}if(e.length>=i.length)break;let s=a.length;a.push(...e),o.push({firstNodeIndex:s,nodeCount:e.length,maximumBatchCount:Math.max(...e.map(e=>e.batchCount)),averageTimeSpan:e.reduce((e,t)=>e+t.timeMax-t.timeMin,0)/e.length}),i=e}let s=new Uint32Array(a.length*8),c=new Float32Array(s.buffer);for(let[e,t]of a.entries()){let n=e*8;c[n]=r?t.timeMin:1/0,c[n+1]=r?t.timeMax:-1/0,c[n+2]=r?t.maximumDuration:0,s[n+3]=t.groupIndex,s[n+4]=t.firstBatchIndex,s[n+5]=t.batchCount,s[n+6]=r?t.laneMin:0xffffffff,s[n+7]=r?t.laneMax:0}return{data:s,levels:o,partitionBatchCount:n,partitionCount:Math.ceil(e.length/n)}}function Fe(e,t,n){let r=H*Uint32Array.BYTES_PER_ELEMENT,i=Math.floor(n/r);if(i<128)throw RangeError();let a=[],o=0;for(;o<t.length;){let n=t[o],r=0,s=0;for(;o+r<t.length;){let e=t[o+r];if(r>0&&s+e.count>i)break;s+=e.count,r++}let c=n.firstDependencyIndex;a.push({chunkIndex:a.length,firstDependencyIndex:c,dependencyCount:s,firstBatchIndex:o,batchCount:r,data:e.subarray(c*H,(c+s)*H)}),o+=r}return a}function Ie(e){return Ae(e).groups}function Le(e,t,n,r){let i=0x9e3779b9,a=()=>(i^=i<<13,i^=i>>>17,i^=i<<5,(i>>>0)/4294967296),o=new Float64Array(256),s=new Uint32Array(n.length),c=0;for(let i=0;i<r;i++){let r=Math.floor(i/256),l=(i+r*xe)%256,u=Math.floor(l/4),d=Math.floor(u/4),f=Math.floor(r/Se),p=(d+l%4)%n.length,m=f%Ce,h=m<K?p:(p+m-K+1)%n.length,g=h;for(let e=0;e<n.length;e++){let t=(h+e)%n.length;if(s[t]<n[t].count){g=t;break}}let _=s[g]++,v=n[g].firstSpanIndex+_,y=v*V,b=(.02+a()*.04)*W,x=a(),S=a(),C=(i+1)%Te===0?Ee+S*De:x<.58?.04+S*.21:x<.89?.35+S*.85:x<.98?1.5+S*4:10+S*20,w=o[l]+b,T=C*G*W,E=w+T;o[l]=E,c=Math.max(c,E);let D=Math.floor(a()*4),O=v%11==0?256:0,k=v%37==0?512:0;t[y]=w,t[y+1]=T,e[y+2]=l,e[y+3]=g,e[y+4]=d,e[y+5]=u,e[y+6]=v,e[y+7]=D|O|k}return c}function Re(e,t,n){let r=ke(t),i=Math.min(n,r),a=new Uint32Array(i*H),o=new Float32Array(e.buffer,e.byteOffset,e.length),s=new Uint32Array(64);s.fill(U);let c=new Uint32Array(t);c.fill(U);let l=0;for(let n=0;n<t;n++){let t=n*V,r=e[t+5],u=s[r];if(l<i&&n%5==0&&u!==0xffffffff&&(q(a,e,l++,u,n,0),c[n]=u,ze(e,o,u,n)),l<i&&n>7&&n%29==0){let r=e[t+4],i=n-7;for(;i>0&&e[i*V+4]===r;)i--;e[i*V+4]!==r&&(q(a,e,l++,i,n,1),c[n]=i)}s[r]=n}for(let n=0;l<i;n++,l++){let r=1+n*73%(t-1),i=Math.min(r,512),o=r-(1+n*17%i),s=r*V,c=o*V;for(;o>0&&e[c+4]===e[s+4]&&e[c+5]!==e[s+5];)o--,c-=V;let u=e[c+5]===e[s+5]?0:1;q(a,e,l,o,r,u)}return{dependencies:a.subarray(0,l*H),parentSpans:c}}function ze(e,t,n,r){let i=n*V,a=r*V,o=t[i],s=t[i+1],c=t[a],l=t[a+1];l<=1&&c>=o&&c+l<=o+s&&(e[a+7]|=ye),Math.abs(s-l)<=Math.max(s,l)*.25&&(e[i+7]|=be)}function q(e,t,n,r,i,a){let o=n*H;e[o]=r,e[o+1]=i,e[o+2]=a;let s=t[r*V+4],c=t[i*V+4];e[o+3]=1|s<<8|c<<16}function J(e,t,n=new Uint32Array(t),r=new Uint32Array(t)){let i=e.length/H;if(n.length<t||r.length<t)throw RangeError(`Trace adjacency scratch storage is smaller than the span count`);n.fill(0),r.fill(0);for(let t=0;t<i;t++){let i=t*H;n[e[i]]++,r[e[i+1]]++}let a=Y(n,i),o=Y(r,i);for(let t=0;t<i;t++){let i=t*H,s=e[i],c=e[i+1];a.neighbors[n[s]++]=c,o.neighbors[r[c]++]=s}return{outgoing:a,incoming:o}}function Y(e,t){let n=0;for(let t of e)n+=Number(t>0);let r=new Uint32Array(n),i=new Uint32Array(n+1),a=new Uint32Array(t),o=0,s=0;for(let t=0;t<e.length;t++){let n=e[t];n!==0&&(r[o]=t,i[o]=s,e[t]=s,s+=n,o++)}return i[n]=s,{nodes:r,offsets:i,neighbors:a}}function Be(e){let t=Ie(e),n=new Uint32Array(e*4),r=new Float32Array(e*2),i=new Float32Array(e*4),a=Array(e),o=new Float32Array(n.buffer),s=0;for(let e of t){let t=new Float32Array(e.data.buffer,e.data.byteOffset,e.data.length);for(let c=0;c<e.count;c++,s++){let l=c*V,u=s*4,d=t[l],f=t[l+1],p=e.data[l+2];o[u]=d,o[u+1]=f,n[u+2]=p,n[u+3]=e.groupIndex,r[s*2]=d,r[s*2+1]=p+.5,i[u]=0,i[u+1]=-.5,i[u+2]=f,i[u+3]=1,a[s]=He(e.name,s)}}return{count:e,spans:n,names:a,textTable:new te({positions:O(new k,2,r),texts:ne(a,new ee),clipRects:O(new k,4,i)})}}function Ve(e,t){if(t<0||t>=e.count)return null;let n=t*4,r=new Float32Array(e.spans.buffer,e.spans.byteOffset,e.spans.length);return{name:e.names[t],group:B[e.spans[n+3]],start:r[n],duration:r[n+1],lane:e.spans[n+2]}}function He(e,t){return`${e} ${e===`compute`?`μtask`:e===`network`?`café`:`parse`}-${String(t).padStart(6,`0`)}`}var Ue=class{panelManager;traceData;statsElement=null;cullingStats;constructor(e,t){this.traceData=e,this.cullingStats=t,this.panelManager=new D({descriptionHtml:`<p style="margin:0;line-height:1.45">One WebGPU command graph culls trace blocks and row-indexed Arrow glyph records before deck.gl draws both layers indirectly.</p>`,settingsPanel:()=>E({id:`gpu-culled-trace-culling`,title:`Culling`,html:`<div data-gpu-trace-culling-stats></div>`,onRender:e=>(this.statsElement=e.querySelector(`[data-gpu-trace-culling-stats]`),X(this.statsElement,this.cullingStats),()=>{this.statsElement=null})})}),this.panelManager.setTableEntries([{id:`gpu-trace-text`,label:`Trace text`,kind:`source`,table:e.textTable}])}mount(){this.panelManager.mount()}finalize(){this.panelManager.finalize()}updateCullingStats(e){this.cullingStats=e,X(this.statsElement,e)}getTooltip(e){let t=Ve(this.traceData,e.index);return t?{html:`<div><strong>${Z(t.name)}</strong></div>
        <div>group: ${t.group}</div>
        <div>start: ${t.start.toFixed(3)}</div>
        <div>duration: ${t.duration.toFixed(3)}</div>
        <div>lane: ${t.lane}</div>`}:null}};function X(e,t){if(!e)return;let n=t.totalGlyphs?`${Q(t.visibleGlyphs)} / ${Q(t.totalGlyphs)}`:Z(t.labelStatus);e.innerHTML=`<div style="display:grid;grid-template-columns:1fr auto;gap:5px 16px;font:12px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums">
    <span>Visible blocks</span><strong>${Q(t.visibleBlocks)} / ${Q(t.totalBlocks)}</strong>
    <span>Outside view</span><strong>${Q(t.outsideBlocks)}</strong>
    <span>Too small (&lt;1 px)</span><strong>${Q(t.smallBlocks)}</strong>
    <span>Visible glyphs</span><strong>${n}</strong>
    <span>Graph nodes</span><strong>${t.graphNodeCount}</strong>
    <span>CPU graph encode</span><strong>${t.encodeTimeMilliseconds.toFixed(2)} ms</strong>
    <span>Logical scratch</span><strong>${$(t.logicalTransientBytes)}</strong>
    <span>Physical scratch</span><strong>${$(t.physicalTransientBytes)}</strong>
    <span>Transient reuse</span><strong>${t.transientReusePercentage.toFixed(0)}%</strong>
  </div>`}function Z(e){return e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#039;`})[e])}function Q(e){return new Intl.NumberFormat(`en-US`,{notation:`compact`,maximumFractionDigits:1}).format(e)}function $(e){return e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KiB`:`${(e/1024/1024).toFixed(1)} MiB`}var We=25e3,Ge=72,Ke;function qe(e,t={}){let n=Be(We),o=null,s=0,c=0,l=!0,u={target:[150,Ge/2,0],zoom:0},d={totalBlocks:n.count,visibleBlocks:0,outsideBlocks:0,smallBlocks:0,totalGlyphs:0,visibleGlyphs:0,encodeTimeMilliseconds:0,graphNodeCount:0,logicalTransientBytes:0,physicalTransientBytes:0,transientReusePercentage:0,labelStatus:`Waiting for label layer`},f=new Ue(n,d);f.mount();let p;p=new r({parent:e,...i({...t,deviceType:`webgpu`}),views:new a({id:`main`}),viewState:u,controller:{dragPan:!0,scrollZoom:{smooth:!0,speed:.02},doubleClickZoom:!0,touchZoom:!0},layers:[],effects:[],getTooltip:e=>f.getTooltip(e),onViewStateChange:({viewState:e})=>{u=e,l=!1,p.setProps({viewState:u})},onLoad:({deck:e,device:t})=>{if(t.type!==`webgpu`)throw Error(`GPU-culled deck trace requires WebGPU`);o=new me(t,n,{onStats:e=>{d=e,f.updateCullingStats(e)}});let r=o.resources,i=new ue({id:`gpu-culled-trace-labels`,data:n.textTable,pickable:!0,fontAtlas:Je(),model:`storage-row-indexed`,positions:`positions`,texts:`texts`,clipRects:`clipRects`,angles:null,sizes:null,pixelOffsets:null,textAnchors:null,alignmentBaselines:null,color:[245,248,255,255],size:24,pixelOffset:[2,0],textAnchor:`start`,alignmentBaseline:`center`,contentAlignHorizontal:`start`,contentAlignVertical:`none`,contentCutoffPixels:[0,0],onDataError:e=>o?.setLabelError(e)});o.setTextLayer(i),e.setProps({effects:[o],layers:[new fe({id:`gpu-culled-trace-blocks`,data:[],pickable:!0,spans:r.spans,visibleIds:r.visibleIds,viewUniforms:r.viewUniforms,drawCommands:r.blockDrawCommands}),i]})},onFinalize:()=>{cancelAnimationFrame(s),f.finalize()}});let m=e=>{let t=o&&d.totalGlyphs===0;o&&(l||t)&&e-c>=1e3/30&&(c=e,l&&(u={...u,target:[150+e*.025%1e3,u.target[1],0]},p.setProps({viewState:u})),p.redraw(`trace animation`)),s=requestAnimationFrame(m)};return s=requestAnimationFrame(m),p}function Je(){return Ke??=o({characterSet:` abcdefghijklmnopqrstuvwxyz0123456789-μé`,fontFamily:`Monaco, Menlo, monospace`,fontWeight:`600`,fontSize:48,buffer:5,radius:10})}qe(void 0,{deviceType:`webgpu`});