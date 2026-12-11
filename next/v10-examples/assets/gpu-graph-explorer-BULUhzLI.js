import{C as e,D as t,E as n,S as r,i,r as a,t as o}from"./deck-example-device-DabWDrY5.js";import{p as s}from"./render-pipeline-BhEEdgWm.js";import{t as c}from"./orthographic-view-DAgCORiD.js";import{a as l,c as u,f as d,i as f,l as p,m,n as h,r as g,t as _,x as v,y}from"./gpu-scan-8Guxel5o.js";import{h as b,l as x,p as S}from"./expression-ByqPCrBS.js";import{n as C,r as w,t as T}from"./gpu-grid-index-BwpPzujo.js";function E(e){return g(e,{requiresSubgroupId:!0})}var D={depthWriteEnabled:!1,blend:!0,blendColorOperation:`add`,blendAlphaOperation:`add`,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,blendAlphaSrcFactor:`one`,blendAlphaDstFactor:`one-minus-src-alpha`},O=`
struct EdgeStyle {
  opacity: f32,
  _padding1: f32,
  _padding2: f32,
  _padding3: f32,
};

@group(0) @binding(auto) var<storage, read> positions: array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(auto) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(auto) var<storage, read> distances: array<u32>;
@group(0) @binding(auto) var<uniform> edgeStyle: EdgeStyle;

struct EdgeVertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
};

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> EdgeVertexOutput {
  let sourceVertex = sourceVertices[instanceIndex];
  let targetVertex = targetVertices[instanceIndex];
  let vertex = select(sourceVertex, targetVertex, vertexIndex != 0u);
  let position = positions[vertex];
  let sourceReached = distances[sourceVertex] != 0xffffffffu;
  let targetReached = distances[targetVertex] != 0xffffffffu;
  let isSelectedEdge = sourceReached && targetReached;

  geometry.worldPosition = vec3<f32>(position, 0.0);
  var output: EdgeVertexOutput;
  var clipPosition = project_position_to_clipspace(
    vec3<f32>(position, 0.0),
    vec3<f32>(0.0),
    vec3<f32>(0.0)
  );
  // Deck's OpenGL-style projection depth must be converted for WebGPU clipping.
  output.position = clipPosition;
  output.color = select(
    vec4<f32>(0.32, 0.51, 0.70, 0.20),
    vec4<f32>(0.95, 0.72, 0.32, 0.82),
    isSelectedEdge
  );
  return output;
}

@fragment fn fragmentMain(input: EdgeVertexOutput) -> @location(0) vec4<f32> {
  return vec4<f32>(input.color.rgb, input.color.a * edgeStyle.opacity);
}`,k=class extends i{static{this.layerName=`GPUGraphEdgeLayer`}static{this.defaultProps={parameters:D}}getAttributeManager(){return null}getNumInstances(){return this.props.edgeCount}initializeState({device:n}){if(n.type!==`webgpu`)throw Error(`GPUGraphEdgeLayer requires WebGPU`);let r=n.createBuffer({id:`${this.id}-style-uniforms`,byteLength:16,usage:s.UNIFORM|s.COPY_DST}),i=new t(n,{...this.getShaders({modules:[e],source:O}),id:`${this.id}-model`,topology:`line-list`,isInstanced:!0,vertexCount:2,instanceCount:this.props.edgeCount,bufferLayout:[],bindings:{positions:this.props.positions,sourceVertices:this.props.sourceVertices,targetVertices:this.props.targetVertices,distances:this.props.distances,edgeStyle:r},parameters:D});this.setState({model:i,styleUniforms:r})}updateState({props:e,oldProps:t}){let{model:n,styleUniforms:r}=this.state;n&&r&&((e.positions!==t.positions||e.sourceVertices!==t.sourceVertices||e.targetVertices!==t.targetVertices||e.distances!==t.distances)&&n.setBindings({positions:e.positions,sourceVertices:e.sourceVertices,targetVertices:e.targetVertices,distances:e.distances,edgeStyle:r}),n.setInstanceCount(e.edgeCount))}getModels(){let e=this.state.model;return e?[e]:[]}draw(e){let{renderPass:t}=e,{model:n,styleUniforms:r}=this.state;n&&r&&(r.write(new Float32Array([this.props.opacity??1,0,0,0])),n.setInstanceCount(this.props.edgeCount),n.draw(t,this.getModelDrawOptions(n,e)))}finalizeState(e){let t=this.state;t.model?.destroy(),t.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}},A=65536,j={depthWriteEnabled:!1,blend:!0,blendColorOperation:`add`,blendAlphaOperation:`add`,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,blendAlphaSrcFactor:`one`,blendAlphaDstFactor:`one-minus-src-alpha`},M=`
struct NodeStyle {
  radiusPixels: f32,
  opacity: f32,
  pickingActive: f32,
  vertexCount: f32,
  colorMode: u32,
  sizeMode: u32,
  pointMode: u32,
  _padding1: u32,
};

@group(0) @binding(auto) var<storage, read> importance: array<f32>;
@group(0) @binding(auto) var<storage, read> components: array<u32>;
@group(0) @binding(auto) var<storage, read> communities: array<u32>;
@group(0) @binding(auto) var<storage, read> degrees: array<u32>;
@group(0) @binding(auto) var<storage, read> distances: array<u32>;
@group(0) @binding(auto) var<storage, read> selectionMask: array<u32>;
@group(0) @binding(auto) var<uniform> nodeStyle: NodeStyle;

struct NodeVertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) corner: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) @interpolate(flat) pickingColor: vec3<f32>,
};

fn getNodeCorner(vertexIndex: u32) -> vec2<f32> {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  return corners[vertexIndex];
}

fn getGroupColor(group: u32) -> vec3<f32> {
  let colors = array<vec3<f32>, 7>(
    vec3<f32>(0.26, 0.79, 1.00),
    vec3<f32>(1.00, 0.58, 0.28),
    vec3<f32>(0.74, 0.48, 1.00),
    vec3<f32>(0.34, 0.92, 0.66),
    vec3<f32>(1.00, 0.41, 0.66),
    vec3<f32>(0.96, 0.86, 0.34),
    vec3<f32>(0.42, 0.62, 1.00)
  );
  return colors[group % 7u];
}

fn getNodeAnalyticColor(index: u32) -> vec3<f32> {
  if (nodeStyle.colorMode == 0u) {
    let label = communities[index];
    let communitySpan = max(u32(nodeStyle.vertexCount) / 4u, 1u);
    let visibleLabel = select(label, min(label / communitySpan, 3u),
      nodeStyle.pointMode != 0u && nodeStyle.vertexCount >= 16384.0);
    return getGroupColor(visibleLabel);
  }
  if (nodeStyle.colorMode == 1u) {
    return getGroupColor(components[index]);
  }
  if (nodeStyle.colorMode == 2u) {
    return mix(vec3<f32>(0.24, 0.49, 0.94), vec3<f32>(1.0, 0.42, 0.21),
      clamp(f32(degrees[index]) / 12.0, 0.0, 1.0));
  }
  if (nodeStyle.colorMode == 3u) {
    return mix(vec3<f32>(0.35, 0.26, 0.82), vec3<f32>(1.0, 0.79, 0.28),
      clamp(importance[index] * nodeStyle.vertexCount / 3.0, 0.0, 1.0));
  }
  let distanceValue = distances[index];
  if (distanceValue == 0xffffffffu) {
    return vec3<f32>(0.26, 0.31, 0.43);
  }
  return mix(vec3<f32>(1.0, 0.80, 0.31), vec3<f32>(0.25, 0.70, 1.0),
    clamp(f32(distanceValue) / 6.0, 0.0, 1.0));
}

fn encodeNodePickingColor(vertex: u32) -> vec3<f32> {
  let index = vertex + 1u;
  return vec3<f32>(
    f32(index % 256u),
    f32((index / 256u) % 256u),
    f32((index / 65536u) % 256u)
  ) / 255.0;
}

@vertex fn vertexMain(
  @location(0) nodePosition: vec2<f32>,
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> NodeVertexOutput {
  let corner = select(getNodeCorner(vertexIndex), vec2<f32>(0.0), nodeStyle.pointMode != 0u);
  let pickingColor = encodeNodePickingColor(instanceIndex);
  let inNeighborhood = selectionMask[instanceIndex] != 0u;
  let reached = distances[instanceIndex] != 0xffffffffu;
  let rank = max(importance[instanceIndex] * nodeStyle.vertexCount, 0.0);
  let degreeScale = sqrt(max(f32(degrees[instanceIndex]), 1.0));
  let rankScale = clamp(sqrt(rank), 0.65, 2.3);
  let metricScale = select(rankScale, clamp(degreeScale * 0.48, 0.65, 2.4),
    nodeStyle.sizeMode == 1u);
  var radius = nodeStyle.radiusPixels * select(metricScale, 1.0, nodeStyle.sizeMode == 2u);

  let highlightedColor = picking_normalizeColor(picking.highlightedObjectColor);
  let highlighted = picking.isHighlightActive > 0.5 &&
    distance(pickingColor, highlightedColor) < 0.00001;
  let selected = reached && distances[instanceIndex] == 0u;
  if (selected || highlighted) { radius *= 1.45; }

  geometry.worldPosition = vec3<f32>(nodePosition, 0.0);
  geometry.pickingColor = pickingColor;
  var clipPosition = project_position_to_clipspace(
    vec3<f32>(nodePosition, 0.0),
    vec3<f32>(0.0),
    vec3<f32>(0.0)
  );
  clipPosition = vec4<f32>(
    clipPosition.xy + project_pixel_size_to_clipspace(corner * radius),
    clipPosition.z,
    clipPosition.w
  );

  let analyticColor = getNodeAnalyticColor(instanceIndex);
  let accentColor = select(analyticColor, vec3<f32>(1.0, 0.84, 0.38), selected);
  let inactiveBrightness = select(0.40, 0.78, nodeStyle.pointMode != 0u);
  let brightness = select(inactiveBrightness, 1.0, inNeighborhood || selected || highlighted);

  var output: NodeVertexOutput;
  output.position = clipPosition;
  output.corner = corner;
  output.color = vec4<f32>(accentColor * brightness, 0.95);
  output.pickingColor = pickingColor;
  return output;
}

@fragment fn fragmentMain(input: NodeVertexOutput) -> @location(0) vec4<f32> {
  let radiusSquared = dot(input.corner, input.corner);
  if (radiusSquared > 1.0) { discard; }
  if (nodeStyle.pickingActive > 0.5) {
    return vec4<f32>(input.pickingColor, 1.0);
  }
  let coverage = 1.0 - smoothstep(0.48, 1.0, radiusSquared);
  return vec4<f32>(input.color.rgb, input.color.a * nodeStyle.opacity * coverage);
}`,N=class extends i{static{this.layerName=`GPUGraphNodeLayer`}static{this.defaultProps={parameters:j}}getAttributeManager(){return null}getNumInstances(){return this.props.vertexCount}initializeState({device:n}){if(n.type!==`webgpu`)throw Error(`GPUGraphNodeLayer requires WebGPU`);let i=n.createBuffer({id:`${this.id}-style-uniforms`,byteLength:32,usage:s.UNIFORM|s.COPY_DST}),a=this.props.pointMode??this.props.vertexCount>=A,o=new t(n,{...this.getShaders({modules:[e,r],source:M}),id:`${this.id}-model`,topology:a?`point-list`:`triangle-list`,isInstanced:!0,vertexCount:a?1:6,instanceCount:this.props.vertexCount,attributes:{nodePosition:this.props.positions},bufferLayout:[{name:`nodePosition`,format:`float32x2`,stepMode:`instance`}],bindings:{importance:this.props.importance,components:this.props.components,communities:this.props.communities,degrees:this.props.degrees,distances:this.props.distances,selectionMask:this.props.selectionMask,nodeStyle:i},parameters:j});this.setState({model:o,styleUniforms:i})}updateState({props:e,oldProps:t}){let{model:n,styleUniforms:r}=this.state;if(!n||!r)return;e.positions!==t.positions&&n.setAttributes({nodePosition:e.positions}),(e.importance!==t.importance||e.components!==t.components||e.communities!==t.communities||e.degrees!==t.degrees||e.distances!==t.distances||e.selectionMask!==t.selectionMask)&&n.setBindings({importance:e.importance,components:e.components,communities:e.communities,degrees:e.degrees,distances:e.distances,selectionMask:e.selectionMask,nodeStyle:r});let i=e.pointMode??e.vertexCount>=A;n.setTopology(i?`point-list`:`triangle-list`),n.setVertexCount(i?1:6),n.setInstanceCount(e.vertexCount)}getModels(){let e=this.state.model;return e?[e]:[]}draw(e){let{renderPass:t,shaderModuleProps:n}=e,{model:r,styleUniforms:i}=this.state;if(!r||!i)return;let a=new ArrayBuffer(32);new Float32Array(a,0,4).set([Math.max(1.4,Math.min(6,60/Math.sqrt(Math.max(this.props.vertexCount,1)))),this.props.opacity??1,+!!n?.picking?.isActive,this.props.vertexCount]),new Uint32Array(a,16,4).set([ee(this.props.colorMode??`community`),te(this.props.sizeMode??`pagerank`),Number(this.props.pointMode??this.props.vertexCount>=A),0]),i.write(new Uint8Array(a)),r.setInstanceCount(this.props.vertexCount),r.draw(t,this.getModelDrawOptions(r,e))}getPickingInfo({info:e}){return e}finalizeState(e){let t=this.state;t.model?.destroy(),t.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}};function ee(e){return[`community`,`component`,`degree`,`pagerank`,`distance`].indexOf(e)}function te(e){return[`pagerank`,`degree`,`uniform`].indexOf(e)}var ne=0xfffffffe,re=0xffffffff,P=4,ie=Object.freeze([]),ae=class{vertexCount;sourceVertices;targetVertices;edgeWeights;edgeIds;nodeAttributes;edgeAttributes;directed;constructor({vertexCount:e,sourceVertices:t,targetVertices:n,edgeWeights:r,edgeIds:i,nodeAttributes:a,edgeAttributes:o,directed:s=!0}){if(!Number.isSafeInteger(e)||e<0||e>ne)throw Error(`GPUGraphAlgorithmsData vertexCount must leave room for uint32 adjacency offsets`);if(F(t,`uint32`,`sourceVertices`),F(n,`uint32`,`targetVertices`),oe(t,n,`targetVertices`),t.length>re)throw Error(`GPUGraphAlgorithmsData edgeCount must fit in uint32`);if(r&&(F(r,`float32`,`edgeWeights`),oe(t,r,`edgeWeights`)),i&&(F(i,`uint32`,`edgeIds`),oe(t,i,`edgeIds`)),a&&a.numRows!==e)throw Error(`GPUGraphAlgorithmsData nodeAttributes must contain one row per vertex`);o&&se(o,t,n,r,i),this.vertexCount=e,this.sourceVertices=t,this.targetVertices=n,this.edgeWeights=r,this.edgeIds=i,this.nodeAttributes=a,this.edgeAttributes=o,this.directed=s}get edgeCount(){return this.sourceVertices.length}get sourceEdgeBatches(){return this.edgeAttributes?.batches??ie}};function F(e,t,n){if(e.format!==t||e.stride!==1||e.byteStride!==P||e.rowByteLength!==P||e.valueLength!==e.length||e.bufferLayout)throw Error(`GPUGraphAlgorithmsData ${n} must contain packed ${t} rows`);for(let r of e.data)if(r.format!==t||r.stride!==1||r.byteStride!==P||r.rowByteLength!==P||r.byteOffset%P!==0||r.valueLength!==r.length)throw Error(`GPUGraphAlgorithmsData ${n} must contain packed ${t} chunks`)}function oe(e,t,n){if(t.length!==e.length||t.data.length!==e.data.length||t.data.some((t,n)=>t.length!==e.data[n].length))throw Error(`GPUGraphAlgorithmsData ${n} must preserve source edge chunk topology`)}function se(e,t,n,r,i){if(e.numRows!==t.length)throw Error(`GPUGraphAlgorithmsData edgeAttributes must contain one row per edge`);if(e.batches.length!==t.data.length||e.batches.some((e,n)=>e.numRows!==t.data[n].length))throw Error(`GPUGraphAlgorithmsData edgeAttributes must preserve source edge batch topology`);let a={sourceVertices:t,targetVertices:n,...r?{edgeWeights:r}:{},...i?{edgeIds:i}:{}};for(let[t,n]of Object.entries(a))for(let r of new Set([t,n.name])){let t=e.gpuVectors[r];if(t&&(t.data.length!==n.data.length||t.data.some((e,t)=>e!==n.data[t])))throw Error(`GPUGraphAlgorithmsData edgeAttributes ${r} must preserve source edge data`)}}function I(e){return Object.entries(e).map(([e,t],n)=>`@group(0) @binding(${n}) var<storage, ${t.usage===`storage-read`?`read`:`read_write`}> ${e}: array<${t.atomic?`atomic<u32>`:t.view.format===`float32`?`f32`:`u32`}>;`).join(`
`)}function L(e){let{x:t,y:n,z:r}=e.dispatchLayout;return{command:`dispatch`,id:e.id,source:e.source,workgroups:[t,n,r],bindings:Object.entries(e.bindings).map(([e,{view:t,usage:n}])=>({name:e,buffer:t,usage:n}))}}function R(e){return d(L(e))}var z=256,ce=0xffffffff;function le(e,t,n){let r={sourceVertices:t.importGPUVector(`${e.id}-source-vertices`,e.graph.sourceVertices),targetVertices:t.importGPUVector(`${e.id}-target-vertices`,e.graph.targetVertices),...e.graph.edgeIds?{edgeIds:t.importGPUVector(`${e.id}-source-edge-ids`,e.graph.edgeIds)}:{},...e.graph.edgeWeights?{edgeWeights:t.importGPUVector(`${e.id}-source-edge-weights`,e.graph.edgeWeights)}:{}},i=t.importGPUVector(`${e.id}-invalid-edge-count`,e.invalidEdgeCount).data[0];de(t,{id:`${e.id}-forward`,vertexCount:e.graph.vertexCount,directed:e.graph.directed,reverse:!1,sources:r,adjacency:ue(t,`${e.id}-forward`,e.forward),invalidEdgeCount:i,maxComputeWorkgroupsPerDimension:n}),e.reverse&&de(t,{id:`${e.id}-reverse`,vertexCount:e.graph.vertexCount,directed:e.graph.directed,reverse:!0,sources:r,adjacency:ue(t,`${e.id}-reverse`,e.reverse),maxComputeWorkgroupsPerDimension:n})}function ue(e,t,n){return{offsets:e.importGPUVector(`${t}-offsets`,n.offsets).data[0],neighbors:e.importGPUVector(`${t}-neighbors`,n.neighbors).data[0],edgeIds:e.importGPUVector(`${t}-edge-ids`,n.edgeIds).data[0],...n.edgeWeights?{edgeWeights:e.importGPUVector(`${t}-edge-weights`,n.edgeWeights).data[0]}:{},count:e.importGPUVector(`${t}-count`,n.count).data[0],overflow:e.importGPUVector(`${t}-overflow`,n.overflow).data[0]}}function de(e,t){let n=m(e,`${t.id}-degrees`,`uint32`,t.vertexCount),r=m(e,`${t.id}-cursors`,`uint32`,t.vertexCount),i=m(e,`${t.id}-scanned-offsets`,`uint32`,t.vertexCount);fe(e,{id:`${t.id}-initialize`,degrees:n,cursors:r,invalidEdgeCount:t.invalidEdgeCount,dispatchLayout:_e(Math.max(t.vertexCount,1),t.maxComputeWorkgroupsPerDimension)});for(let[r,i]of t.sources.sourceVertices.data.entries())i.length>0&&pe(e,{id:`${t.id}-degrees-${r}`,sourceVertices:i,targetVertices:t.sources.targetVertices.data[r],degrees:n,invalidEdgeCount:t.invalidEdgeCount,vertexCount:t.vertexCount,directed:t.directed,reverse:t.reverse,dispatchLayout:_e(i.length,t.maxComputeWorkgroupsPerDimension)});let a=new _({id:`${t.id}-scan`,input:n,output:i});p(e,h(a,e,t.maxComputeWorkgroupsPerDimension)),me(e,{id:`${t.id}-finalize`,degrees:n,scannedOffsets:i,adjacency:t.adjacency,vertexCount:t.vertexCount,dispatchLayout:_e(Math.max(t.vertexCount,1),t.maxComputeWorkgroupsPerDimension)});let o=0;for(let[n,a]of t.sources.sourceVertices.data.entries()){if(a.length>0&&t.adjacency.neighbors.length>0){let s=t.sources.edgeWeights?.data[n],c=s?m(e,`${t.id}-slots-${n}`,`uint32`,a.length*(t.directed?1:2)):void 0,l=_e(a.length,t.maxComputeWorkgroupsPerDimension);he(e,{id:`${t.id}-scatter-${n}`,sourceVertices:a,targetVertices:t.sources.targetVertices.data[n],sourceEdgeIds:t.sources.edgeIds?.data[n],sourceBase:o,scannedOffsets:i,cursors:r,adjacency:t.adjacency,slots:c,vertexCount:t.vertexCount,directed:t.directed,reverse:t.reverse,dispatchLayout:l}),s&&c&&t.adjacency.edgeWeights&&ge(e,{id:`${t.id}-weights-${n}`,sourceWeights:s,outputWeights:t.adjacency.edgeWeights,slots:c,directed:t.directed,dispatchLayout:l})}o+=a.length}}function fe(e,t){let n=t.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${y(t.invalidEdgeCount)}u;
@group(0) @binding(2) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:``,r=t.invalidEdgeCount?`if (index == 0u) { atomicStore(&invalidEdges[INVALID_OFFSET], 0u); }`:``,i=`
const VERTEX_COUNT: u32 = ${t.degrees.length}u;
const DEGREES_OFFSET: u32 = ${y(t.degrees)}u;
const CURSORS_OFFSET: u32 = ${y(t.cursors)}u;
@group(0) @binding(0) var<storage, read_write> degrees: array<atomic<u32>>;
@group(0) @binding(1) var<storage, read_write> cursors: array<atomic<u32>>;
${n}

@compute @workgroup_size(${z})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${ve(t.dispatchLayout)}
  if (index < VERTEX_COUNT) {
    atomicStore(&degrees[DEGREES_OFFSET + index], 0u);
    atomicStore(&cursors[CURSORS_OFFSET + index], 0u);
  }
  ${r}
}`,a={degrees:{view:t.degrees,usage:`storage-write`},cursors:{view:t.cursors,usage:`storage-write`}};t.invalidEdgeCount&&(a.invalidEdges={view:t.invalidEdgeCount,usage:`storage-write`}),e.add(L({id:t.id,source:i,bindings:a,dispatchLayout:t.dispatchLayout}))}function pe(e,t){let n=t.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${y(t.invalidEdgeCount)}u;
@group(0) @binding(3) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:``,r=t.invalidEdgeCount?`atomicAdd(&invalidEdges[INVALID_OFFSET], 1u);`:``,i=t.reverse?`targetVertex`:`sourceVertex`,a=t.reverse?`sourceVertex`:`targetVertex`,o=t.directed?``:`if (sourceVertex != targetVertex) {
    atomicAdd(&degrees[DEGREES_OFFSET + ${a}], 1u);
  }`,s=`
const EDGE_COUNT: u32 = ${t.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const SOURCES_OFFSET: u32 = ${y(t.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${y(t.targetVertices)}u;
const DEGREES_OFFSET: u32 = ${y(t.degrees)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read_write> degrees: array<atomic<u32>>;
${n}

@compute @workgroup_size(${z})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${ve(t.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) {
    ${r}
    return;
  }
  atomicAdd(&degrees[DEGREES_OFFSET + ${i}], 1u);
  ${o}
}`,c={sourceVertices:{view:t.sourceVertices,usage:`storage-read`},targetVertices:{view:t.targetVertices,usage:`storage-read`},degrees:{view:t.degrees,usage:`storage-read-write`}};t.invalidEdgeCount&&(c.invalidEdges={view:t.invalidEdgeCount,usage:`storage-read-write`}),e.add(L({id:t.id,source:s,bindings:c,dispatchLayout:t.dispatchLayout}))}function me(e,t){let n=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const CAPACITY: u32 = ${t.adjacency.neighbors.length}u;
const DEGREES_OFFSET: u32 = ${y(t.degrees)}u;
const SCANNED_OFFSET: u32 = ${y(t.scannedOffsets)}u;
const OFFSETS_OFFSET: u32 = ${y(t.adjacency.offsets)}u;
const COUNT_OFFSET: u32 = ${y(t.adjacency.count)}u;
const OVERFLOW_OFFSET: u32 = ${y(t.adjacency.overflow)}u;
@group(0) @binding(0) var<storage, read> degrees: array<u32>;
@group(0) @binding(1) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> offsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputCount: array<u32>;
@group(0) @binding(4) var<storage, read_write> outputOverflow: array<u32>;

@compute @workgroup_size(${z})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${ve(t.dispatchLayout)}
  if (index < VERTEX_COUNT) {
    offsets[OFFSETS_OFFSET + index] = scannedOffsets[SCANNED_OFFSET + index];
  }
  if (index == 0u) {
    var total = 0u;
    if (VERTEX_COUNT > 0u) {
      let last = max(VERTEX_COUNT, 1u) - 1u;
      total = scannedOffsets[SCANNED_OFFSET + last] + degrees[DEGREES_OFFSET + last];
    }
    offsets[OFFSETS_OFFSET + VERTEX_COUNT] = total;
    outputCount[COUNT_OFFSET] = total;
    outputOverflow[OVERFLOW_OFFSET] = select(0u, 1u, total > CAPACITY);
  }
}`;e.add(L({id:t.id,source:n,bindings:{degrees:{view:t.degrees,usage:`storage-read`},scannedOffsets:{view:t.scannedOffsets,usage:`storage-read`},offsets:{view:t.adjacency.offsets,usage:`storage-write`},outputCount:{view:t.adjacency.count,usage:`storage-write`},outputOverflow:{view:t.adjacency.overflow,usage:`storage-write`}},dispatchLayout:t.dispatchLayout}))}function he(e,t){let n=t.sourceEdgeIds?`const SOURCE_EDGE_IDS_OFFSET: u32 = ${y(t.sourceEdgeIds)}u;
@group(0) @binding(6) var<storage, read> sourceEdgeIds: array<u32>;`:``,r=t.sourceEdgeIds?7:6,i=t.slots?`const SLOTS_OFFSET: u32 = ${y(t.slots)}u;
@group(0) @binding(${r}) var<storage, read_write> slots: array<u32>;`:``,a=t.directed?1:2,o=t.slots?`slots[SLOTS_OFFSET + index * ${a}u] = ${ce}u;
  ${t.directed?``:`slots[SLOTS_OFFSET + index * 2u + 1u] = ${ce}u;`}`:``,s=t.reverse?`targetVertex`:`sourceVertex`,c=t.reverse?`sourceVertex`:`targetVertex`,l=c,u=s,d=t.slots?`slots[SLOTS_OFFSET + index * ${a}u] = firstSlot;`:``,f=t.slots?`slots[SLOTS_OFFSET + index * 2u + 1u] = secondSlot;`:``,p=t.directed?``:`if (sourceVertex != targetVertex) {
    let secondSlot = scannedOffsets[SCANNED_OFFSET + ${l}] +
      atomicAdd(&cursors[CURSORS_OFFSET + ${l}], 1u);
    if (secondSlot < CAPACITY) {
      neighbors[NEIGHBORS_OFFSET + secondSlot] = ${u};
      outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + secondSlot] = edgeIdentifier;
      ${f}
    }
  }`,m=t.sourceEdgeIds?`sourceEdgeIds[SOURCE_EDGE_IDS_OFFSET + index]`:`${t.sourceBase}u + index`,h=`
const EDGE_COUNT: u32 = ${t.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const CAPACITY: u32 = ${t.adjacency.neighbors.length}u;
const SOURCES_OFFSET: u32 = ${y(t.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${y(t.targetVertices)}u;
const SCANNED_OFFSET: u32 = ${y(t.scannedOffsets)}u;
const CURSORS_OFFSET: u32 = ${y(t.cursors)}u;
const NEIGHBORS_OFFSET: u32 = ${y(t.adjacency.neighbors)}u;
const OUTPUT_EDGE_IDS_OFFSET: u32 = ${y(t.adjacency.edgeIds)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> cursors: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> neighbors: array<u32>;
@group(0) @binding(5) var<storage, read_write> outputEdgeIds: array<u32>;
${n}
${i}

@compute @workgroup_size(${z})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${ve(t.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  ${o}
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) { return; }
  let edgeIdentifier = ${m};
  let firstSlot = scannedOffsets[SCANNED_OFFSET + ${s}] +
    atomicAdd(&cursors[CURSORS_OFFSET + ${s}], 1u);
  if (firstSlot < CAPACITY) {
    neighbors[NEIGHBORS_OFFSET + firstSlot] = ${c};
    outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + firstSlot] = edgeIdentifier;
    ${d}
  }
  ${p}
}`,g={sourceVertices:{view:t.sourceVertices,usage:`storage-read`},targetVertices:{view:t.targetVertices,usage:`storage-read`},scannedOffsets:{view:t.scannedOffsets,usage:`storage-read`},cursors:{view:t.cursors,usage:`storage-read-write`},neighbors:{view:t.adjacency.neighbors,usage:`storage-write`},outputEdgeIds:{view:t.adjacency.edgeIds,usage:`storage-write`}};t.sourceEdgeIds&&(g.sourceEdgeIds={view:t.sourceEdgeIds,usage:`storage-read`}),t.slots&&(g.slots={view:t.slots,usage:`storage-write`}),e.add(L({id:t.id,source:h,bindings:g,dispatchLayout:t.dispatchLayout}))}function ge(e,t){let n=t.directed?1:2,r=t.directed?``:`let secondSlot = slots[SLOTS_OFFSET + index * 2u + 1u];
  if (secondSlot != ${ce}u) {
    outputWeights[OUTPUT_OFFSET + secondSlot] = weight;
  }`,i=`
const EDGE_COUNT: u32 = ${t.sourceWeights.length}u;
const SOURCE_OFFSET: u32 = ${y(t.sourceWeights)}u;
const OUTPUT_OFFSET: u32 = ${y(t.outputWeights)}u;
const SLOTS_OFFSET: u32 = ${y(t.slots)}u;
@group(0) @binding(0) var<storage, read> sourceWeights: array<f32>;
@group(0) @binding(1) var<storage, read> slots: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputWeights: array<f32>;

@compute @workgroup_size(${z})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${ve(t.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let weight = sourceWeights[SOURCE_OFFSET + index];
  let firstSlot = slots[SLOTS_OFFSET + index * ${n}u];
  if (firstSlot != ${ce}u) {
    outputWeights[OUTPUT_OFFSET + firstSlot] = weight;
  }
  ${r}
}`;e.add(L({id:t.id,source:i,bindings:{sourceWeights:{view:t.sourceWeights,usage:`storage-read`},slots:{view:t.slots,usage:`storage-read`},outputWeights:{view:t.outputWeights,usage:`storage-write`}},dispatchLayout:t.dispatchLayout}))}function _e(e,t){return f(`GPUGraphAlgorithmsTopology`,e,z,t)}function ve(e){return l(e,z)}var ye=0xffffffff,be=4,xe=class{id;graph;forward;reverse;invalidEdgeCount;get outputByteLength(){let e=we(this.forward,`forward`),t=this.reverse?we(this.reverse,`reverse`):[];return[...e,...t].reduce((e,{vector:t})=>e+Te(t.data[0]).byteLength,Te(this.invalidEdgeCount.data[0]).byteLength)}constructor(e){if(this.id=e.id??`gpu-graph-topology`,this.graph=e.graph,this.forward=e.forward,this.reverse=e.reverse,this.invalidEdgeCount=e.invalidEdgeCount,!Number.isSafeInteger(this.graph.edgeCount)||this.graph.edgeCount<0)throw Error(`${this.id} source edge count must be a non-negative uint32`);if(this.graph.edgeCount>ye||!this.graph.directed&&this.graph.edgeCount>Math.floor(ye/2))throw Error(`${this.id} directed or symmetrized adjacency counts must fit in uint32`);if(this.reverse&&!this.graph.directed)throw Error(`${this.id} reverse adjacency requires a directed graph`);if(Se(this.graph,this.forward,`${this.id} forward`),this.reverse&&Se(this.graph,this.reverse,`${this.id} reverse`),B(this.invalidEdgeCount,`uint32`,`${this.id} invalidEdgeCount`),this.invalidEdgeCount.length!==1)throw Error(`${this.id} invalidEdgeCount must contain exactly one uint32 row`);Ce(this)}addToGraph(e){le(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function Se(e,t,n){if(B(t.offsets,`uint32`,`${n} offsets`),B(t.neighbors,`uint32`,`${n} neighbors`),B(t.edgeIds,`uint32`,`${n} edgeIds`),B(t.count,`uint32`,`${n} count`),B(t.overflow,`uint32`,`${n} overflow`),t.offsets.length!==e.vertexCount+1)throw Error(`${n} offsets must contain vertexCount + 1 rows`);if(t.neighbors.length!==t.edgeIds.length)throw Error(`${n} neighbors and edgeIds must have matching capacities`);if(t.count.length!==1||t.overflow.length!==1)throw Error(`${n} count and overflow must each contain exactly one uint32 row`);if(!!t.edgeWeights!=!!e.edgeWeights)throw Error(`${n} edgeWeights must match the source graph edge weights`);if(t.edgeWeights&&(B(t.edgeWeights,`float32`,`${n} edgeWeights`),t.edgeWeights.length!==t.neighbors.length))throw Error(`${n} edgeWeights and neighbors must have matching capacities`)}function B(e,t,n){if(e.data.length!==1||e.format!==t||e.stride!==1||e.byteStride!==be||e.rowByteLength!==be||e.valueLength!==e.length||e.bufferLayout||!Number.isSafeInteger(e.length)||e.length<0||e.length>ye)throw Error(`${n} must contain one packed ${t} chunk with uint32 capacity`);let r=e.data[0];if(r.format!==t||r.length!==e.length||r.stride!==1||r.byteStride!==be||r.rowByteLength!==be||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%be!==0)throw Error(`${n} must contain one packed, uint32-aligned ${t} chunk`)}function Ce(e){let t=new Map,n=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[]];for(let e of n)for(let n of e.data){let r=Te(n);t.has(r)||t.set(r,e.name)}let r=[...we(e.forward,`forward`),...e.reverse?we(e.reverse,`reverse`):[],{name:`invalidEdgeCount`,vector:e.invalidEdgeCount}];for(let{name:n,vector:i}of r){let r=Te(i.data[0]);if(t.get(r)!==void 0)throw Error(`${e.id} ${n} must use a distinct physical buffer allocation`);t.set(r,n)}}function we(e,t){return[{name:`${t}.offsets`,vector:e.offsets},{name:`${t}.neighbors`,vector:e.neighbors},{name:`${t}.edgeIds`,vector:e.edgeIds},...e.edgeWeights?[{name:`${t}.edgeWeights`,vector:e.edgeWeights}]:[],{name:`${t}.count`,vector:e.count},{name:`${t}.overflow`,vector:e.overflow}]}function Te(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var Ee=256;function De(e,t,n){if(e.topology.graph.vertexCount===0)return;let r=e.direction===`incoming`&&e.topology.graph.directed?e.topology.reverse:e.topology.forward,i=t.importGPUVector(`${e.id}-offsets`,r.offsets).data[0],a=t.importGPUVector(`${e.id}-output`,e.output).data[0];Oe(t,{id:e.id,offsets:i,output:a},n)}function Oe(e,t,n){e.add(ke(t,n))}function ke({id:e=`gpu-graph-degree`,offsets:t,output:n,adjacencyMask:r,vertexMask:i,neighbors:a},o){v(t,`CSR offsets`),v(n,`Degree output`);let s=n.length;if(t.length!==s+1)throw Error(`CSR offsets must contain one row start per vertex and a final sentinel`);if(i&&(!a||i.length!==s))throw Error(`Vertex masks require one flag per vertex and a CSR neighbor view`);if(r&&a&&r.length!==a.length)throw Error(`Adjacency mask and neighbor views must cover the same slots`);let c=[...r?[{name:`adjacencyMask`,view:r}]:[],...i&&a?[{name:`vertexMask`,view:i},{name:`neighbors`,view:a}]:[]];for(let{name:e,view:t}of c)v(t,e);if(s===0)return[];let u=r?.length??a?.length,f=[{name:`output`,view:n},...u===0?[]:[{name:`offsets`,view:t},...c]].map(({name:e,view:t},n)=>({name:e,view:t,location:n,writable:e===`output`})),p=(e,t,n)=>`${e}[${y(t)}u + ${n}]`,m=p(`offsets`,t,`index`),h=p(`offsets`,t,`index + 1u`),g=p(`output`,n,`index`),_=`${g} = ${h} - ${m};`;u===0?_=`${g} = 0u;`:u!==void 0&&(_=`
  ${i?`if (${p(`vertexMask`,i,`index`)} == 0u) {
      ${g} = 0u;
      return;
    }`:``}
  var degree = 0u;
  let end = min(${h}, ${u}u);
  for (var slot = ${m}; slot < end; slot++) {
    ${r?`if (${p(`adjacencyMask`,r,`slot`)} == 0u) { continue; }`:``}
    ${i&&a?`
      let neighbor = ${p(`neighbors`,a,`slot`)};
      if (neighbor >= VERTEX_COUNT || ${p(`vertexMask`,i,`neighbor`)} == 0u) { continue; }`:``}
    degree += 1u;
  }
  ${g} = degree;`);let b=Ae(s,o),x=`
const VERTEX_COUNT: u32 = ${s}u;
${f.map(({name:e,location:t,writable:n})=>`@group(0) @binding(${t}) var<storage, ${n?`read_write`:`read`}> ${e}: array<u32>;`).join(`
`)}

@compute @workgroup_size(${Ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(b,Ee)}
  if (index >= VERTEX_COUNT) { return; }
  ${_}
}`;return[d({command:`dispatch`,id:e,source:x,bindings:f.map(({name:e,view:t,writable:n})=>({name:e,buffer:t,usage:n?`storage-write`:`storage-read`})),workgroups:[b.x,b.y,b.z]})]}function Ae(e,t){return f(`GPUGraphAlgorithmsDegree`,e,Ee,t)}var je=4,Me=class{id;topology;output;direction;constructor(e){if(this.id=e.id??`gpu-graph-degree`,this.topology=e.topology,this.output=e.output,this.direction=e.direction??`outgoing`,this.direction!==`outgoing`&&this.direction!==`incoming`)throw Error(`${this.id} direction must be outgoing or incoming`);if(this.direction===`incoming`&&this.topology.graph.directed&&!this.topology.reverse)throw Error(`${this.id} incoming directed degree requires reverse adjacency`);Ne(this.output,this.topology.graph.vertexCount,this.id),Pe(this.topology,this.output,this.id)}addToGraph(e){De(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function Ne(e,t,n){if(e.data.length!==1||e.format!==`uint32`||e.stride!==1||e.byteStride!==je||e.rowByteLength!==je||e.valueLength!==e.length||e.bufferLayout)throw Error(`${n} output must contain one packed uint32 chunk`);if(e.length!==t)throw Error(`${n} output length must equal vertexCount`);let r=e.data[0];if(r.format!==`uint32`||r.length!==e.length||r.stride!==1||r.byteStride!==je||r.rowByteLength!==je||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%je!==0)throw Error(`${n} output must contain one packed, uint32-aligned chunk`)}function Pe(e,t,n){let r=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Fe(e.forward),...e.reverse?Fe(e.reverse):[],e.invalidEdgeCount],i=Ie(t.data[0]);for(let e of r)if(e.data.some(e=>Ie(e)===i))throw Error(`${n} output must use a distinct physical buffer allocation`)}function Fe(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function Ie(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var V=256,Le=0xffffffff;function Re(e,t,n){if(e.topology.graph.vertexCount===0)return;let r=e.topology.graph.directed&&e.direction===`incoming`,i=ze(t,`${e.id}-${r?`incoming`:`outgoing`}`,r?e.topology.reverse:e.topology.forward),a={id:e.id,vertexCount:e.topology.graph.vertexCount,seeds:t.importGPUVector(`${e.id}-seeds`,e.seeds),distances:t.importGPUVector(`${e.id}-distances`,e.distances).data[0],predecessors:t.importGPUVector(`${e.id}-predecessors`,e.predecessors).data[0],...e.mask?{mask:t.importGPUVector(`${e.id}-mask`,e.mask).data[0]}:{},...e.seedCount?{seedCount:t.importGPUVector(`${e.id}-seed-count`,e.seedCount).data[0]}:{},...e.activeDepth?{activeDepth:t.importGPUVector(`${e.id}-active-depth`,e.activeDepth).data[0]}:{},primaryAdjacency:i,...e.topology.graph.directed&&e.direction===`both`?{secondaryAdjacency:ze(t,`${e.id}-incoming`,e.topology.reverse)}:{},maxComputeWorkgroupsPerDimension:n};Be(t,a);let o=0;for(let[e,n]of a.seeds.data.entries())n.length>0&&Ve(t,{state:a,seeds:n,seedBase:o,chunkIndex:e}),o+=n.length;for(let n=0;n<e.maxDepth;n++)He(t,{state:a,adjacency:a.primaryAdjacency,depth:n,direction:r?`incoming`:`outgoing`}),a.secondaryAdjacency&&He(t,{state:a,adjacency:a.secondaryAdjacency,depth:n,direction:`incoming`})}function ze(e,t,n){return{offsets:e.importGPUVector(`${t}-offsets`,n.offsets).data[0],neighbors:e.importGPUVector(`${t}-neighbors`,n.neighbors).data[0],overflow:e.importGPUVector(`${t}-overflow`,n.overflow).data[0]}}function Be(e,t){let n={distances:{view:t.distances,usage:`storage-write`,atomic:!0},predecessors:{view:t.predecessors,usage:`storage-write`,atomic:!0},...t.mask?{mask:{view:t.mask,usage:`storage-write`,atomic:!0}}:{}},r=t.mask?`const MASK_OFFSET: u32 = ${y(t.mask)}u;`:``,i=t.mask?`atomicStore(&mask[MASK_OFFSET + index], 0u);`:``,a=Ue(t.vertexCount,t.maxComputeWorkgroupsPerDimension),o=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const DISTANCES_OFFSET: u32 = ${y(t.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${y(t.predecessors)}u;
${r}
${I(n)}

@compute @workgroup_size(${V})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(a,V)}
  if (index >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + index], ${Le}u);
  atomicStore(&predecessors[PREDECESSORS_OFFSET + index], ${Le}u);
  ${i}
}`;e.add(L({id:`${t.id}-initialize`,source:o,bindings:n,dispatchLayout:a}))}function Ve(e,t){let{state:n}=t,r={seeds:{view:t.seeds,usage:`storage-read`},distances:{view:n.distances,usage:`storage-read-write`,atomic:!0},overflow:{view:n.primaryAdjacency.overflow,usage:`storage-read`},...n.secondaryAdjacency?{secondaryOverflow:{view:n.secondaryAdjacency.overflow,usage:`storage-read`}}:{},...n.mask?{mask:{view:n.mask,usage:`storage-read-write`,atomic:!0}}:{},...n.seedCount?{activeSeedCount:{view:n.seedCount,usage:`storage-read`}}:{}},i=[n.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${y(n.secondaryAdjacency.overflow)}u;`:``,n.mask?`const MASK_OFFSET: u32 = ${y(n.mask)}u;`:``,n.seedCount?`const ACTIVE_SEED_COUNT_OFFSET: u32 = ${y(n.seedCount)}u;`:``].join(`
`),a=n.secondaryAdjacency?` || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u`:``,o=n.seedCount?`if (${t.seedBase}u + index >= activeSeedCount[ACTIVE_SEED_COUNT_OFFSET]) { return; }`:``,s=n.mask?`atomicStore(&mask[MASK_OFFSET + vertex], 1u);`:``,c=Ue(t.seeds.length,n.maxComputeWorkgroupsPerDimension),u=`
const SEED_COUNT: u32 = ${t.seeds.length}u;
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const SEEDS_OFFSET: u32 = ${y(t.seeds)}u;
const DISTANCES_OFFSET: u32 = ${y(n.distances)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.primaryAdjacency.overflow)}u;
${i}
${I(r)}

@compute @workgroup_size(${V})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(c,V)}
  if (index >= SEED_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${a}) { return; }
  ${o}
  let vertex = seeds[SEEDS_OFFSET + index];
  if (vertex >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + vertex], 0u);
  ${s}
}`;e.add(L({id:`${n.id}-seed-${t.chunkIndex}`,source:u,bindings:r,dispatchLayout:c}))}function He(e,t){let{state:n,adjacency:r}=t,i={offsets:{view:r.offsets,usage:`storage-read`},neighbors:{view:r.neighbors,usage:`storage-read`},distances:{view:n.distances,usage:`storage-read-write`,atomic:!0},predecessors:{view:n.predecessors,usage:`storage-read-write`,atomic:!0},overflow:{view:n.primaryAdjacency.overflow,usage:`storage-read`},...n.secondaryAdjacency?{secondaryOverflow:{view:n.secondaryAdjacency.overflow,usage:`storage-read`}}:{},...n.mask?{mask:{view:n.mask,usage:`storage-read-write`,atomic:!0}}:{},...n.activeDepth?{activeDepth:{view:n.activeDepth,usage:`storage-read`}}:{}},a=[n.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${y(n.secondaryAdjacency.overflow)}u;`:``,n.mask?`const MASK_OFFSET: u32 = ${y(n.mask)}u;`:``,n.activeDepth?`const ACTIVE_DEPTH_OFFSET: u32 = ${y(n.activeDepth)}u;`:``].join(`
`),o=n.secondaryAdjacency?` || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u`:``,s=n.activeDepth?`if (${t.depth}u >= activeDepth[ACTIVE_DEPTH_OFFSET]) { return; }`:``,c=n.mask?`atomicStore(&mask[MASK_OFFSET + neighbor], 1u);`:``,u=Ue(n.vertexCount,n.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const CAPACITY: u32 = ${r.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${y(r.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${y(r.neighbors)}u;
const DISTANCES_OFFSET: u32 = ${y(n.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${y(n.predecessors)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.primaryAdjacency.overflow)}u;
${a}
${I(i)}

@compute @workgroup_size(${V})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(u,V)}
  if (index >= VERTEX_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${o}) { return; }
  ${s}
  if (atomicLoad(&distances[DISTANCES_OFFSET + index]) != ${t.depth}u) { return; }
  let first = min(offsets[OFFSETS_OFFSET + index], CAPACITY);
  let last = min(offsets[OFFSETS_OFFSET + index + 1u], CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = neighbors[NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT) { continue; }
    let previousDistance = atomicMin(&distances[DISTANCES_OFFSET + neighbor], ${t.depth+1}u);
    if (previousDistance >= ${t.depth+1}u) {
      atomicMin(&predecessors[PREDECESSORS_OFFSET + neighbor], index);
      ${c}
    }
  }
}`;e.add(L({id:`${n.id}-depth-${t.depth}-${t.direction}`,source:d,bindings:i,dispatchLayout:u}))}function Ue(e,t){return f(`GPUGraphAlgorithmsBreadthFirstSearch`,e,V,t)}var We=0xffffffff,Ge=1024,Ke=4,qe=class{id;topology;seeds;distances;predecessors;mask;seedCount;maxDepth;activeDepth;direction;constructor(e){if(this.id=e.id??`gpu-graph-breadth-first-search`,this.topology=e.topology,this.seeds=e.seeds,this.distances=e.distances,this.predecessors=e.predecessors,this.mask=e.mask,this.seedCount=e.seedCount,this.maxDepth=e.maxDepth??1,this.activeDepth=e.activeDepth,this.direction=e.direction??`outgoing`,![`outgoing`,`incoming`,`both`].includes(this.direction))throw Error(`${this.id} direction must be outgoing, incoming, or both`);if(this.direction!==`outgoing`&&this.topology.graph.directed&&!this.topology.reverse)throw Error(`${this.id} incoming or bidirectional directed search requires reverse adjacency`);if(!Number.isSafeInteger(this.maxDepth)||this.maxDepth<0||this.maxDepth>Ge)throw Error(`${this.id} maxDepth must be a safe integer between zero and 1024`);Je(this.seeds,this.id),Ye(this.distances,this.topology.graph.vertexCount,`${this.id} distances`),Ye(this.predecessors,this.topology.graph.vertexCount,`${this.id} predecessors`),this.mask&&Ye(this.mask,this.topology.graph.vertexCount,`${this.id} mask`),this.seedCount&&Ye(this.seedCount,1,`${this.id} seedCount`),this.activeDepth&&Ye(this.activeDepth,1,`${this.id} activeDepth`),Qe(this)}addToGraph(e){Re(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function Je(e,t){if(Xe(e,`${t} seeds`),!Number.isSafeInteger(e.length)||e.length<0||e.length>We||e.data.reduce((e,t)=>e+t.length,0)!==e.length)throw Error(`${t} seed row count must fit in uint32`);for(let n of e.data)Ze(n,`${t} seed chunk`)}function Ye(e,t,n){if(Xe(e,n),e.data.length!==1)throw Error(`${n} must contain exactly one packed uint32 chunk`);if(e.length!==t)throw Error(`${n} must contain exactly ${t} uint32 rows`);if(Ze(e.data[0],n),e.data[0].length!==t)throw Error(`${n} chunk must contain exactly ${t} uint32 rows`)}function Xe(e,t){if(e.format!==`uint32`||e.stride!==1||e.byteStride!==Ke||e.rowByteLength!==Ke||e.valueLength!==e.length||e.bufferLayout)throw Error(`${t} must contain packed uint32 rows`)}function Ze(e,t){if(e.format!==`uint32`||!Number.isSafeInteger(e.length)||e.length<0||e.length>We||e.stride!==1||e.byteStride!==Ke||e.rowByteLength!==Ke||e.valueLength!==e.length||!Number.isSafeInteger(e.byteOffset)||e.byteOffset<0||e.byteOffset%Ke!==0)throw Error(`${t} must contain packed, uint32-aligned rows`)}function Qe(e){let t=[e.topology.graph.sourceVertices,e.topology.graph.targetVertices,...e.topology.graph.edgeWeights?[e.topology.graph.edgeWeights]:[],...e.topology.graph.edgeIds?[e.topology.graph.edgeIds]:[],...$e(e.topology.forward),...e.topology.reverse?$e(e.topology.reverse):[],e.topology.invalidEdgeCount,e.seeds,...e.seedCount?[e.seedCount]:[],...e.activeDepth?[e.activeDepth]:[]],n=new Set;for(let e of t)for(let t of e.data)n.add(et(t));let r=[{name:`distances`,vector:e.distances},{name:`predecessors`,vector:e.predecessors},...e.mask?[{name:`mask`,vector:e.mask}]:[]];for(let{name:t,vector:i}of r){let r=et(i.data[0]);if(n.has(r))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);n.add(r)}}function $e(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function et(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var H=256,tt=0xffffffff;function nt(e,t,n){if(e.topology.graph.vertexCount===0&&!e.converged)return;let r={id:e.id,vertexCount:e.topology.graph.vertexCount,offsets:t.importGPUVector(`${e.id}-offsets`,e.topology.forward.offsets).data[0],neighbors:t.importGPUVector(`${e.id}-neighbors`,e.topology.forward.neighbors).data[0],overflow:t.importGPUVector(`${e.id}-overflow`,e.topology.forward.overflow).data[0],output:t.importGPUVector(`${e.id}-output`,e.output).data[0],...e.converged?{converged:t.importGPUVector(`${e.id}-converged`,e.converged).data[0]}:{},maxComputeWorkgroupsPerDimension:n};t.add(rt(r,e.iterations))}function rt(e,t){if(e.vertexCount===0&&!e.converged)return[];let n=[at(e)];if(e.vertexCount&&e.neighbors.length)for(let r=0;r<t;r++)e.converged&&n.push(ot({state:e,iteration:r})),n.push(st({state:e,iteration:r}),ct({state:e,iteration:r}));return n}function it(e){return e.overflow?`overflow[${y(e.overflow)}u] != 0u`:`overflow[${y(e.offsets)+e.vertexCount}u] > ${e.neighbors.length}u`}function at(e){let t={...e.vertexCount?{output:{view:e.output,usage:`storage-write`,atomic:!0}}:{},...e.vertexMask&&e.vertexCount?{vertexMask:{view:e.vertexMask,usage:`storage-read`}}:{},overflow:{view:e.overflow??e.offsets,usage:`storage-read`},...e.converged?{converged:{view:e.converged,usage:`storage-write`,atomic:!0}}:{}},n=e.converged?`const CONVERGED_OFFSET: u32 = ${y(e.converged)}u;`:``,r=e.vertexMask?`vertexMask[${y(e.vertexMask)}u + index] != 0u`:`true`,i=e.vertexCount?`if (index < VERTEX_COUNT) {
    let component = select(${tt}u, index, !hasOverflow && (${r}));
    atomicStore(&output[OUTPUT_OFFSET + index], component);
  }`:``,a=e.converged?`if (index == 0u) {
    let emptyAndValid = (VERTEX_COUNT == 0u || ${e.neighbors.length}u == 0u) && !hasOverflow;
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, emptyAndValid));
  }`:``,o=lt(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension),s=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(e.output)}u;
${n}
${I(t)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(o,H)}
  let hasOverflow = ${it(e)};
  ${i}
  ${a}
}`;return R({id:`${e.id}-initialize`,source:s,bindings:t,dispatchLayout:o})}function ot(e){let{state:t}=e,n=t.converged,r={overflow:{view:t.overflow??t.offsets,usage:`storage-read`},converged:{view:n,usage:`storage-write`,atomic:!0}},i=lt(1,t.maxComputeWorkgroupsPerDimension),a=`
const CONVERGED_OFFSET: u32 = ${y(n)}u;
${I(r)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(i,H)}
  if (index != 0u) { return; }
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, (${it(t)})));
}`;return R({id:`${t.id}-iteration-${e.iteration}-reset`,source:a,bindings:r,dispatchLayout:i})}function st(e){let{state:t}=e,n={offsets:{view:t.offsets,usage:`storage-read`},neighbors:{view:t.neighbors,usage:`storage-read`},...t.adjacencyMask?{adjacencyMask:{view:t.adjacencyMask,usage:`storage-read`}}:{},output:{view:t.output,usage:`storage-read-write`,atomic:!0},overflow:{view:t.overflow??t.offsets,usage:`storage-read`},...t.converged?{converged:{view:t.converged,usage:`storage-read-write`,atomic:!0}}:{}},r=t.converged?`const CONVERGED_OFFSET: u32 = ${y(t.converged)}u;`:``,i=t.converged?`if (previous > lower) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }`:``,a=lt(t.vertexCount,t.maxComputeWorkgroupsPerDimension),o=t.adjacencyMask?`if (adjacencyMask[${y(t.adjacencyMask)}u + slot] == 0u) { continue; }`:``,s=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const CAPACITY: u32 = ${t.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${y(t.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${y(t.neighbors)}u;
const OUTPUT_OFFSET: u32 = ${y(t.output)}u;
${r}
${I(n)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(a,H)}
  if (index >= VERTEX_COUNT || (${it(t)})) { return; }
  let first = min(offsets[OFFSETS_OFFSET + index], CAPACITY);
  let last = min(offsets[OFFSETS_OFFSET + index + 1u], CAPACITY);
  for (var slot = first; slot < last; slot++) {
    ${o}
    let neighbor = neighbors[NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT) { continue; }
    let sourceComponent = atomicLoad(&output[OUTPUT_OFFSET + index]);
    let neighborComponent = atomicLoad(&output[OUTPUT_OFFSET + neighbor]);
    if (sourceComponent >= VERTEX_COUNT || neighborComponent >= VERTEX_COUNT) { continue; }
    let lower = min(sourceComponent, neighborComponent);
    let higher = max(sourceComponent, neighborComponent);
    if (higher == lower) { continue; }
    let previous = atomicMin(&output[OUTPUT_OFFSET + higher], lower);
    ${i}
  }
}`;return R({id:`${t.id}-iteration-${e.iteration}-hook`,source:s,bindings:n,dispatchLayout:a})}function ct(e){let{state:t}=e,n={output:{view:t.output,usage:`storage-read-write`,atomic:!0},overflow:{view:t.overflow??t.offsets,usage:`storage-read`},...t.converged?{converged:{view:t.converged,usage:`storage-read-write`,atomic:!0}}:{}},r=t.converged?`const CONVERGED_OFFSET: u32 = ${y(t.converged)}u;`:``,i=t.converged?`if (previous > parentComponent) {
    atomicStore(&converged[CONVERGED_OFFSET], 0u);
  }`:``,a=lt(t.vertexCount,t.maxComputeWorkgroupsPerDimension),o=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(t.output)}u;
${r}
${I(n)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(a,H)}
  if (index >= VERTEX_COUNT || (${it(t)})) { return; }
  let component = atomicLoad(&output[OUTPUT_OFFSET + index]);
  if (component >= VERTEX_COUNT) { return; }
  let parentComponent = atomicLoad(&output[OUTPUT_OFFSET + component]);
  if (parentComponent >= component) { return; }
  let previous = atomicMin(&output[OUTPUT_OFFSET + index], parentComponent);
  ${i}
}`;return R({id:`${t.id}-iteration-${e.iteration}-jump`,source:o,bindings:n,dispatchLayout:a})}function lt(e,t){return f(`GPUGraphAlgorithmsConnectedComponents`,e,H,t)}var ut=32,dt=1024,ft=4,pt=class{id;topology;output;iterations;converged;constructor(e){this.id=e.id??`gpu-graph-connected-components`,this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??ut,this.converged=e.converged,mt(this.iterations,this.id),ht(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&ht(this.converged,1,`${this.id} converged`),gt(this)}addToGraph(e){nt(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function mt(e,t){if(!Number.isSafeInteger(e)||e<1||e>dt)throw Error(`${t} iterations must be a safe integer between one and 1024`)}function ht(e,t,n){if(e.data.length!==1||e.format!==`uint32`||e.stride!==1||e.byteStride!==ft||e.rowByteLength!==ft||e.valueLength!==e.length||e.bufferLayout)throw Error(`${n} must contain exactly one packed uint32 chunk`);if(e.length!==t)throw Error(`${n} must contain exactly ${t} uint32 rows`);let r=e.data[0];if(r.format!==`uint32`||r.length!==t||r.stride!==1||r.byteStride!==ft||r.rowByteLength!==ft||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%ft!==0)throw Error(`${n} must contain one packed, uint32-aligned chunk`)}function gt(e){let t=e.topology,n=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],..._t(t.forward),...t.reverse?_t(t.reverse):[],t.invalidEdgeCount],r=new Set;for(let e of n)for(let t of e.data)r.add(vt(t));let i=[{name:`output`,vector:e.output},...e.converged?[{name:`converged`,vector:e.converged}]:[]];for(let{name:t,vector:n}of i){let i=vt(n.data[0]);if(r.has(i))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);r.add(i)}}function _t(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function vt(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var U=256,yt=0xffffffff;function bt(e,t,n){let r=e.topology.graph.vertexCount;if(r===0&&!e.converged)return;let i=e.topology.graph.directed?e.topology.reverse:void 0,a={id:e.id,vertexCount:r,forwardOffsets:t.importGPUVector(`${e.id}-forward-offsets`,e.topology.forward.offsets).data[0],forwardNeighbors:t.importGPUVector(`${e.id}-forward-neighbors`,e.topology.forward.neighbors).data[0],forwardOverflow:t.importGPUVector(`${e.id}-forward-overflow`,e.topology.forward.overflow).data[0],...i?{reverseOffsets:t.importGPUVector(`${e.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:t.importGPUVector(`${e.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:t.importGPUVector(`${e.id}-reverse-overflow`,i.overflow).data[0]}:{},output:t.importGPUVector(`${e.id}-output`,e.output).data[0],...e.converged?{converged:t.importGPUVector(`${e.id}-converged`,e.converged).data[0]}:{},...r>0?{scratch:m(t,`${e.id}-next-labels`,`uint32`,r)}:{},maxComputeWorkgroupsPerDimension:n};if(xt(t,a),r!==0)for(let n=0;n<e.iterations;n++)a.converged&&St(t,{state:a,iteration:n}),Ct(t,{state:a,iteration:n}),wt(t,{state:a,iteration:n})}function xt(e,t){let n={output:{view:t.output,usage:`storage-write`},forwardOverflow:{view:t.forwardOverflow,usage:`storage-read`},...t.reverseOverflow?{reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{},...t.converged?{converged:{view:t.converged,usage:`storage-write`,atomic:!0}}:{}},r=t.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(t.reverseOverflow)}u;`:``,i=t.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,a=t.converged?`const CONVERGED_OFFSET: u32 = ${y(t.converged)}u;`:``,o=t.converged?`if (index == 0u) {
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, VERTEX_COUNT == 0u && !hasOverflow));
  }`:``,s=Tt(t,Math.max(t.vertexCount,1)),c=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(t.output)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${y(t.forwardOverflow)}u;
${r}
${a}
${I(n)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(s,U)}
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${i};
  if (index < VERTEX_COUNT) {
    output[OUTPUT_OFFSET + index] = select(index, ${yt}u, hasOverflow);
  }
  ${o}
}`;e.add(L({id:`${t.id}-initialize`,source:c,bindings:n,dispatchLayout:s}))}function St(e,t){let{state:n}=t,r=n.converged,i={forwardOverflow:{view:n.forwardOverflow,usage:`storage-read`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{},converged:{view:r,usage:`storage-write`,atomic:!0}},a=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,o=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,s=Tt(n,1),c=`
const FORWARD_OVERFLOW_OFFSET: u32 = ${y(n.forwardOverflow)}u;
const CONVERGED_OFFSET: u32 = ${y(r)}u;
${a}
${I(i)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(s,U)}
  if (index != 0u) { return; }
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${o};
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, hasOverflow));
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-reset`,source:c,bindings:i,dispatchLayout:s}))}function Ct(e,t){let{state:n}=t,r=n.scratch,i={output:{view:n.output,usage:`storage-read`},scratch:{view:r,usage:`storage-write`},forwardOffsets:{view:n.forwardOffsets,usage:`storage-read`},forwardNeighbors:{view:n.forwardNeighbors,usage:`storage-read`},forwardOverflow:{view:n.forwardOverflow,usage:`storage-read`},...n.reverseOffsets&&n.reverseNeighbors&&n.reverseOverflow?{reverseOffsets:{view:n.reverseOffsets,usage:`storage-read`},reverseNeighbors:{view:n.reverseNeighbors,usage:`storage-read`},reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},a=!!(n.reverseOffsets&&n.reverseNeighbors&&n.reverseOverflow),o=a?`const REVERSE_CAPACITY: u32 = ${n.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${y(n.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${y(n.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,s=a?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,c=a?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT && neighbor != vertex && output[OUTPUT_OFFSET + neighbor] == candidate) {
      votes++;
    }
  }`:``,u=a?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT || neighbor == index) { continue; }
    let candidate = output[OUTPUT_OFFSET + neighbor];
    let votes = countCandidateVotes(index, candidate);
    if (votes > selectedVotes || (votes == selectedVotes && candidate < selectedLabel)) {
      selectedLabel = candidate;
      selectedVotes = votes;
    }
  }`:``,d=Tt(n,n.vertexCount),f=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${n.forwardNeighbors.length}u;
const OUTPUT_OFFSET: u32 = ${y(n.output)}u;
const SCRATCH_OFFSET: u32 = ${y(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${y(n.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${y(n.forwardNeighbors)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${y(n.forwardOverflow)}u;
${o}
${I(i)}

fn countCandidateVotes(vertex: u32, candidate: u32) -> u32 {
  var votes = select(0u, 1u, output[OUTPUT_OFFSET + vertex] == candidate);
  let first = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + vertex], FORWARD_CAPACITY);
  let last = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + vertex + 1u], FORWARD_CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = forwardNeighbors[FORWARD_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT && neighbor != vertex && output[OUTPUT_OFFSET + neighbor] == candidate) {
      votes++;
    }
  }
  ${c}
  return votes;
}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(d,U)}
  if (index >= VERTEX_COUNT) { return; }
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${s}) {
    scratch[SCRATCH_OFFSET + index] = ${yt}u;
    return;
  }

  var selectedLabel = output[OUTPUT_OFFSET + index];
  var selectedVotes = countCandidateVotes(index, selectedLabel);
  let first = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index], FORWARD_CAPACITY);
  let last = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u], FORWARD_CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = forwardNeighbors[FORWARD_NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT || neighbor == index) { continue; }
    let candidate = output[OUTPUT_OFFSET + neighbor];
    let votes = countCandidateVotes(index, candidate);
    if (votes > selectedVotes || (votes == selectedVotes && candidate < selectedLabel)) {
      selectedLabel = candidate;
      selectedVotes = votes;
    }
  }
  ${u}
  scratch[SCRATCH_OFFSET + index] = selectedLabel;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-vote`,source:f,bindings:i,dispatchLayout:d}))}function wt(e,t){let{state:n}=t,r=n.scratch,i={output:{view:n.output,usage:`storage-read-write`},scratch:{view:r,usage:`storage-read`},...n.converged?{converged:{view:n.converged,usage:`storage-read-write`,atomic:!0}}:{}},a=n.converged?`const CONVERGED_OFFSET: u32 = ${y(n.converged)}u;`:``,o=n.converged?`if (nextLabel != previousLabel) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }`:``,s=Tt(n,n.vertexCount),c=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(n.output)}u;
const SCRATCH_OFFSET: u32 = ${y(r)}u;
${a}
${I(i)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(s,U)}
  if (index >= VERTEX_COUNT) { return; }
  let previousLabel = output[OUTPUT_OFFSET + index];
  let nextLabel = scratch[SCRATCH_OFFSET + index];
  output[OUTPUT_OFFSET + index] = nextLabel;
  ${o}
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-publish`,source:c,bindings:i,dispatchLayout:s}))}function Tt(e,t){return Et(t,e.maxComputeWorkgroupsPerDimension)}function Et(e,t){return f(`GPUGraphAlgorithmsLabelPropagation`,e,U,t)}var Dt=32,Ot=1024,kt=4,At=class{id;topology;output;iterations;converged;constructor(e){if(this.id=e.id??`gpu-graph-label-propagation`,this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??Dt,this.converged=e.converged,!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Ot)throw Error(`${this.id} iterations must be a safe integer between one and 1024`);if(this.topology.graph.directed&&!this.topology.reverse)throw Error(`${this.id} directed weak-neighbor votes require reverse adjacency`);jt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&jt(this.converged,1,`${this.id} converged`),Mt(this)}addToGraph(e){bt(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function jt(e,t,n){if(e.data.length!==1||e.format!==`uint32`||e.stride!==1||e.byteStride!==kt||e.rowByteLength!==kt||e.valueLength!==e.length||e.bufferLayout)throw Error(`${n} must contain exactly one packed uint32 chunk`);if(e.length!==t)throw Error(`${n} must contain exactly ${t} uint32 rows`);let r=e.data[0];if(r.format!==`uint32`||r.length!==t||r.stride!==1||r.byteStride!==kt||r.rowByteLength!==kt||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%kt!==0)throw Error(`${n} must contain one packed, uint32-aligned chunk`)}function Mt(e){let{topology:t}=e,n=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],...Nt(t.forward),...t.reverse?Nt(t.reverse):[],t.invalidEdgeCount],r=new Set;for(let e of n)for(let t of e.data)r.add(Pt(t));let i=[{name:`output`,vector:e.output},...e.converged?[{name:`converged`,vector:e.converged}]:[]];for(let{name:t,vector:n}of i){let i=Pt(n.data[0]);if(r.has(i))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);r.add(i)}}function Nt(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function Pt(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var W=256;function Ft(e,t,n){if(e.topology.graph.vertexCount===0&&!e.residual)return;let r=e.topology.graph.directed,i=t.importGPUVector(`${e.id}-forward-offsets`,e.topology.forward.offsets).data[0],a=r?e.topology.reverse:e.topology.forward,o={id:e.id,vertexCount:e.topology.graph.vertexCount,damping:e.damping,forwardOffsets:i,incomingOffsets:r?t.importGPUVector(`${e.id}-incoming-offsets`,a.offsets).data[0]:i,incomingNeighbors:t.importGPUVector(`${e.id}-incoming-neighbors`,a.neighbors).data[0],overflow:t.importGPUVector(`${e.id}-forward-overflow`,e.topology.forward.overflow).data[0],...r?{reverseOverflow:t.importGPUVector(`${e.id}-incoming-overflow`,a.overflow).data[0]}:{},output:t.importGPUVector(`${e.id}-output`,e.output).data[0],...e.residual?{residual:t.importGPUVector(`${e.id}-residual`,e.residual).data[0]}:{},maxComputeWorkgroupsPerDimension:n};if(It(t,o),o.vertexCount===0)return;let s=m(t,`${o.id}-workspace`,`float32`,o.vertexCount),c=Lt(t,o);for(let n=0;n<e.iterations;n++){Rt(t,{state:o,workspace:s,iteration:n}),zt(t,{state:o,workspace:s,danglingMass:Vt(t,{id:`${o.id}-iteration-${n}-dangling`,state:o,input:s,levels:c}),iteration:n});let r=Vt(t,{id:`${o.id}-iteration-${n}-sum`,state:o,input:s,levels:c}),i=!!(o.residual&&n===e.iterations-1);Bt(t,{state:o,workspace:s,rankSum:r,iteration:n,collectResidual:i}),i&&Vt(t,{id:`${o.id}-residual`,state:o,input:s,levels:c,output:o.residual})}}function It(e,t){let n={output:{view:t.output,usage:`storage-write`},overflow:{view:t.overflow,usage:`storage-read`},...t.reverseOverflow?{reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{},...t.residual?{residual:{view:t.residual,usage:`storage-write`}}:{}},r=t.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(t.reverseOverflow)}u;`:``,i=t.residual?`const RESIDUAL_OFFSET: u32 = ${y(t.residual)}u;`:``,a=t.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,o=t.residual?`if (index == 0u) { residual[RESIDUAL_OFFSET] = 0.0; }`:``,s=Ut(Math.max(t.vertexCount,1),t.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(t.output)}u;
const OVERFLOW_OFFSET: u32 = ${y(t.overflow)}u;
${r}
${i}
${I(n)}

@compute @workgroup_size(${W})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(s,W)}
  if (index < VERTEX_COUNT) {
    let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${a};
    let uniformScore = 1.0 / f32(max(VERTEX_COUNT, 1u));
    output[OUTPUT_OFFSET + index] = select(uniformScore, 0.0, hasOverflow);
  }
  ${o}
}`;e.add(L({id:`${t.id}-initialize`,source:c,bindings:n,dispatchLayout:s}))}function Lt(e,t){let n=[],r=t.vertexCount;do r=Math.ceil(r/W),n.push(m(e,`${t.id}-reduction-level-${n.length}`,`float32`,r));while(r>1);return n}function Rt(e,t){let{state:n,workspace:r}=t,i={output:{view:n.output,usage:`storage-read`},forwardOffsets:{view:n.forwardOffsets,usage:`storage-read`},workspace:{view:r,usage:`storage-write`},overflow:{view:n.overflow,usage:`storage-read`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},a=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,o=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,s=Ut(n.vertexCount,n.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(n.output)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${y(n.forwardOffsets)}u;
const WORKSPACE_OFFSET: u32 = ${y(r)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
${a}
${I(i)}

@compute @workgroup_size(${W})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(s,W)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${o};
  var contribution = 0.0;
  if (!hasOverflow) {
    let degree =
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u] -
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index];
    if (degree == 0u) { contribution = output[OUTPUT_OFFSET + index]; }
  }
  workspace[WORKSPACE_OFFSET + index] = contribution;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-gather-dangling`,source:c,bindings:i,dispatchLayout:s}))}function zt(e,t){let{state:n,workspace:r,danglingMass:i}=t,a={output:{view:n.output,usage:`storage-read`},workspace:{view:r,usage:`storage-write`},forwardOffsets:{view:n.forwardOffsets,usage:`storage-read`},...n.reverseOverflow?{incomingOffsets:{view:n.incomingOffsets,usage:`storage-read`}}:{},incomingNeighbors:{view:n.incomingNeighbors,usage:`storage-read`},danglingMass:{view:i,usage:`storage-read`},overflow:{view:n.overflow,usage:`storage-read`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},o=n.reverseOverflow?`const INCOMING_OFFSETS_OFFSET: u32 = ${y(n.incomingOffsets)}u;`:``,s=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,c=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,u=n.reverseOverflow?`incomingOffsets`:`forwardOffsets`,d=n.reverseOverflow?`INCOMING_OFFSETS_OFFSET`:`FORWARD_OFFSETS_OFFSET`,f=Ut(n.vertexCount,n.maxComputeWorkgroupsPerDimension),p=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const CAPACITY: u32 = ${n.incomingNeighbors.length}u;
const DAMPING: f32 = ${n.damping};
const OUTPUT_OFFSET: u32 = ${y(n.output)}u;
const WORKSPACE_OFFSET: u32 = ${y(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${y(n.forwardOffsets)}u;
const INCOMING_NEIGHBORS_OFFSET: u32 = ${y(n.incomingNeighbors)}u;
const DANGLING_MASS_OFFSET: u32 = ${y(i)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
${o}
${s}
${I(a)}

@compute @workgroup_size(${W})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(f,W)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${c};
  if (hasOverflow) {
    workspace[WORKSPACE_OFFSET + index] = 0.0;
    return;
  }
  let first = min(${u}[${d} + index], CAPACITY);
  let last = min(${u}[${d} + index + 1u], CAPACITY);
  var incomingMass = 0.0;
  for (var slot = first; slot < last; slot++) {
    let neighbor = incomingNeighbors[INCOMING_NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT) { continue; }
    let degree =
      forwardOffsets[FORWARD_OFFSETS_OFFSET + neighbor + 1u] -
      forwardOffsets[FORWARD_OFFSETS_OFFSET + neighbor];
    if (degree > 0u) {
      incomingMass += output[OUTPUT_OFFSET + neighbor] / f32(degree);
    }
  }
  let vertexCount = f32(VERTEX_COUNT);
  let redistributedDangling = danglingMass[DANGLING_MASS_OFFSET] / vertexCount;
  let teleportation = (1.0 - DAMPING) / vertexCount;
  workspace[WORKSPACE_OFFSET + index] =
    teleportation + DAMPING * (incomingMass + redistributedDangling);
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-pull`,source:p,bindings:a,dispatchLayout:f}))}function Bt(e,t){let{state:n,workspace:r,rankSum:i}=t,a={output:{view:n.output,usage:`storage-read-write`},workspace:{view:r,usage:t.collectResidual?`storage-read-write`:`storage-read`},rankSum:{view:i,usage:`storage-read`},overflow:{view:n.overflow,usage:`storage-read`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},o=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,s=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,c=t.collectResidual?`workspace[WORKSPACE_OFFSET + index] = difference;`:``,u=Ut(n.vertexCount,n.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${y(n.output)}u;
const WORKSPACE_OFFSET: u32 = ${y(r)}u;
const RANK_SUM_OFFSET: u32 = ${y(i)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
${o}
${I(a)}

@compute @workgroup_size(${W})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(u,W)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${s};
  let total = rankSum[RANK_SUM_OFFSET];
  let validTotal = total > 0.0 && total == total && abs(total) <= 3.402823466e+38;
  var next = 0.0;
  var difference = 0.0;
  if (!hasOverflow && validTotal) {
    next = workspace[WORKSPACE_OFFSET + index] / total;
    difference = abs(next - output[OUTPUT_OFFSET + index]);
  }
  output[OUTPUT_OFFSET + index] = next;
  ${c}
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-normalize`,source:d,bindings:a,dispatchLayout:u}))}function Vt(e,t){let n=t.input;for(let[r,i]of t.levels.entries()){let a=r===t.levels.length-1&&t.output?t.output:i;Ht(e,{id:`${t.id}-level-${r}`,input:n,output:a,maxComputeWorkgroupsPerDimension:t.state.maxComputeWorkgroupsPerDimension}),n=a}return n}function Ht(e,t){let n={inputValues:{view:t.input,usage:`storage-read`},outputValues:{view:t.output,usage:`storage-write`}},r=Ut(t.input.length,t.maxComputeWorkgroupsPerDimension),i=E(e.device)===`subgroups`,a=i?`let subgroupTotal = subgroupAdd(value);
  if (subgroupInvocationId == 0u) {
    reductionValues[subgroupId] = subgroupTotal;
  }
  workgroupBarrier();
  let subgroupCount = ${W}u / subgroupSize;
  if (subgroupCount > 1u) {
    for (var stride = subgroupCount / 2u; stride > 0u; stride /= 2u) {
      if (localInvocationIndex < stride) {
        reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
      }
      workgroupBarrier();
    }
  }`:`reductionValues[localInvocationIndex] = value;
  workgroupBarrier();

  for (var stride = ${W/2}u; stride > 0u; stride /= 2u) {
    if (localInvocationIndex < stride) {
      reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
    }
    workgroupBarrier();
  }`,o=`
${i?`enable subgroups;
requires subgroup_id;`:``}
const INPUT_COUNT: u32 = ${t.input.length}u;
const OUTPUT_COUNT: u32 = ${t.output.length}u;
const INPUT_OFFSET: u32 = ${y(t.input)}u;
const OUTPUT_OFFSET: u32 = ${y(t.output)}u;
${I(n)}
var<workgroup> reductionValues: array<f32, ${W}>;

@compute @workgroup_size(${W})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  ${i?`@builtin(subgroup_invocation_id) subgroupInvocationId: u32,
  @builtin(subgroup_size) subgroupSize: u32,
  @builtin(subgroup_id) subgroupId: u32,`:``}
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(r,W)}
  if (workgroupIndex >= OUTPUT_COUNT) { return; }
  var value = 0.0;
  if (index < INPUT_COUNT) { value = inputValues[INPUT_OFFSET + index]; }
  ${a}
  if (localInvocationIndex == 0u) {
    outputValues[OUTPUT_OFFSET + workgroupIndex] = reductionValues[0];
  }
}`;e.add(L({id:t.id,source:o,bindings:n,dispatchLayout:r}))}function Ut(e,t){return f(`GPUGraphAlgorithmsPageRank`,e,W,t)}var Wt=.85,Gt=40,Kt=1024,qt=4,Jt=class{id;topology;output;damping;iterations;residual;constructor(e){if(this.id=e.id??`gpu-graph-page-rank`,this.topology=e.topology,this.output=e.output,this.damping=e.damping??Wt,this.iterations=e.iterations??Gt,this.residual=e.residual,this.topology.graph.directed&&!this.topology.reverse)throw Error(`${this.id} directed PageRank requires reverse adjacency`);if(!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw Error(`${this.id} damping must be a finite number between zero and one`);if(!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Kt)throw Error(`${this.id} iterations must be a safe integer between one and 1024`);Yt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.residual&&Yt(this.residual,1,`${this.id} residual`),Xt(this)}addToGraph(e){Ft(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function Yt(e,t,n){if(e.data.length!==1||e.format!==`float32`||e.stride!==1||e.byteStride!==qt||e.rowByteLength!==qt||e.valueLength!==e.length||e.bufferLayout)throw Error(`${n} must contain exactly one packed float32 chunk`);if(e.length!==t)throw Error(`${n} must contain exactly ${t} float32 rows`);let r=e.data[0];if(r.format!==`float32`||r.length!==t||r.stride!==1||r.byteStride!==qt||r.rowByteLength!==qt||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%qt!==0)throw Error(`${n} must contain one packed, float32-aligned chunk`)}function Xt(e){let t=e.topology,n=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],...Zt(t.forward),...t.reverse?Zt(t.reverse):[],t.invalidEdgeCount],r=new Set;for(let e of n)for(let t of e.data)r.add(Qt(t));let i=[{name:`output`,vector:e.output},...e.residual?[{name:`residual`,vector:e.residual}]:[]];for(let{name:t,vector:n}of i){let i=Qt(n.data[0]);if(r.has(i))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);r.add(i)}}function Zt(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function Qt(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var G=256,$t=1e-4;function en(e,t,n){if(e.topology.graph.vertexCount===0&&!e.reset)return;let r=e.topology.graph.directed,i=e.topology.reverse,a={id:e.id,vertexCount:e.topology.graph.vertexCount,seed:e.seed,repulsion:e.repulsion,attraction:e.attraction,gravity:e.gravity,damping:e.damping,maxVelocity:e.maxVelocity,timeStep:e.timeStep,positions:t.importGPUVector(`${e.id}-positions`,e.positions).data[0],velocities:t.importGPUVector(`${e.id}-velocities`,e.velocities).data[0],...e.pinned?{pinned:t.importGPUVector(`${e.id}-pinned`,e.pinned).data[0]}:{},...e.reset?{reset:t.importGPUVector(`${e.id}-reset`,e.reset).data[0]}:{},forwardOffsets:t.importGPUVector(`${e.id}-forward-offsets`,e.topology.forward.offsets).data[0],forwardNeighbors:t.importGPUVector(`${e.id}-forward-neighbors`,e.topology.forward.neighbors).data[0],overflow:t.importGPUVector(`${e.id}-forward-overflow`,e.topology.forward.overflow).data[0],...r&&i?{reverseOffsets:t.importGPUVector(`${e.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:t.importGPUVector(`${e.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:t.importGPUVector(`${e.id}-reverse-overflow`,i.overflow).data[0]}:{},maxComputeWorkgroupsPerDimension:n};if(a.reset&&a.vertexCount>0&&tn(t,a),a.reset&&nn(t,a),a.vertexCount!==0)for(let n=0;n<e.iterationsPerFrame;n++)rn(t,{state:a,iteration:n}),an(t,{state:a,iteration:n})}function tn(e,t){let n=t.reset,r={positions:{view:t.positions,usage:`storage-read-write`},velocities:{view:t.velocities,usage:`storage-write`},reset:{view:n,usage:`storage-read`},overflow:{view:t.overflow,usage:`storage-read`},...t.reverseOverflow?{reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{},...t.pinned?{pinned:{view:t.pinned,usage:`storage-read`}}:{}},i=t.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(t.reverseOverflow)}u;`:``,a=t.pinned?`const PINNED_OFFSET: u32 = ${y(t.pinned)}u;`:``,o=t.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,s=t.pinned?`pinned[PINNED_OFFSET + index] != 0u`:`false`,c=sn(t.vertexCount,t.maxComputeWorkgroupsPerDimension),u=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const SEED: u32 = ${t.seed}u;
const POSITIONS_OFFSET: u32 = ${y(t.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(t.velocities)}u;
const RESET_OFFSET: u32 = ${y(n)}u;
const OVERFLOW_OFFSET: u32 = ${y(t.overflow)}u;
${i}
${a}
${on(r)}

fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  result ^= result >> 16u;
  return result;
}

@compute @workgroup_size(${G})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(c,G)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${o};
  if (hasOverflow || ${s}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;e.add(L({id:`${t.id}-initialize`,source:u,bindings:r,dispatchLayout:c}))}function nn(e,t){let n=t.reset,r={reset:{view:n,usage:`storage-write`}},i=sn(1,t.maxComputeWorkgroupsPerDimension),a=`
const RESET_OFFSET: u32 = ${y(n)}u;
${on(r)}

@compute @workgroup_size(${G})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(i,G)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;e.add(L({id:`${t.id}-clear-reset`,source:a,bindings:r,dispatchLayout:i}))}function rn(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read`},velocities:{view:n.velocities,usage:`storage-read-write`},forwardOffsets:{view:n.forwardOffsets,usage:`storage-read`},forwardNeighbors:{view:n.forwardNeighbors,usage:`storage-read`},overflow:{view:n.overflow,usage:`storage-read`},...n.reverseOffsets&&n.reverseNeighbors&&n.reverseOverflow?{reverseOffsets:{view:n.reverseOffsets,usage:`storage-read`},reverseNeighbors:{view:n.reverseNeighbors,usage:`storage-read`},reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},i=n.reverseOffsets&&n.reverseNeighbors&&n.reverseOverflow?`const REVERSE_CAPACITY: u32 = ${n.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${y(n.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${y(n.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,a=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,o=n.reverseOffsets&&n.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:``,s=Math.ceil(n.vertexCount/G),c=sn(n.vertexCount,n.maxComputeWorkgroupsPerDimension),u=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const TILE_COUNT: u32 = ${s}u;
const FORWARD_CAPACITY: u32 = ${n.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(n.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${y(n.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${y(n.forwardNeighbors)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
const REPULSION: f32 = ${n.repulsion};
const ATTRACTION: f32 = ${n.attraction};
const GRAVITY: f32 = ${n.gravity};
const DAMPING: f32 = ${n.damping};
const MAX_VELOCITY: f32 = ${n.maxVelocity};
const TIME_STEP: f32 = ${n.timeStep};
const MINIMUM_DISTANCE_SQUARED: f32 = ${$t};
${i}
${on(r)}
var<workgroup> tilePositions: array<vec2<f32>, ${G}>;

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${G})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(c,G)}
  if (workgroupIndex >= TILE_COUNT) { return; }
  let isActiveVertex = index < VERTEX_COUNT;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${a};
  var position = vec2<f32>(0.0);
  if (isActiveVertex) { position = readPosition(index); }
  var force = -GRAVITY * position;

  for (var tile = 0u; tile < TILE_COUNT; tile++) {
    let sourceVertex = tile * ${G}u + localInvocationIndex;
    if (sourceVertex < VERTEX_COUNT) {
      tilePositions[localInvocationIndex] = readPosition(sourceVertex);
    } else {
      tilePositions[localInvocationIndex] = vec2<f32>(0.0);
    }
    workgroupBarrier();

    if (isActiveVertex && !hasOverflow) {
      let firstVertex = tile * ${G}u;
      let count = min(${G}u, VERTEX_COUNT - firstVertex);
      for (var localVertex = 0u; localVertex < count; localVertex++) {
        if (firstVertex + localVertex != index) {
          let difference = position - tilePositions[localVertex];
          let distanceSquared = max(dot(difference, difference), MINIMUM_DISTANCE_SQUARED);
          force += REPULSION * difference / distanceSquared;
        }
      }
    }
    workgroupBarrier();
  }

  if (!isActiveVertex) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (hasOverflow) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }

  let first = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index], FORWARD_CAPACITY);
  let last = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u], FORWARD_CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = forwardNeighbors[FORWARD_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }
  ${o}
  let previousVelocity = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previousVelocity + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-forces`,source:u,bindings:r,dispatchLayout:c}))}function an(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read-write`},velocities:{view:n.velocities,usage:`storage-read-write`},overflow:{view:n.overflow,usage:`storage-read`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{},...n.pinned?{pinned:{view:n.pinned,usage:`storage-read`}}:{}},i=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,a=n.pinned?`const PINNED_OFFSET: u32 = ${y(n.pinned)}u;`:``,o=n.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,s=n.pinned?` || pinned[PINNED_OFFSET + index] != 0u`:``,c=sn(n.vertexCount,n.maxComputeWorkgroupsPerDimension),u=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const TIME_STEP: f32 = ${n.timeStep};
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(n.velocities)}u;
const OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
${i}
${a}
${on(r)}

@compute @workgroup_size(${G})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(c,G)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  let blocked = overflow[OVERFLOW_OFFSET] != 0u${o}${s};
  if (blocked) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-integrate`,source:u,bindings:r,dispatchLayout:c}))}function on(e){return Object.entries(e).map(([e,t],n)=>`@group(0) @binding(${n}) var<storage, ${t.usage===`storage-read`?`read`:`read_write`}> ${e}: array<${t.view.format===`uint32`?`u32`:`f32`}>;`).join(`
`)}function sn(e,t){return f(`GPUGraphAlgorithmsForceLayout`,e,G,t)}var cn=0xffffffff,ln=1024,un=4,dn=class{id;topology;positions;velocities;pinned;reset;seed;iterationsPerFrame;repulsion;attraction;gravity;damping;maxVelocity;timeStep;constructor(e){if(this.id=e.id??`gpu-graph-force-layout`,this.topology=e.topology,this.positions=e.positions,this.velocities=e.velocities,this.pinned=e.pinned,this.reset=e.reset,this.seed=e.seed??0,this.iterationsPerFrame=e.iterationsPerFrame??4,this.repulsion=e.repulsion??1,this.attraction=e.attraction??.1,this.gravity=e.gravity??.01,this.damping=e.damping??.9,this.maxVelocity=e.maxVelocity??1,this.timeStep=e.timeStep??1,this.topology.graph.directed&&!this.topology.reverse)throw Error(`${this.id} directed force layout requires reverse adjacency`);if(!Number.isSafeInteger(this.seed)||this.seed<0||this.seed>cn)throw Error(`${this.id} seed must be an unsigned 32-bit integer`);if(!Number.isSafeInteger(this.iterationsPerFrame)||this.iterationsPerFrame<1||this.iterationsPerFrame>ln)throw Error(`${this.id} iterationsPerFrame must be an integer between one and 1024`);if(fn(this.repulsion,`${this.id} repulsion`),fn(this.attraction,`${this.id} attraction`),fn(this.gravity,`${this.id} gravity`),!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw Error(`${this.id} damping must be a finite number between zero and one`);pn(this.maxVelocity,`${this.id} maxVelocity`),pn(this.timeStep,`${this.id} timeStep`);let t=this.topology.graph.vertexCount;mn(this.positions,`float32x2`,t,`${this.id} positions`),mn(this.velocities,`float32x2`,t,`${this.id} velocities`),this.pinned&&mn(this.pinned,`uint32`,t,`${this.id} pinned`),this.reset&&mn(this.reset,`uint32`,1,`${this.id} reset`);let n=_n(this.positions.data[0]).usage,r=s.STORAGE|s.VERTEX;if((n&r)!==r)throw Error(`${this.id} positions require both STORAGE and VERTEX buffer usage`);if((_n(this.velocities.data[0]).usage&s.STORAGE)===0)throw Error(`${this.id} velocities require STORAGE buffer usage`);hn(this)}addToGraph(e){en(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function fn(e,t){if(!Number.isFinite(e)||e<0)throw Error(`${t} must be a finite non-negative number`)}function pn(e,t){if(!Number.isFinite(e)||e<=0)throw Error(`${t} must be a finite positive number`)}function mn(e,t,n,r){let i=t===`float32x2`?2:1,a=i*un;if(e.data.length!==1||e.format!==t||e.stride!==i||e.byteStride!==a||e.rowByteLength!==a||e.valueLength!==e.length||e.bufferLayout)throw Error(`${r} must contain exactly one packed ${t} chunk`);if(e.length!==n)throw Error(`${r} must contain exactly ${n} ${t} rows`);let o=e.data[0];if(o.format!==t||o.length!==n||o.stride!==i||o.byteStride!==a||o.rowByteLength!==a||o.valueLength!==o.length||!Number.isSafeInteger(o.byteOffset)||o.byteOffset<0||o.byteOffset%un!==0)throw Error(`${r} must contain one packed, uint32-aligned ${t} chunk`)}function hn(e){let t=e.topology,n=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],...gn(t.forward),...t.reverse?gn(t.reverse):[],t.invalidEdgeCount],r=new Set;for(let e of n)for(let t of e.data)r.add(_n(t));let i=[{name:`positions`,vector:e.positions},{name:`velocities`,vector:e.velocities},...e.pinned?[{name:`pinned`,vector:e.pinned}]:[],...e.reset?[{name:`reset`,vector:e.reset}]:[]];for(let{name:t,vector:n}of i){let i=_n(n.data[0]);if(r.has(i))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);r.add(i)}}function gn(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function _n(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var K=256,vn=1e-4;function yn(e,t,n){let r=e.layout,i=r.topology.reverse,a={id:e.id,vertexCount:r.topology.graph.vertexCount,cellCount:e.cellCount,gridSize:e.gridSize,bounds:e.bounds,theta:e.theta,nearCellRadius:e.nearCellRadius,seed:r.seed,repulsion:r.repulsion,attraction:r.attraction,gravity:r.gravity,damping:r.damping,maxVelocity:r.maxVelocity,timeStep:r.timeStep,positions:t.importGPUVector(`${e.id}-positions`,r.positions).data[0],velocities:t.importGPUVector(`${e.id}-velocities`,r.velocities).data[0],...r.pinned?{pinned:t.importGPUVector(`${e.id}-pinned`,r.pinned).data[0]}:{},...r.reset?{reset:t.importGPUVector(`${e.id}-reset`,r.reset).data[0]}:{},forwardOffsets:t.importGPUVector(`${e.id}-forward-offsets`,r.topology.forward.offsets).data[0],forwardNeighbors:t.importGPUVector(`${e.id}-forward-neighbors`,r.topology.forward.neighbors).data[0],forwardOverflow:t.importGPUVector(`${e.id}-forward-overflow`,r.topology.forward.overflow).data[0],...r.topology.graph.directed&&i?{reverseOffsets:t.importGPUVector(`${e.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:t.importGPUVector(`${e.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:t.importGPUVector(`${e.id}-reverse-overflow`,i.overflow).data[0]}:{},cellOffsets:t.importGPUVector(`${e.id}-cell-offsets`,e.cellOffsets).data[0],vertexIds:t.importGPUVector(`${e.id}-vertex-ids`,e.vertexIds).data[0],cellCenters:t.importGPUVector(`${e.id}-cell-centers`,e.cellCenters).data[0],count:t.importGPUVector(`${e.id}-index-count`,e.count).data[0],overflow:t.importGPUVector(`${e.id}-index-overflow`,e.overflow).data[0],validity:m(t,`${e.id}-validity`,`uint32`,1),maxComputeWorkgroupsPerDimension:n};a.reset&&a.vertexCount>0&&bn(t,a),a.reset&&xn(t,a);let o=a.vertexCount===0?1:r.iterationsPerFrame;for(let e=0;e<o;e++){let n=new T({id:`${a.id}-iteration-${e}-index`,positions:a.positions,gridSize:a.gridSize,bounds:a.bounds,cellOffsets:a.cellOffsets,objectIds:a.vertexIds,count:a.count,overflow:a.overflow});p(t,C(n,t,a.maxComputeWorkgroupsPerDimension)),Sn(t,{state:a,iteration:e}),Cn(t,{state:a,iteration:e}),a.vertexCount>0&&(wn(t,{state:a,iteration:e}),Tn(t,{state:a,iteration:e}),En(t,{state:a,iteration:e}))}}function bn(e,t){let n=t.reset,r={positions:{view:t.positions,usage:`storage-read-write`},velocities:{view:t.velocities,usage:`storage-write`},reset:{view:n,usage:`storage-read`},forwardOverflow:{view:t.forwardOverflow,usage:`storage-read`},...t.reverseOverflow?{reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{},...t.pinned?{pinned:{view:t.pinned,usage:`storage-read`}}:{}},i=t.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(t.reverseOverflow)}u;`:``,a=t.pinned?`const PINNED_OFFSET: u32 = ${y(t.pinned)}u;`:``,o=t.reverseOverflow?` || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u`:``,s=t.pinned?` || pinned[PINNED_OFFSET + index] != 0u`:``,c=Y(t,t.vertexCount),u=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const SEED: u32 = ${t.seed}u;
const POSITIONS_OFFSET: u32 = ${y(t.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(t.velocities)}u;
const RESET_OFFSET: u32 = ${y(n)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${y(t.forwardOverflow)}u;
${i}
${a}
${q(r)}

fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  result ^= result >> 16u;
  return result;
}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(c,K)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${o}${s}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;e.add(L({id:`${t.id}-initialize`,source:u,bindings:r,dispatchLayout:c}))}function xn(e,t){let n=t.reset,r={reset:{view:n,usage:`storage-write`}},i=Y(t,1),a=`
const RESET_OFFSET: u32 = ${y(n)}u;
${q(r)}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(i,K)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;e.add(L({id:`${t.id}-clear-reset`,source:a,bindings:r,dispatchLayout:i}))}function Sn(e,t){let{state:n}=t,r={count:{view:n.count,usage:`storage-read`},indexOverflow:{view:n.overflow,usage:`storage-read`},forwardOverflow:{view:n.forwardOverflow,usage:`storage-read`},validity:{view:n.validity,usage:`storage-write`},...n.reverseOverflow?{reverseOverflow:{view:n.reverseOverflow,usage:`storage-read`}}:{}},i=n.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${y(n.reverseOverflow)}u;`:``,a=n.reverseOverflow?` && reverseOverflow[REVERSE_OVERFLOW_OFFSET] == 0u`:``,o=Y(n,1),s=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const COUNT_OFFSET: u32 = ${y(n.count)}u;
const INDEX_OVERFLOW_OFFSET: u32 = ${y(n.overflow)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${y(n.forwardOverflow)}u;
const VALIDITY_OFFSET: u32 = ${y(n.validity)}u;
${i}
${q(r)}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(o,K)}
  if (index != 0u) { return; }
  let isValid =
    count[COUNT_OFFSET] == VERTEX_COUNT &&
    indexOverflow[INDEX_OVERFLOW_OFFSET] == 0u &&
    forwardOverflow[FORWARD_OVERFLOW_OFFSET] == 0u${a};
  validity[VALIDITY_OFFSET] = select(0u, 1u, isValid);
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-validate`,source:s,bindings:r,dispatchLayout:o}))}function Cn(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read`},cellOffsets:{view:n.cellOffsets,usage:`storage-read`},vertexIds:{view:n.vertexIds,usage:`storage-read`},cellCenters:{view:n.cellCenters,usage:`storage-write`},validity:{view:n.validity,usage:`storage-read`}},i=Y(n,n.cellCount),a=`
const CELL_COUNT: u32 = ${n.cellCount}u;
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const CAPACITY: u32 = ${n.vertexIds.length}u;
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const CELL_OFFSETS_OFFSET: u32 = ${y(n.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${y(n.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${y(n.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${y(n.validity)}u;
${q(r)}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(i,K)}
  if (index >= CELL_COUNT) { return; }
  var center = vec2<f32>(0.0);
  var mass = 0u;
  if (validity[VALIDITY_OFFSET] != 0u) {
    let first = min(cellOffsets[CELL_OFFSETS_OFFSET + index], CAPACITY);
    let last = min(cellOffsets[CELL_OFFSETS_OFFSET + index + 1u], CAPACITY);
    for (var slot = first; slot < last; slot++) {
      let vertex = vertexIds[VERTEX_IDS_OFFSET + slot];
      if (vertex < VERTEX_COUNT) {
        let positionOffset = POSITIONS_OFFSET + vertex * 2u;
        center += vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
        mass++;
      }
    }
  }
  if (mass > 0u) { center /= f32(mass); }
  let centerOffset = CELL_CENTERS_OFFSET + index * 2u;
  cellCenters[centerOffset] = center.x;
  cellCenters[centerOffset + 1u] = center.y;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-cell-centers`,source:a,bindings:r,dispatchLayout:i}))}function wn(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read`},velocities:{view:n.velocities,usage:`storage-read-write`},cellOffsets:{view:n.cellOffsets,usage:`storage-read`},vertexIds:{view:n.vertexIds,usage:`storage-read`},cellCenters:{view:n.cellCenters,usage:`storage-read`},validity:{view:n.validity,usage:`storage-read`}},i=Y(n,n.vertexCount),a=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const CELL_COUNT: u32 = ${n.cellCount}u;
const WIDTH: u32 = ${n.gridSize[0]}u;
const HEIGHT: u32 = ${n.gridSize[1]}u;
const CAPACITY: u32 = ${n.vertexIds.length}u;
const NEAR_CELL_RADIUS: u32 = ${n.nearCellRadius}u;
const MINIMUM_X: f32 = ${J(n.bounds[0])};
const MINIMUM_Y: f32 = ${J(n.bounds[1])};
const MAXIMUM_X: f32 = ${J(n.bounds[2])};
const MAXIMUM_Y: f32 = ${J(n.bounds[3])};
const THETA: f32 = ${J(n.theta)};
const REPULSION: f32 = ${J(n.repulsion)};
const GRAVITY: f32 = ${J(n.gravity)};
const TIME_STEP: f32 = ${J(n.timeStep)};
const MINIMUM_DISTANCE_SQUARED: f32 = ${vn};
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(n.velocities)}u;
const CELL_OFFSETS_OFFSET: u32 = ${y(n.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${y(n.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${y(n.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${y(n.validity)}u;
${q(r)}

${w}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(i,K)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (validity[VALIDITY_OFFSET] == 0u) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }

  let position = readPosition(index);
  let sourceColumn = getCoordinate(position.x, MINIMUM_X, MAXIMUM_X, WIDTH);
  let sourceRow = getCoordinate(position.y, MINIMUM_Y, MAXIMUM_Y, HEIGHT);
  let cellWidth = (MAXIMUM_X - MINIMUM_X) / f32(WIDTH);
  let cellHeight = (MAXIMUM_Y - MINIMUM_Y) / f32(HEIGHT);
  let cellDiameterSquared = cellWidth * cellWidth + cellHeight * cellHeight;
  var force = -GRAVITY * position;

  for (var cell = 0u; cell < CELL_COUNT; cell++) {
    let first = min(cellOffsets[CELL_OFFSETS_OFFSET + cell], CAPACITY);
    let last = min(cellOffsets[CELL_OFFSETS_OFFSET + cell + 1u], CAPACITY);
    let mass = last - first;
    if (mass == 0u) { continue; }
    let column = cell % WIDTH;
    let row = cell / WIDTH;
    let columnDistance = max(column, sourceColumn) - min(column, sourceColumn);
    let rowDistance = max(row, sourceRow) - min(row, sourceRow);
    let isNear = columnDistance <= NEAR_CELL_RADIUS && rowDistance <= NEAR_CELL_RADIUS;
    let centerOffset = CELL_CENTERS_OFFSET + cell * 2u;
    let center = vec2<f32>(cellCenters[centerOffset], cellCenters[centerOffset + 1u]);
    let centerDifference = position - center;
    let distanceSquared = dot(centerDifference, centerDifference);
    let useMonopole =
      !isNear && THETA > 0.0 && cellDiameterSquared < THETA * THETA * distanceSquared;
    if (useMonopole) {
      force += REPULSION * f32(mass) * centerDifference /
        max(distanceSquared, MINIMUM_DISTANCE_SQUARED);
      continue;
    }
    for (var slot = first; slot < last; slot++) {
      let otherVertex = vertexIds[VERTEX_IDS_OFFSET + slot];
      if (otherVertex >= VERTEX_COUNT || otherVertex == index) { continue; }
      let difference = position - readPosition(otherVertex);
      let separationSquared = max(dot(difference, difference), MINIMUM_DISTANCE_SQUARED);
      force += REPULSION * difference / separationSquared;
    }
  }

  let previous = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  let velocity = previous + force * TIME_STEP;
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-repulsion`,source:a,bindings:r,dispatchLayout:i}))}function Tn(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read`},velocities:{view:n.velocities,usage:`storage-read-write`},forwardOffsets:{view:n.forwardOffsets,usage:`storage-read`},forwardNeighbors:{view:n.forwardNeighbors,usage:`storage-read`},validity:{view:n.validity,usage:`storage-read`},...n.reverseOffsets&&n.reverseNeighbors?{reverseOffsets:{view:n.reverseOffsets,usage:`storage-read`},reverseNeighbors:{view:n.reverseNeighbors,usage:`storage-read`}}:{}},i=n.reverseOffsets&&n.reverseNeighbors?`const REVERSE_CAPACITY: u32 = ${n.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${y(n.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${y(n.reverseNeighbors)}u;`:``,a=n.reverseOffsets&&n.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:``,o=Y(n,n.vertexCount),s=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${n.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(n.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${y(n.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${y(n.forwardNeighbors)}u;
const VALIDITY_OFFSET: u32 = ${y(n.validity)}u;
const ATTRACTION: f32 = ${J(n.attraction)};
const DAMPING: f32 = ${J(n.damping)};
const MAX_VELOCITY: f32 = ${J(n.maxVelocity)};
const TIME_STEP: f32 = ${J(n.timeStep)};
${i}
${q(r)}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(o,K)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (validity[VALIDITY_OFFSET] == 0u) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let position = readPosition(index);
  var force = vec2<f32>(0.0);
  let first = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index], FORWARD_CAPACITY);
  let last = min(forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u], FORWARD_CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = forwardNeighbors[FORWARD_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }
  ${a}
  let previous = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previous + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-attraction`,source:s,bindings:r,dispatchLayout:o}))}function En(e,t){let{state:n}=t,r={positions:{view:n.positions,usage:`storage-read-write`},velocities:{view:n.velocities,usage:`storage-read-write`},validity:{view:n.validity,usage:`storage-read`},...n.pinned?{pinned:{view:n.pinned,usage:`storage-read`}}:{}},i=n.pinned?`const PINNED_OFFSET: u32 = ${y(n.pinned)}u;`:``,a=n.pinned?` || pinned[PINNED_OFFSET + index] != 0u`:``,o=Y(n,n.vertexCount),s=`
const VERTEX_COUNT: u32 = ${n.vertexCount}u;
const POSITIONS_OFFSET: u32 = ${y(n.positions)}u;
const VELOCITIES_OFFSET: u32 = ${y(n.velocities)}u;
const VALIDITY_OFFSET: u32 = ${y(n.validity)}u;
const TIME_STEP: f32 = ${J(n.timeStep)};
${i}
${q(r)}

@compute @workgroup_size(${K})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${l(o,K)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (validity[VALIDITY_OFFSET] == 0u${a}) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;e.add(L({id:`${n.id}-iteration-${t.iteration}-integrate`,source:s,bindings:r,dispatchLayout:o}))}function q(e){return Object.entries(e).map(([e,t],n)=>`@group(0) @binding(${n}) var<storage, ${t.usage===`storage-read`?`read`:`read_write`}> ${e}: array<${t.view.format===`uint32`?`u32`:`f32`}>;`).join(`
`)}function J(e){let t=`${Math.fround(e)}`;return t.includes(`.`)||t.includes(`e`)?t:`${t}.0`}function Y(e,t){return Dn(t,e.maxComputeWorkgroupsPerDimension)}function Dn(e,t){return f(`GPUGraphAlgorithmsSpatialForceLayout`,e,K,t)}var On=0xffffffff,kn=4,An=class{id;layout;gridSize;bounds;theta;nearCellRadius;cellCount;cellOffsets;vertexIds;cellCenters;count;overflow;constructor(e){if(this.id=e.id??`gpu-graph-spatial-force-layout`,this.layout=e.layout,this.gridSize=e.gridSize,this.bounds=e.bounds,this.theta=e.theta??.6,this.nearCellRadius=e.nearCellRadius??1,this.cellOffsets=e.cellOffsets,this.vertexIds=e.vertexIds,this.cellCenters=e.cellCenters,this.count=e.count,this.overflow=e.overflow,this.gridSize.length!==2||this.gridSize.some(e=>!Number.isSafeInteger(e)||e<1))throw Error(`${this.id} gridSize requires two positive integer dimensions`);let t=this.gridSize[0]*this.gridSize[1];if(!Number.isSafeInteger(t)||t>=On)throw Error(`${this.id} grid cell count and trailing offset must fit in uint32`);if(this.cellCount=t,this.bounds.length!==4||!this.bounds.every(Number.isFinite)||this.bounds[0]>=this.bounds[2]||this.bounds[1]>=this.bounds[3])throw Error(`${this.id} bounds require finite, strictly increasing x and y extents`);if(!Number.isFinite(this.theta)||this.theta<0)throw Error(`${this.id} theta must be a finite non-negative number`);if(!Number.isSafeInteger(this.nearCellRadius)||this.nearCellRadius<0||this.nearCellRadius>On)throw Error(`${this.id} nearCellRadius must be a non-negative uint32`);jn(this.cellOffsets,`uint32`,`${this.id} cellOffsets`,t+1),jn(this.vertexIds,`uint32`,`${this.id} vertexIds`),jn(this.cellCenters,`float32x2`,`${this.id} cellCenters`,t),jn(this.count,`uint32`,`${this.id} count`,1),jn(this.overflow,`uint32`,`${this.id} overflow`,1),Mn(this)}addToGraph(e){yn(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function jn(e,t,n,r){let i=t===`float32x2`?2:1,a=i*kn;if(e.data.length!==1||e.format!==t||e.stride!==i||e.byteStride!==a||e.rowByteLength!==a||e.valueLength!==e.length||e.bufferLayout||!Number.isSafeInteger(e.length)||e.length<0||e.length>On)throw Error(`${n} must contain exactly one packed ${t} chunk`);if(r!==void 0&&e.length!==r)throw Error(`${n} must contain exactly ${r} ${t} rows`);let o=e.data[0];if(o.format!==t||o.length!==e.length||o.stride!==i||o.byteStride!==a||o.rowByteLength!==a||o.valueLength!==o.length||!Number.isSafeInteger(o.byteOffset)||o.byteOffset<0||o.byteOffset%kn!==0)throw Error(`${n} must contain one packed, uint32-aligned ${t} chunk`)}function Mn(e){let t=e.layout,n=t.topology,r=[n.graph.sourceVertices,n.graph.targetVertices,...n.graph.edgeWeights?[n.graph.edgeWeights]:[],...n.graph.edgeIds?[n.graph.edgeIds]:[],...Nn(n.forward),...n.reverse?Nn(n.reverse):[],n.invalidEdgeCount,t.positions,t.velocities,...t.pinned?[t.pinned]:[],...t.reset?[t.reset]:[]],i=new Set;for(let e of r)for(let t of e.data)i.add(Pn(t));let a=[{name:`cellOffsets`,vector:e.cellOffsets},{name:`vertexIds`,vector:e.vertexIds},{name:`cellCenters`,vector:e.cellCenters},{name:`count`,vector:e.count},{name:`overflow`,vector:e.overflow}];for(let{name:t,vector:n}of a){let r=Pn(n.data[0]);if(i.has(r))throw Error(`${e.id} ${t} must use a distinct physical buffer allocation`);i.add(r)}}function Nn(e){return[e.offsets,e.neighbors,e.edgeIds,...e.edgeWeights?[e.edgeWeights]:[],e.count,e.overflow]}function Pn(e){return e.buffer instanceof x?e.buffer.buffer:e.buffer}var Fn=4,In=8,Ln=2,Rn=512,zn=16384,Bn=65536,Vn=65536,Hn=[-2,-2,2,2],Un=.1,Wn=class{id=`gpu-graph-deck-effect`;props={};useInPicking=!1;device;dataset;graph;topology;degree;pageRank;components;communities;search;layout;spatialLayout;activeLayoutMode;renderMode;renderedVertexCount;renderedEdgeCount;analysisGraph;searchGraph;frameGraph;layoutPaused=!1;buffers=[];vectors=[];seeds;seedCount;activeDepth;pinned;reset;pinnedVertices=new Set;onStats;analysisStages;selectedVertex=0;neighborhoodDepth=Ln;completedAnalysisStages=0;searchPending=!0;frameCount=0;previousFrameTime=0;analysisEncodeMilliseconds=0;smoothedFramesPerSecond=0;destroyed=!1;constructor(e,t,n={}){if(e.type!==`webgpu`)throw Error(`GraphExplorerEffect requires WebGPU`);this.device=e,this.dataset=t,this.onStats=n.onStats;let r=t.sourceChunks.reduce((e,t)=>e+t.length,0),i=Math.max(t.vertexCount*8,r*Fn);if(i>e.limits.maxStorageBufferBindingSize||i>e.limits.maxBufferSize)throw Error(`Graph population exceeds the current WebGPU adapter buffer limits`);let a=t.vertexCount>=zn;if(this.activeLayoutMode=n.layoutMode===`sampled`||a?`sampled`:n.layoutMode===`spatial`||t.vertexCount>Rn?`spatial`:`exact`,this.activeLayoutMode===`sampled`&&!n.addSampledLayoutToGraph)throw Error(`Sampled graph layout requires a caller-provided GPU contributor`);this.renderMode=n.pointMode??t.vertexCount>=Bn?`points`:`circles`,this.renderedVertexCount=t.vertexCount;let o=Math.max(0,Math.floor(n.maxVisibleEdges??Vn));if(this.graph=new ae({vertexCount:t.vertexCount,directed:!0,sourceVertices:this.createChunkedVector(`source-vertices`,t.sourceChunks),targetVertices:this.createChunkedVector(`target-vertices`,t.targetChunks)}),this.renderedEdgeCount=Math.min(this.graph.edgeCount,o),this.topology=new xe({id:`gpu-graph-deck-topology`,graph:this.graph,forward:this.createAdjacency(`forward`,t.vertexCount,this.graph.edgeCount),reverse:this.createAdjacency(`reverse`,t.vertexCount,this.graph.edgeCount),invalidEdgeCount:this.createScalarVector(`invalid-edges`,`uint32`,1)}),this.degree=new Me({id:`gpu-graph-deck-degree`,topology:this.topology,output:this.createScalarVector(`degrees`,`uint32`,t.vertexCount)}),this.pageRank=new Jt({id:`gpu-graph-deck-page-rank`,topology:this.topology,output:this.createScalarVector(`importance`,`float32`,t.vertexCount),iterations:a?2:12}),this.components=new pt({id:`gpu-graph-deck-components`,topology:this.topology,output:this.createScalarVector(`components`,`uint32`,t.vertexCount),iterations:a?2:16}),this.communities=new At({id:`gpu-graph-deck-communities`,topology:this.topology,output:this.createScalarVector(`communities`,`uint32`,t.vertexCount),iterations:a?2:8}),this.seeds=this.createScalarVector(`seeds`,`uint32`,1,Uint32Array.of(0)),this.seedCount=this.createScalarVector(`seed-count`,`uint32`,1,Uint32Array.of(1)),this.activeDepth=this.createScalarVector(`active-depth`,`uint32`,1,Uint32Array.of(Ln)),this.search=new qe({id:`gpu-graph-deck-neighborhood`,topology:this.topology,seeds:this.seeds,seedCount:this.seedCount,distances:this.createScalarVector(`distances`,`uint32`,t.vertexCount),predecessors:this.createScalarVector(`predecessors`,`uint32`,t.vertexCount),mask:this.createScalarVector(`selection-mask`,`uint32`,t.vertexCount),maxDepth:In,activeDepth:this.activeDepth,direction:`both`}),this.pinned=this.createScalarVector(`pinned`,`uint32`,t.vertexCount),this.reset=this.createScalarVector(`reset`,`uint32`,1,Uint32Array.of(0)),this.layout=new dn({id:`gpu-graph-deck-force-layout`,topology:this.topology,positions:this.createCoordinateVector(`positions`,t.positions,s.VERTEX),velocities:this.createCoordinateVector(`velocities`,t.velocities),pinned:this.pinned,reset:this.reset,seed:439041101,iterationsPerFrame:this.activeLayoutMode===`exact`?2:1,repulsion:this.activeLayoutMode===`sampled`?.0015:.005*Math.min(1,128/t.vertexCount),attraction:this.activeLayoutMode===`sampled`?.04:.045,gravity:this.activeLayoutMode===`sampled`?.005:.025,damping:this.activeLayoutMode===`sampled`?.9:.85,maxVelocity:this.activeLayoutMode===`sampled`?.02:this.activeLayoutMode===`spatial`?.025:.045}),this.activeLayoutMode===`spatial`){let e=Gn(t.vertexCount),n=e[0]*e[1];this.spatialLayout=new An({id:`gpu-graph-deck-spatial-layout`,layout:this.layout,gridSize:e,bounds:Hn,theta:.65,nearCellRadius:1,cellOffsets:this.createScalarVector(`spatial-cell-offsets`,`uint32`,n+1),vertexIds:this.createScalarVector(`spatial-vertex-ids`,`uint32`,t.vertexCount),cellCenters:this.createCoordinateVector(`spatial-cell-centers`,new Float32Array(n*2)),count:this.createScalarVector(`spatial-count`,`uint32`,1),overflow:this.createScalarVector(`spatial-overflow`,`uint32`,1)})}let c=new u(e,{id:`gpu-graph-deck-analysis`});if(this.topology.addToGraph(c),this.degree.addToGraph(c),a||(this.components.addToGraph(c),this.communities.addToGraph(c),this.pageRank.addToGraph(c)),this.analysisGraph=c.compile(),this.analysisStages=[this.analysisGraph],a)for(let[t,n]of[[`components`,this.components],[`communities`,this.communities],[`page-rank`,this.pageRank]]){let r=new u(e,{id:`gpu-graph-deck-${t}-analysis`});n.addToGraph(r),this.analysisStages.push(r.compile())}let l=new u(e,{id:`gpu-graph-deck-frame`}),d=new u(e,{id:`gpu-graph-deck-selection`});this.search.addToGraph(d),this.searchGraph=d.compile(),this.activeLayoutMode===`sampled`?n.addSampledLayoutToGraph(l,this.layout):this.spatialLayout?this.spatialLayout.addToGraph(l):this.layout.addToGraph(l),this.frameGraph=l.compile()}get positions(){return this.getVectorBuffer(this.layout.positions)}get importance(){return this.getVectorBuffer(this.pageRank.output)}get componentLabels(){return this.getVectorBuffer(this.components.output)}get communityLabels(){return this.getVectorBuffer(this.communities.output)}get degreeValues(){return this.getVectorBuffer(this.degree.output)}get distances(){return this.getVectorBuffer(this.search.distances)}get selectionMask(){return this.getVectorBuffer(this.search.mask)}get currentSelection(){return this.selectedVertex}get currentNeighborhoodDepth(){return this.neighborhoodDepth}setup(e){}preRender(e){if(this.destroyed||!e.viewports[0])return;let t=!1;if(this.completedAnalysisStages<this.analysisStages.length){let e=this.analysisStages[this.completedAnalysisStages].encode(this.device.commandEncoder,{parameters:void 0});this.analysisEncodeMilliseconds+=e.stats.cpuEncodeTimeMilliseconds,this.completedAnalysisStages++,t=!0}if(this.searchGraph&&this.searchPending&&this.completedAnalysisStages>0&&(this.searchGraph.encode(this.device.commandEncoder,{parameters:void 0}),this.searchPending=!1),this.layoutPaused){t&&this.publishStats(0);return}let n=this.frameGraph.encode(this.device.commandEncoder,{parameters:void 0});this.frameCount++;let r=performance.now();if(this.previousFrameTime>0&&r>this.previousFrameTime){let e=1e3/(r-this.previousFrameTime);this.smoothedFramesPerSecond=this.smoothedFramesPerSecond===0?e:this.smoothedFramesPerSecond*.85+e*.15}this.previousFrameTime=r,(this.frameCount===1||t||this.frameCount%10==0)&&this.publishStats(n.stats.cpuEncodeTimeMilliseconds)}setSelectedVertex(e){(e===null||this.isValidVertex(e))&&(this.selectedVertex=e,e===null?this.getVectorBuffer(this.seedCount).write(Uint32Array.of(0)):(this.getVectorBuffer(this.seeds).write(Uint32Array.of(e)),this.getVectorBuffer(this.seedCount).write(Uint32Array.of(1))),this.searchPending=!0)}setNeighborhoodDepth(e){this.neighborhoodDepth=Math.max(0,Math.min(In,Math.round(e))),this.getVectorBuffer(this.activeDepth).write(Uint32Array.of(this.neighborhoodDepth)),this.searchPending=!0}setPinnedVertex(e,t){this.isValidVertex(e)&&(this.getVectorBuffer(this.pinned).write(Uint32Array.of(+!!t),e*Fn),t?this.pinnedVertices.add(e):this.pinnedVertices.delete(e))}isVertexPinned(e){return this.pinnedVertices.has(e)}setVertexPosition(e,t){if(!this.isValidVertex(e)||!t.every(Number.isFinite))return;let n=this.spatialLayout?t.map((e,t)=>Math.min(Hn[t+2]-Un,Math.max(Hn[t]+Un,e))):t;this.positions.write(Float32Array.from(n),e*2*Fn),this.getVectorBuffer(this.layout.velocities).write(Float32Array.of(0,0),e*2*Fn)}clearPins(){this.getVectorBuffer(this.pinned).write(new Uint32Array(this.graph.vertexCount)),this.pinnedVertices.clear()}requestReset(){this.getVectorBuffer(this.reset).write(Uint32Array.of(1))}cleanup(e){if(!this.destroyed){this.destroyed=!0;for(let e of this.analysisStages)e.destroy();this.searchGraph?.destroy(),this.frameGraph.destroy();for(let e of this.vectors.reverse())e.destroy();for(let e of this.buffers.reverse())e.destroy()}}isValidVertex(e){return Number.isSafeInteger(e)&&e>=0&&e<this.graph.vertexCount}publishStats(e){if(!this.onStats)return;let t=this.spatialLayout,n=t?[t.cellOffsets,t.vertexIds,t.cellCenters,t.count,t.overflow].reduce((e,t)=>e+this.getVectorBuffer(t).byteLength,0):0;this.onStats({vertexCount:this.graph.vertexCount,edgeCount:this.graph.edgeCount,renderedVertexCount:this.renderedVertexCount,renderedEdgeCount:this.renderedEdgeCount,frameCount:this.frameCount,layoutMode:this.activeLayoutMode,renderMode:this.renderMode,gridCellCount:t?.cellCount??0,residentBufferBytes:this.buffers.reduce((e,t)=>e+t.byteLength,0),transientBufferBytes:this.analysisStages.reduce((e,t)=>e+t.stats.physicalTransientBytes,0)+(this.searchGraph?.stats.physicalTransientBytes??0)+this.frameGraph.stats.physicalTransientBytes,spatialIndexBytes:n,analysisNodeCount:this.analysisStages.reduce((e,t)=>e+t.stats.nodeOrder.length,0),frameNodeCount:this.frameGraph.stats.nodeOrder.length,analysisEncodeMilliseconds:this.analysisEncodeMilliseconds,frameEncodeMilliseconds:e,framesPerSecond:this.smoothedFramesPerSecond,completedAnalysisStages:this.completedAnalysisStages,totalAnalysisStages:this.analysisStages.length,pageRankIterations:this.pageRank.iterations,componentIterations:this.components.iterations,communityIterations:this.communities.iterations})}createChunkedVector(e,t){let n=t.map((t,n)=>{let r=this.device.createBuffer({id:`gpu-graph-deck-${e}-${n}`,data:t.length===0?new Uint32Array(1):t,usage:s.STORAGE|s.COPY_DST});return this.buffers.push(r),new b({buffer:r,format:`uint32`,length:t.length,bufferOwnership:`borrow`})}),r=new S({type:`data`,name:e,format:`uint32`,data:n,ownsData:!1});return this.vectors.push(r),r}createScalarVector(e,t,n,r){let i=this.device.createBuffer({id:`gpu-graph-deck-${e}`,byteLength:Math.max(n,1)*Fn,usage:s.STORAGE|s.COPY_SRC|s.COPY_DST});r?.length&&i.write(r),this.buffers.push(i);let a=new S({type:`buffer`,name:e,format:t,buffer:i,length:n,ownsBuffer:!1});return this.vectors.push(a),a}createCoordinateVector(e,t,n=0){let r=this.device.createBuffer({id:`gpu-graph-deck-${e}`,data:t,usage:s.STORAGE|s.COPY_DST|s.COPY_SRC|n});this.buffers.push(r);let i=new S({type:`buffer`,name:e,format:`float32x2`,buffer:r,length:t.length/2,ownsBuffer:!1});return this.vectors.push(i),i}createAdjacency(e,t,n){return{offsets:this.createScalarVector(`${e}-offsets`,`uint32`,t+1),neighbors:this.createScalarVector(`${e}-neighbors`,`uint32`,n),edgeIds:this.createScalarVector(`${e}-edge-ids`,`uint32`,n),count:this.createScalarVector(`${e}-count`,`uint32`,1),overflow:this.createScalarVector(`${e}-overflow`,`uint32`,1)}}getVectorBuffer(e){return e.data[0].buffer}};function Gn(e){let t=Math.max(4,Math.min(32,Math.ceil(Math.sqrt(3)*e**.25)));return[t,t]}var X=[128,256,512,1024,2048,4096,8192,16384,32768,65536,131072,262144,524288,1048576],Kn=1024,qn=16384,Jn=65536;function Yn(e=128){if(!Number.isSafeInteger(e)||e<8)throw Error(`Graph explorer requires at least eight graph vertices`);let t=new Float32Array(e*2),n=new Float32Array(e*2),r=1;for(let t=0;t<4;t++){let n=Math.floor(t*e/4),i=Math.floor((t+1)*e/4)-n-Number(t===3);i>=2&&(r+=i*(i>3?2:1),r+=Math.min(48,Math.floor((i-1)/4)))}let i=new Uint32Array(r),a=new Uint32Array(r),o=0;for(let n=0;n<4;n++){let r=Math.floor(n*e/4),s=Math.floor((n+1)*e/4),c=n===3?s-1:s,l=c-r,u=n%2==0?-.52:.52,d=n<2?-.43:.43;for(let n=r;n<s;n++){let s=n-r,f=s*2.399963229728653,p=e>=16384?Math.sqrt((s+.5)/Math.max(l,1))*.38:.11+s%7*.016;t[n*2]=u+Math.cos(f)*p,t[n*2+1]=d+Math.sin(f)*p,n>=c||l<2||(i[o]=n,a[o]=r+(s+1)%l,o++,l>3&&(i[o]=n,a[o]=r+(s+3)%l,o++),s>0&&s%4==0&&s<=192&&(i[o]=n,a[o]=r,o++))}}i[o]=0,a[o]=Math.floor(e/4);let s=Math.ceil(r/2);return{vertexCount:e,sourceChunks:[i.subarray(0,s),i.subarray(s,s),i.subarray(s)],targetChunks:[a.subarray(0,s),a.subarray(s,s),a.subarray(s)],positions:t,velocities:n}}var Z=256,Xn=4;function Zn(e,t){let n=t.topology.graph,r=n.directed?t.topology.reverse:void 0,i={layout:t,vertexCount:n.vertexCount,positions:e.importGPUVector(`${t.id}-sampled-positions`,t.positions).data[0],velocities:e.importGPUVector(`${t.id}-sampled-velocities`,t.velocities).data[0],forwardOffsets:e.importGPUVector(`${t.id}-sampled-forward-offsets`,t.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-sampled-forward-neighbors`,t.topology.forward.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-sampled-forward-overflow`,t.topology.forward.overflow).data[0],...r?{reverseOffsets:e.importGPUVector(`${t.id}-sampled-reverse-offsets`,r.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-sampled-reverse-neighbors`,r.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-sampled-reverse-overflow`,r.overflow).data[0]}:{},...t.pinned?{pinned:e.importGPUVector(`${t.id}-sampled-pinned`,t.pinned).data[0]}:{},...t.reset?{reset:e.importGPUVector(`${t.id}-sampled-reset`,t.reset).data[0]}:{}};if(i.reset&&(i.vertexCount>0&&Qn(e,i),$n(e,i)),i.vertexCount!==0)for(let n=0;n<t.iterationsPerFrame;n++)er(e,i,n),tr(e,i,n)}function Qn(e,t){let n={positions:{view:t.positions,usage:`storage-read-write`},velocities:{view:t.velocities,usage:`storage-write`},reset:{view:t.reset,usage:`storage-read`},overflow:{view:t.overflow,usage:`storage-read`},...t.reverseOverflow?{reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{},...t.pinned?{pinned:{view:t.pinned,usage:`storage-read`}}:{}},r=t.reverseOverflow?` || reverseOverflow[${Q(t.reverseOverflow)}u] != 0u`:``,i=t.pinned?` || pinned[${Q(t.pinned)}u + index] != 0u`:``,a=`
${rr(n)}
${ir(e,t.vertexCount)}
${ar(t.vertexCount,t.layout.seed)}
@compute @workgroup_size(${Z})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${t.vertexCount}u || reset[${Q(t.reset)}u] == 0u) { return; }
  let velocityIndex = ${Q(t.velocities)}u + index * 2u;
  velocities[velocityIndex] = 0.0;
  velocities[velocityIndex + 1u] = 0.0;
  if (overflow[${Q(t.overflow)}u] != 0u${r}${i}) { return; }
  let positionIndex = ${Q(t.positions)}u + index * 2u;
  let anchor = getCommunityAnchor(index);
  positions[positionIndex] = anchor.x;
  positions[positionIndex + 1u] = anchor.y;
}`;nr(e,`${t.layout.id}-sampled-initialize`,a,n,t.vertexCount)}function $n(e,t){let n={reset:{view:t.reset,usage:`storage-write`}},r=`
${rr(n)}
@compute @workgroup_size(${Z})
fn main(@builtin(global_invocation_id) globalId: vec3<u32>) {
  if (globalId.x == 0u) { reset[${Q(t.reset)}u] = 0u; }
}`;nr(e,`${t.layout.id}-sampled-clear-reset`,r,n,1)}function er(e,t,n){let r={positions:{view:t.positions,usage:`storage-read`},velocities:{view:t.velocities,usage:`storage-read-write`},forwardOffsets:{view:t.forwardOffsets,usage:`storage-read`},forwardNeighbors:{view:t.forwardNeighbors,usage:`storage-read`},overflow:{view:t.overflow,usage:`storage-read`},...t.reverseOffsets&&t.reverseNeighbors&&t.reverseOverflow?{reverseOffsets:{view:t.reverseOffsets,usage:`storage-read`},reverseNeighbors:{view:t.reverseNeighbors,usage:`storage-read`},reverseOverflow:{view:t.reverseOverflow,usage:`storage-read`}}:{}},i=t.reverseOverflow?` || reverseOverflow[${Q(t.reverseOverflow)}u] != 0u`:``,a=t.reverseOffsets&&t.reverseNeighbors?`
  let reverseFirst = min(reverseOffsets[${Q(t.reverseOffsets)}u + index],
    ${t.reverseNeighbors.length}u);
  let reverseLast = min(reverseOffsets[${Q(t.reverseOffsets)}u + index + 1u],
    ${t.reverseNeighbors.length}u);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let otherVertex = reverseNeighbors[${Q(t.reverseNeighbors)}u + slot];
    if (otherVertex < ${t.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }`:``,o=`
${rr(r)}
${ir(e,t.vertexCount)}
${ar(t.vertexCount,t.layout.seed)}
fn readPosition(vertex: u32) -> vec2<f32> {
  let offset = ${Q(t.positions)}u + vertex * 2u;
  return vec2<f32>(positions[offset], positions[offset + 1u]);
}
fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  return result ^ (result >> 16u);
}
@compute @workgroup_size(${Z})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${t.vertexCount}u) { return; }
  let velocityIndex = ${Q(t.velocities)}u + index * 2u;
  if (overflow[${Q(t.overflow)}u] != 0u${i}) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }
  let position = readPosition(index);
  let anchor = getCommunityAnchor(index);
  var force = (anchor - position) * 0.12 - ${$(t.layout.gravity)} * position;
  for (var sampleIndex = 0u; sampleIndex < ${Xn}u; sampleIndex++) {
    let otherVertex = hash(index ^ (${t.layout.seed}u + sampleIndex * 0x9e3779b9u)) %
      ${t.vertexCount}u;
    if (otherVertex != index) {
      let difference = position - readPosition(otherVertex);
      force += ${$(t.layout.repulsion)} * difference /
        max(dot(difference, difference), 0.0001);
    }
  }
  let first = min(forwardOffsets[${Q(t.forwardOffsets)}u + index],
    ${t.forwardNeighbors.length}u);
  let last = min(forwardOffsets[${Q(t.forwardOffsets)}u + index + 1u],
    ${t.forwardNeighbors.length}u);
  var neighborDisplacement = vec2<f32>(0.0);
  var neighborCount = 0u;
  for (var slot = first; slot < last; slot++) {
    let otherVertex = forwardNeighbors[${Q(t.forwardNeighbors)}u + slot];
    if (otherVertex < ${t.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }
  ${a}
  force += ${$(t.layout.attraction)} * neighborDisplacement /
    max(f32(neighborCount), 1.0);
  var velocity =
    (vec2<f32>(velocities[velocityIndex], velocities[velocityIndex + 1u]) +
      force * ${$(t.layout.timeStep)}) * ${$(t.layout.damping)};
  let speed = length(velocity);
  if (speed > ${$(t.layout.maxVelocity)}) {
    velocity *= ${$(t.layout.maxVelocity)} / speed;
  }
  velocities[velocityIndex] = velocity.x;
  velocities[velocityIndex + 1u] = velocity.y;
}`;nr(e,`${t.layout.id}-sampled-force-${n}`,o,r,t.vertexCount)}function tr(e,t,n){let r={positions:{view:t.positions,usage:`storage-read-write`},velocities:{view:t.velocities,usage:`storage-read-write`},...t.pinned?{pinned:{view:t.pinned,usage:`storage-read`}}:{}},i=t.pinned?`
  if (pinned[${Q(t.pinned)}u + index] != 0u) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }`:``,a=`
${rr(r)}
${ir(e,t.vertexCount)}
@compute @workgroup_size(${Z})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${t.vertexCount}u) { return; }
  let velocityIndex = ${Q(t.velocities)}u + index * 2u;
  ${i}
  let positionIndex = ${Q(t.positions)}u + index * 2u;
  positions[positionIndex] += velocities[velocityIndex] * ${$(t.layout.timeStep)};
  positions[positionIndex + 1u] += velocities[velocityIndex + 1u] *
    ${$(t.layout.timeStep)};
}`;nr(e,`${t.layout.id}-sampled-integrate-${n}`,a,r,t.vertexCount)}function nr(e,t,r,i,a){let o=or(e,a);e.addComputePass({id:t,resources:Object.values(i).map(({view:e,usage:t})=>({buffer:e,usage:t})),compile:({device:e})=>{let a=new n(e,{id:t,source:r,shaderLayout:{bindings:Object.keys(i).map((e,t)=>({name:e,type:`storage`,group:0,location:t}))}});return{encode:({computePass:e,getBuffer:t})=>{let n={};for(let[e,r]of Object.entries(i))n[e]=t(r.view);a.setBindings(n),a.dispatch(e,o[0],o[1],o[2])},destroy:()=>a.destroy()}}})}function rr(e){return Object.entries(e).map(([e,t],n)=>`@group(0) @binding(${n}) var<storage, ${t.usage===`storage-read`?`read`:`read_write`}> ${e}: array<${t.view.format===`uint32`?`u32`:`f32`}>;`).join(`
`)}function ir(e,t){let n=or(e,t);return`
fn getInvocationIndex(workgroupId: vec3<u32>, localInvocationIndex: u32) -> u32 {
  return ((workgroupId.z * ${n[1]}u + workgroupId.y) * ${n[0]}u +
    workgroupId.x) * ${Z}u + localInvocationIndex;
}`}function ar(e,t){return`
fn getCommunityAnchor(vertex: u32) -> vec2<f32> {
  let community = min((vertex * 4u) / ${e}u, 3u);
  let first = (community * ${e}u) / 4u;
  let next = ((community + 1u) * ${e}u) / 4u;
  let localIndex = vertex - first;
  let population = max(next - first, 1u);
  let radius = sqrt((f32(localIndex) + 0.5) / f32(population)) * 0.38;
  let angle = f32(localIndex) * 2.39996323 + f32(${t}u & 255u) * 0.003;
  let centerX = select(-0.52, 0.52, (community & 1u) != 0u);
  let centerY = select(-0.43, 0.43, community >= 2u);
  return vec2<f32>(centerX + cos(angle) * radius, centerY + sin(angle) * radius);
}`}function or(e,t){let n=Math.max(1,Math.ceil(t/Z)),r=e.device.limits.maxComputeWorkgroupsPerDimension,i=Math.min(n,r),a=Math.min(Math.ceil(n/i),r),o=Math.ceil(n/(i*a));if(o>r)throw Error(`Graph explorer sampled layout exceeds bounded GPU dispatch`);return[i,a,o]}function Q(e){return e.byteOffset/Uint32Array.BYTES_PER_ELEMENT}function $(e){return Number.isInteger(e)?`${e}.0`:`${e}`}function sr(e,t){let n=document.createElement(`section`);n.setAttribute(`aria-label`,`GPU graph explorer controls and live diagnostics`),n.setAttribute(`data-gpu-graph-inspector`,``),Object.assign(n.style,{position:`absolute`,left:`18px`,top:`76px`,zIndex:`2`,width:`min(324px, calc(100% - 36px))`,maxHeight:`calc(100% - 94px)`,overflowY:`auto`,boxSizing:`border-box`,padding:`16px`,borderRadius:`16px`,background:`linear-gradient(160deg, rgba(11, 18, 38, 0.96), rgba(8, 13, 27, 0.92))`,border:`1px solid rgba(113, 161, 242, 0.24)`,boxShadow:`0 18px 55px rgba(0, 0, 0, 0.34)`,backdropFilter:`blur(16px)`,pointerEvents:`auto`,touchAction:`auto`,color:`#edf4ff`,font:`12px/1.48 system-ui, sans-serif`});let r=Math.max(0,X.indexOf(Kn));n.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <strong style="font-size:16px;letter-spacing:-.25px">Graph Observatory</strong>
      <span style="padding:3px 8px;border-radius:99px;background:#123a45;color:#80eadb;
        font-size:10px;font-weight:700;letter-spacing:.4px">LIVE GPU</span>
    </div>
    <p style="margin:7px 0 14px;color:#a9b8d0">Resident graph analytics and direct
      deck.gl rendering. No per-frame graph readback.</p>

    <label style="display:block;margin-bottom:13px">
      <span style="display:flex;justify-content:space-between;color:#b9c8df">Graph size
        <strong data-gpu-graph-size-value style="color:#8ccfff">1,024</strong>
      </span>
      <input data-gpu-graph-size aria-label="Graph vertex count" type="range" min="0"
        max="${X.length-1}" step="1"
        value="${r}" style="width:100%;margin:8px 0 0;accent-color:#76bbff" />
      <span style="display:flex;justify-content:space-between;color:#8798b2;font-size:10px">
        <span>128</span>
        <span>${X[X.length-1].toLocaleString()} vertices</span>
      </span>
    </label>

    <div style="display:flex;align-items:center;justify-content:space-between;margin:-5px 0 12px">
      <button data-gpu-graph-size-decrease type="button"
        aria-label="Decrease graph population">−</button>
      <span style="font-size:10px;color:#8798b2">14 actual resident graph populations</span>
      <button data-gpu-graph-size-increase type="button"
        aria-label="Increase graph population">+</button>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:11px">
      <label>Color by
        <select data-gpu-graph-color aria-label="Node color encoding"
          style="display:block;width:100%;margin-top:4px">
          <option value="community">Communities</option>
          <option value="component">Components</option>
          <option value="degree">Degree</option>
          <option value="pagerank">PageRank</option>
          <option value="distance">Distance</option>
        </select>
      </label>
      <label>Node size
        <select data-gpu-graph-node-size aria-label="Node size encoding"
          style="display:block;width:100%;margin-top:4px">
          <option value="pagerank">PageRank</option>
          <option value="degree">Degree</option>
          <option value="uniform">Uniform</option>
        </select>
      </label>
    </div>

    <label style="display:block;margin-bottom:10px">Force layout
      <select data-gpu-graph-layout aria-label="GPU force layout algorithm"
        style="display:block;width:100%;margin-top:4px">
        <option value="auto">Adaptive · exact / spatial / sampled</option>
        <option value="exact">Exact · bounded population</option>
        <option value="spatial">Spatial · near / far grid</option>
        <option value="sampled">Linear · four sampled repulsions</option>
      </select>
    </label>

    <label style="display:block;margin-bottom:10px">Neighborhood depth
      <input data-gpu-graph-depth aria-label="GPU neighborhood breadth-first search depth"
        type="range" min="0" max="8" value="2"
        style="display:block;width:100%;margin-top:5px;accent-color:#d692ff" />
    </label>

    <label style="display:flex;align-items:center;gap:7px;margin-bottom:12px;color:#c4d0e2">
      <input data-gpu-graph-edges type="checkbox" checked aria-label="Show original graph edges" />
      Show original source-chunk edges <span data-gpu-graph-edge-count></span>
    </label>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;padding:10px;
      border:1px solid rgba(113,161,242,.16);border-radius:11px;background:rgba(4,9,20,.48)">
      <span style="color:#9dafc8">Frame rate</span>
      <strong data-gpu-graph-fps style="text-align:right">—</strong>
      <span style="color:#9dafc8">CPU encode</span>
      <strong data-gpu-graph-encode style="text-align:right">—</strong>
      <span style="color:#9dafc8">Resident memory</span>
      <strong data-gpu-graph-memory style="text-align:right">—</strong>
      <span style="color:#9dafc8">Spatial index</span>
      <strong data-gpu-graph-index style="text-align:right">—</strong>
      <span style="color:#9dafc8">GPU pipeline</span>
      <strong data-gpu-graph-pipeline style="text-align:right">—</strong>
      <span style="color:#9dafc8">Bounded rounds</span>
      <strong data-gpu-graph-iterations style="text-align:right">—</strong>
    </div>

    <div data-gpu-graph-legend aria-label="GPU graph visualization legend"
      style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:11px 0;color:#b9c8df">
      <span style="width:9px;height:9px;border-radius:50%;background:#42c9ff"></span>Community
      <span style="width:9px;height:9px;border-radius:50%;background:#ffb04b"></span>Selected
      <span style="width:9px;height:9px;border-radius:50%;background:#ad7bff"></span>Neighborhood
    </div>

    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button data-gpu-graph-pause type="button" aria-label="Pause progressive GPU layout">Pause</button>
      <button data-gpu-graph-reset type="button">Reset layout</button>
      <button data-gpu-graph-release type="button">Release pins</button>
    </div>
    <p data-gpu-graph-status role="status" aria-live="polite"
      style="margin:11px 0 3px;color:#b4c5df">Initializing WebGPU graph…</p>
    <p style="margin:4px 0 0;color:#8293ad;font-size:11px">Click a node · drag to pin · scroll to zoom</p>`,e.appendChild(n);for(let e of n.querySelectorAll(`select, button`))Object.assign(e.style,{border:`1px solid rgba(136, 170, 222, 0.26)`,borderRadius:`7px`,background:`#121d32`,color:`#e6efff`,padding:`5px 7px`,font:`11px system-ui, sans-serif`});let i=n.querySelector(`[data-gpu-graph-size]`),a=n.querySelector(`[data-gpu-graph-size-value]`),o=n.querySelector(`[data-gpu-graph-size-decrease]`),s=n.querySelector(`[data-gpu-graph-size-increase]`),c=n.querySelector(`[data-gpu-graph-layout]`),l=n.querySelector(`[data-gpu-graph-color]`),u=n.querySelector(`[data-gpu-graph-node-size]`),d=n.querySelector(`[data-gpu-graph-edges]`),f=n.querySelector(`[data-gpu-graph-depth]`),p=n.querySelector(`[data-gpu-graph-edge-count]`),m=n.querySelector(`[data-gpu-graph-pause]`),h=n.querySelector(`[data-gpu-graph-reset]`),g=n.querySelector(`[data-gpu-graph-release]`),_=n.querySelector(`[data-gpu-graph-status]`),v=n.querySelector(`[data-gpu-graph-fps]`),y=n.querySelector(`[data-gpu-graph-encode]`),b=n.querySelector(`[data-gpu-graph-memory]`),x=n.querySelector(`[data-gpu-graph-index]`),S=n.querySelector(`[data-gpu-graph-pipeline]`),C=n.querySelector(`[data-gpu-graph-iterations]`),w=[`pointerdown`,`pointermove`,`pointerup`,`mousedown`,`mouseup`,`touchstart`,`touchmove`,`touchend`,`keydown`,`keyup`],T=e=>{e.stopPropagation()};for(let e of w)n.addEventListener(e,T);let E=null,D=null,O=null,k=!1,A=()=>{let e=t.getEffect();if(!e||!_)return;let n=t.getStats(),r=e.currentSelection===null?`none`:`${e.currentSelection}`,l=e.graph.vertexCount,u=X.findIndex(e=>e===l),f=t.getPendingVertexCount();o&&(o.disabled=f!==null),s&&(s.disabled=f!==null),D===null&&f===null?(i&&u>=0&&(i.value=`${u}`),a&&(a.textContent=l.toLocaleString())):a&&f!==null&&(a.textContent=f.toLocaleString());let m=c?.querySelector(`option[value="exact"]`);m&&(m.disabled=l>512);let h=c?.querySelector(`option[value="spatial"]`);h&&(h.disabled=l>=qn),d&&(d.checked=t.getEdgesVisible());let g=t.getEdgesVisible()?e.renderedEdgeCount:0;p&&(p.textContent=`${g.toLocaleString()} / ${e.graph.edgeCount.toLocaleString()}`);let w=e.activeLayoutMode===`sampled`&&e.graph.vertexCount>=16384?` · bounded analytics; convergence not sampled`:``;_.textContent=t.getLoadingStatus()??`${l.toLocaleString()} resident vertices · ${g.toLocaleString()} / ${e.graph.edgeCount.toLocaleString()} original edges drawn · ${e.activeLayoutMode} GPU layout · ${e.renderMode} · selected ${r}${w}`,v&&(v.textContent=n?.framesPerSecond?`${Math.round(n.framesPerSecond)} fps`:`warming up`),y&&(y.textContent=n?`${n.frameEncodeMilliseconds.toFixed(2)} ms`:`pending`),b&&(b.textContent=n?cr(n.residentBufferBytes+n.transientBufferBytes):`pending`),x&&(x.textContent=n?.gridCellCount?`${n.gridCellCount} cells · ${cr(n.spatialIndexBytes)}`:e.activeLayoutMode===`sampled`?`4 samples / vertex`:`exact`),S&&(S.textContent=n?`${n.completedAnalysisStages}/${n.totalAnalysisStages} init · ${n.frameNodeCount} frame`:`compiling`),C&&(C.textContent=n?`P${n.pageRankIterations} · W${n.componentIterations} · L${n.communityIterations}`:`pending`)},j=()=>X[Number(i?.value??r)]??1024,M=()=>{E!==null&&(clearTimeout(E),E=null);let e=D??j();D=null,(t.getPendingVertexCount()!==null||t.getEffect()?.graph.vertexCount!==e)&&t.resize(e)},N=()=>{D=j(),a&&(a.textContent=D.toLocaleString()),E!==null&&clearTimeout(E),E=setTimeout(M,140)},ee=e=>{if(!i||i.disabled)return;let t=Math.max(0,Math.min(X.length-1,Number(i.value)+e));i.value=`${t}`,N(),M()},te=e=>{if(!i||i.disabled)return;let t=Number(i.value);switch(e.key){case`ArrowRight`:case`ArrowUp`:t++;break;case`ArrowLeft`:case`ArrowDown`:t--;break;case`Home`:t=0;break;case`End`:t=X.length-1;break;default:return}e.preventDefault(),e.stopPropagation();let n=Math.max(0,Math.min(X.length-1,t));i.value=`${n}`,N(),M()},ne=e=>{if(!i||i.disabled)return;let t=i.getBoundingClientRect();if(t.width<=0)return;let n=Math.max(0,Math.min(1,(e.clientX-t.left)/t.width));i.value=`${Math.round(n*(X.length-1))}`,N(),E!==null&&(clearTimeout(E),E=null)},re=e=>{i&&!i.disabled&&e.button===0&&(e.preventDefault(),e.stopPropagation(),O=e.pointerId,i.focus(),i.setPointerCapture(e.pointerId),ne(e))},P=e=>{e.pointerId===O&&(e.stopPropagation(),ne(e))},ie=e=>{i&&e.pointerId===O&&(e.stopPropagation(),ne(e),O=null,i.hasPointerCapture(e.pointerId)&&i.releasePointerCapture(e.pointerId),M())},ae=()=>ee(-1),F=()=>ee(1),oe=()=>{let e=c?.value;(e===`auto`||e===`exact`||e===`spatial`||e===`sampled`)&&t.setLayoutMode(e)},se=()=>{let e=l?.value;(e===`community`||e===`component`||e===`degree`||e===`pagerank`||e===`distance`)&&t.setColorMode(e)},I=()=>{let e=u?.value;(e===`pagerank`||e===`degree`||e===`uniform`)&&t.setNodeSizeMode(e)},L=()=>{t.setEdgesVisible(d?.checked??!0)},R=()=>{k=!k,m&&(m.textContent=k?`Resume`:`Pause`,m.setAttribute(`aria-label`,k?`Resume progressive GPU layout`:`Pause progressive GPU layout`)),t.setPaused(k)},z=()=>{t.getEffect()?.setNeighborhoodDepth(Number(f?.value??2)),t.redraw(`GPU Graph deck neighborhood depth changed`)},ce=()=>{t.getEffect()?.requestReset(),t.redraw(`GPU Graph deck deterministic layout reset`)},le=()=>{t.getEffect()?.clearPins(),A(),t.redraw(`GPU Graph deck pins released`)};return i?.addEventListener(`input`,N),i?.addEventListener(`change`,M),i?.addEventListener(`keydown`,te),i?.addEventListener(`pointerdown`,re),i?.addEventListener(`pointermove`,P),i?.addEventListener(`pointerup`,ie),i?.addEventListener(`pointercancel`,ie),o?.addEventListener(`click`,ae),s?.addEventListener(`click`,F),c?.addEventListener(`change`,oe),l?.addEventListener(`change`,se),u?.addEventListener(`change`,I),d?.addEventListener(`change`,L),f?.addEventListener(`input`,z),m?.addEventListener(`click`,R),h?.addEventListener(`click`,ce),g?.addEventListener(`click`,le),{update:A,destroy:()=>{E!==null&&clearTimeout(E);for(let e of w)n.removeEventListener(e,T);i?.removeEventListener(`input`,N),i?.removeEventListener(`change`,M),i?.removeEventListener(`keydown`,te),i?.removeEventListener(`pointerdown`,re),i?.removeEventListener(`pointermove`,P),i?.removeEventListener(`pointerup`,ie),i?.removeEventListener(`pointercancel`,ie),o?.removeEventListener(`click`,ae),s?.removeEventListener(`click`,F),c?.removeEventListener(`change`,oe),l?.removeEventListener(`change`,se),u?.removeEventListener(`change`,I),d?.removeEventListener(`change`,L),f?.removeEventListener(`input`,z),m?.removeEventListener(`click`,R),h?.removeEventListener(`click`,ce),g?.removeEventListener(`click`,le),n.remove()}}}function cr(e){return e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(2)} MB`}function lr(){document.body.style.margin=`0`;let e=document.createElement(`div`);return Object.assign(e.style,{position:`fixed`,inset:`0`,overflow:`hidden`,background:`#070d18`}),document.body.appendChild(e),e}function ur(e,t={}){let{dataset:n,layoutMode:r=`auto`,pointMode:i,maxVisibleEdges:l=Jn,...u}=t,d=n??Yn(1024),f=!e,p=e??lr();getComputedStyle(p).position===`static`&&(p.style.position=`relative`);let m=null,h=null,g=null,_=r,v=`community`,y=`pagerank`,b=d.vertexCount<qn,x=null,S=null,C=0,w=null,T=null,E=!1,D,O=sr(p,{getEffect:()=>m,getStats:()=>g,getPendingVertexCount:()=>x,getLoadingStatus:()=>S,getEdgesVisible:()=>b,resize:e=>A(e),setLayoutMode:e=>{_=e,m&&A(m.graph.vertexCount)},setColorMode:e=>{v=e,ee(`GPU Graph GPU visual color encoding changed`)},setNodeSizeMode:e=>{y=e,ee(`GPU Graph GPU node sizing changed`)},setEdgesVisible:e=>{b=e,ee(`GPU Graph source-chunk edge visibility changed`)},setPaused:e=>{E=e,m&&(m.layoutPaused=e),D?.setProps({_animate:!e}),e||D?.redraw(`GPU Graph progressive GPU layout resumed`)},redraw:e=>D?.redraw(e)});return D=new a({parent:p,...o({...u,deviceType:`webgpu`}),views:new c({id:`gpu-graph-orthographic`}),initialViewState:{target:[0,0,0],zoom:6.8,minZoom:4,maxZoom:12},controller:{dragPan:!0,scrollZoom:{smooth:!0,speed:.02},doubleClickZoom:!0,touchZoom:!0},_animate:!0,pickAsync:`auto`,layers:[],effects:[],getTooltip:e=>fr(e,m),onClick:e=>{m?.setSelectedVertex(e.picked&&e.index>=0?e.index:null),O.update(),D.redraw(`GPU Graph deck selection changed`)},onDragStart:(e,t)=>{!m||!e.picked||e.index<0||(T=e.index,m.setSelectedVertex(T),m.setPinnedVertex(T,!0),dr(m,T,e),O.update(),t.stopPropagation(),D.redraw(`GPU Graph vertex drag started`))},onDrag:(e,t)=>{m&&T!==null&&(dr(m,T,e),t.stopPropagation(),D.redraw(`GPU Graph vertex dragged`))},onDragEnd:(e,t)=>{T!==null&&(T=null,O.update(),t.stopPropagation(),D.redraw(`GPU Graph vertex pinned`))},onLoad:({deck:e,device:t})=>{if(t.type!==`webgpu`)throw Error(`GPU Graph deck explorer requires WebGPU`);h=t,M(d,e)},onFinalize:()=>{h=null,C++,w!==null&&cancelAnimationFrame(w),T=null,O.destroy(),f&&p.remove()}});function A(e){let t=++C;x=e,S=`Preparing ${e.toLocaleString()} resident vertices…`,O.update(),j(t,()=>{let n;try{n=Yn(e)}catch(e){S=e instanceof Error?e.message:`Graph generation failed`,x=null,O.update();return}S=`Uploading ${e.toLocaleString()} vertices and ${n.sourceChunks.reduce((e,t)=>e+t.length,0).toLocaleString()} original edges…`,O.update(),j(t,()=>{try{M(n),S=null,x=null,O.update()}catch(e){S=e instanceof Error?e.message:`The current adapter cannot hold this graph`,x=null,O.update()}})})}function j(e,t){w!==null&&cancelAnimationFrame(w),w=requestAnimationFrame(()=>{e===C&&h&&(w=requestAnimationFrame(()=>{w=null,e===C&&h&&t()}))})}function M(e,t=D){if(!h)return;let n=m?.currentNeighborhoodDepth??2,r=m?m.currentSelection:0;g=null,T=null,e.vertexCount>=16384&&(b=!1);let a=new Wn(h,e,{layoutMode:_,pointMode:i,maxVisibleEdges:l,addSampledLayoutToGraph:Zn,onStats:e=>{g=e,O.update()}});a.layoutPaused=E,a.setNeighborhoodDepth(n),a.setSelectedVertex(r!==null&&r<e.vertexCount?r:null),m=a,t.setProps({effects:[a],layers:te(a)}),O.update()}function ee(e){m&&D&&(D.setProps({layers:te(m)}),O.update(),D.redraw(e))}function te(e){let t=e.graph.sourceVertices.data.filter(e=>e.length>0).length,n=e.renderedEdgeCount,r=t,i=b?e.graph.sourceVertices.data.flatMap((t,i)=>{if(t.length===0)return[];let a=e.graph.targetVertices.data[i],o=Math.min(t.length,Math.ceil(n/Math.max(r,1)));return n-=o,r--,o===0?[]:[new k({id:`gpu-graph-edges-${i}`,data:[],pickable:!1,positions:e.positions,sourceVertices:t.buffer instanceof s?t.buffer:t.buffer.buffer,targetVertices:a.buffer instanceof s?a.buffer:a.buffer.buffer,distances:e.distances,edgeCount:o,opacity:e.graph.vertexCount>1024?.22:.55})]}):[],a=new N({id:`gpu-graph-nodes`,data:[],pickable:!0,autoHighlight:!0,positions:e.positions,importance:e.importance,degrees:e.degreeValues,components:e.componentLabels,communities:e.communityLabels,distances:e.distances,selectionMask:e.selectionMask,colorMode:v,sizeMode:y,pointMode:e.renderMode===`points`,vertexCount:e.graph.vertexCount,opacity:1});return[...i,a]}}function dr(e,t,n){let r=n.coordinate;!r||r.length<2||e.setVertexPosition(t,[r[0],r[1]])}function fr(e,t){if(!e.picked||e.index<0||!t)return null;let n=t.isVertexPinned(e.index)?`pinned`:`movable`;return`Vertex ${e.index} · ${n}\nGPU communities · PageRank · neighborhood`}ur();