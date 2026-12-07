import{x as oo,B as C,w as ro,ag as io,af as po,a8 as K,G as Eo,ad as Ye,y as Oo,A as wo,j as So}from"./deck-example-device-DCnBGn16.js";import{O as mo}from"./orthographic-view-Bf_IZsNB.js";import{t as To,l as so,i as q,k as _o,u as no,j as xo,e as a,d as j,f as E,v as He,r as be}from"./gpu-scan-D-6hjfiI.js";import{a as Fo,g as $o,G as Co}from"./gpu-grid-index-DWHlAw0O.js";import"./render-kernel-BFSQddqv.js";function bo(t){return To(t,{requiresSubgroupId:!0})}const Tt={depthWriteEnabled:!1,blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"src-alpha",blendColorDstFactor:"one-minus-src-alpha",blendAlphaSrcFactor:"one",blendAlphaDstFactor:"one-minus-src-alpha"},yo=`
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
}`,Ne=class Ne extends oo{getAttributeManager(){return null}getNumInstances(){return this.props.edgeCount}initializeState({device:e}){if(e.type!=="webgpu")throw new Error("GPUGraphEdgeLayer requires WebGPU");const o=e.createBuffer({id:`${this.id}-style-uniforms`,byteLength:16,usage:C.UNIFORM|C.COPY_DST}),r=new ro(e,{...this.getShaders({modules:[io],source:yo}),id:`${this.id}-model`,topology:"line-list",isInstanced:!0,vertexCount:2,instanceCount:this.props.edgeCount,bufferLayout:[],bindings:{positions:this.props.positions,sourceVertices:this.props.sourceVertices,targetVertices:this.props.targetVertices,distances:this.props.distances,edgeStyle:o},parameters:Tt});this.setState({model:r,styleUniforms:o})}updateState({props:e,oldProps:o}){const{model:r,styleUniforms:i}=this.state;!r||!i||((e.positions!==o.positions||e.sourceVertices!==o.sourceVertices||e.targetVertices!==o.targetVertices||e.distances!==o.distances)&&r.setBindings({positions:e.positions,sourceVertices:e.sourceVertices,targetVertices:e.targetVertices,distances:e.distances,edgeStyle:i}),r.setInstanceCount(e.edgeCount))}getModels(){const e=this.state.model;return e?[e]:[]}draw({renderPass:e}){const{model:o,styleUniforms:r}=this.state;!o||!r||(r.write(new Float32Array([this.props.opacity??1,0,0,0])),o.setInstanceCount(this.props.edgeCount),o.draw(e))}finalizeState(e){const o=this.state;o.model?.destroy(),o.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}};Ne.layerName="GPUGraphEdgeLayer",Ne.defaultProps={parameters:Tt};let Je=Ne;const qe=65536,_t={depthWriteEnabled:!1,blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"src-alpha",blendColorDstFactor:"one-minus-src-alpha",blendAlphaSrcFactor:"one",blendAlphaDstFactor:"one-minus-src-alpha"},Io=`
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
}`,Le=class Le extends oo{getAttributeManager(){return null}getNumInstances(){return this.props.vertexCount}initializeState({device:e}){if(e.type!=="webgpu")throw new Error("GPUGraphNodeLayer requires WebGPU");const o=e.createBuffer({id:`${this.id}-style-uniforms`,byteLength:32,usage:C.UNIFORM|C.COPY_DST}),r=this.props.pointMode??this.props.vertexCount>=qe,i=new ro(e,{...this.getShaders({modules:[io,po],source:Io}),id:`${this.id}-model`,topology:r?"point-list":"triangle-list",isInstanced:!0,vertexCount:r?1:6,instanceCount:this.props.vertexCount,attributes:{nodePosition:this.props.positions},bufferLayout:[{name:"nodePosition",format:"float32x2",stepMode:"instance"}],bindings:{importance:this.props.importance,components:this.props.components,communities:this.props.communities,degrees:this.props.degrees,distances:this.props.distances,selectionMask:this.props.selectionMask,nodeStyle:o},parameters:_t});this.setState({model:i,styleUniforms:o})}updateState({props:e,oldProps:o}){const{model:r,styleUniforms:i}=this.state;if(!r||!i)return;e.positions!==o.positions&&r.setAttributes({nodePosition:e.positions}),(e.importance!==o.importance||e.components!==o.components||e.communities!==o.communities||e.degrees!==o.degrees||e.distances!==o.distances||e.selectionMask!==o.selectionMask)&&r.setBindings({importance:e.importance,components:e.components,communities:e.communities,degrees:e.degrees,distances:e.distances,selectionMask:e.selectionMask,nodeStyle:i});const s=e.pointMode??e.vertexCount>=qe;r.setTopology(s?"point-list":"triangle-list"),r.setVertexCount(s?1:6),r.setInstanceCount(e.vertexCount)}getModels(){const e=this.state.model;return e?[e]:[]}draw({renderPass:e,shaderModuleProps:o}){const{model:r,styleUniforms:i}=this.state;if(!r||!i)return;const s=new ArrayBuffer(32);new Float32Array(s,0,4).set([Math.max(1.4,Math.min(6,60/Math.sqrt(Math.max(this.props.vertexCount,1)))),this.props.opacity??1,o?.picking?.isActive?1:0,this.props.vertexCount]),new Uint32Array(s,16,4).set([Vo(this.props.colorMode??"community"),Ro(this.props.sizeMode??"pagerank"),Number(this.props.pointMode??this.props.vertexCount>=qe),0]),i.write(new Uint8Array(s)),r.setInstanceCount(this.props.vertexCount),r.draw(e)}getPickingInfo({info:e}){return e}finalizeState(e){const o=this.state;o.model?.destroy(),o.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}};Le.layerName="GPUGraphNodeLayer",Le.defaultProps={parameters:_t};let et=Le;function Vo(t){return["community","component","degree","pagerank","distance"].indexOf(t)}function Ro(t){return["pagerank","degree","uniform"].indexOf(t)}const Po=4294967294,Ao=4294967295,ve=4,Uo=Object.freeze([]);class No{vertexCount;sourceVertices;targetVertices;edgeWeights;edgeIds;nodeAttributes;edgeAttributes;directed;constructor({vertexCount:e,sourceVertices:o,targetVertices:r,edgeWeights:i,edgeIds:s,nodeAttributes:n,edgeAttributes:u,directed:d=!0}){if(!Number.isSafeInteger(e)||e<0||e>Po)throw new Error("GPUGraphAlgorithmsData vertexCount must leave room for uint32 adjacency offsets");if(ye(o,"uint32","sourceVertices"),ye(r,"uint32","targetVertices"),Ke(o,r,"targetVertices"),o.length>Ao)throw new Error("GPUGraphAlgorithmsData edgeCount must fit in uint32");if(i&&(ye(i,"float32","edgeWeights"),Ke(o,i,"edgeWeights")),s&&(ye(s,"uint32","edgeIds"),Ke(o,s,"edgeIds")),n&&n.numRows!==e)throw new Error("GPUGraphAlgorithmsData nodeAttributes must contain one row per vertex");u&&Lo(u,o,r,i,s),this.vertexCount=e,this.sourceVertices=o,this.targetVertices=r,this.edgeWeights=i,this.edgeIds=s,this.nodeAttributes=n,this.edgeAttributes=u,this.directed=d}get edgeCount(){return this.sourceVertices.length}get sourceEdgeBatches(){return this.edgeAttributes?.batches??Uo}}function ye(t,e,o){if(t.format!==e||t.stride!==1||t.byteStride!==ve||t.rowByteLength!==ve||t.valueLength!==t.length||t.bufferLayout)throw new Error(`GPUGraphAlgorithmsData ${o} must contain packed ${e} rows`);for(const r of t.data)if(r.format!==e||r.stride!==1||r.byteStride!==ve||r.rowByteLength!==ve||r.byteOffset%ve!==0||r.valueLength!==r.length)throw new Error(`GPUGraphAlgorithmsData ${o} must contain packed ${e} chunks`)}function Ke(t,e,o){if(e.length!==t.length||e.data.length!==t.data.length||e.data.some((r,i)=>r.length!==t.data[i].length))throw new Error(`GPUGraphAlgorithmsData ${o} must preserve source edge chunk topology`)}function Lo(t,e,o,r,i){if(t.numRows!==e.length)throw new Error("GPUGraphAlgorithmsData edgeAttributes must contain one row per edge");if(t.batches.length!==e.data.length||t.batches.some((n,u)=>n.numRows!==e.data[u].length))throw new Error("GPUGraphAlgorithmsData edgeAttributes must preserve source edge batch topology");const s={sourceVertices:e,targetVertices:o,...r?{edgeWeights:r}:{},...i?{edgeIds:i}:{}};for(const[n,u]of Object.entries(s))for(const d of new Set([n,u.name])){const c=t.gpuVectors[d];if(c&&(c.data.length!==u.data.length||c.data.some((v,g)=>v!==u.data[g])))throw new Error(`GPUGraphAlgorithmsData edgeAttributes ${d} must preserve source edge data`)}}function V(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",s=o.atomic?"atomic<u32>":o.view.format==="float32"?"f32":"u32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${s}>;`}).join(`
`)}function O(t){const{x:e,y:o,z:r}=t.dispatchLayout;return{command:"dispatch",id:t.id,source:t.source,workgroups:[e,o,r],bindings:Object.entries(t.bindings).map(([i,{view:s,usage:n}])=>({name:i,buffer:s,usage:n}))}}function De(t){return so(O(t))}const ee=256,Re=4294967295;function Do(t,e,o){const r={sourceVertices:e.importGPUVector(`${t.id}-source-vertices`,t.graph.sourceVertices),targetVertices:e.importGPUVector(`${t.id}-target-vertices`,t.graph.targetVertices),...t.graph.edgeIds?{edgeIds:e.importGPUVector(`${t.id}-source-edge-ids`,t.graph.edgeIds)}:{},...t.graph.edgeWeights?{edgeWeights:e.importGPUVector(`${t.id}-source-edge-weights`,t.graph.edgeWeights)}:{}},i=e.importGPUVector(`${t.id}-invalid-edge-count`,t.invalidEdgeCount).data[0];Ft(e,{id:`${t.id}-forward`,vertexCount:t.graph.vertexCount,directed:t.graph.directed,reverse:!1,sources:r,adjacency:xt(e,`${t.id}-forward`,t.forward),invalidEdgeCount:i,maxComputeWorkgroupsPerDimension:o}),t.reverse&&Ft(e,{id:`${t.id}-reverse`,vertexCount:t.graph.vertexCount,directed:t.graph.directed,reverse:!0,sources:r,adjacency:xt(e,`${t.id}-reverse`,t.reverse),maxComputeWorkgroupsPerDimension:o})}function xt(t,e,o){return{offsets:t.importGPUVector(`${e}-offsets`,o.offsets).data[0],neighbors:t.importGPUVector(`${e}-neighbors`,o.neighbors).data[0],edgeIds:t.importGPUVector(`${e}-edge-ids`,o.edgeIds).data[0],...o.edgeWeights?{edgeWeights:t.importGPUVector(`${e}-edge-weights`,o.edgeWeights).data[0]}:{},count:t.importGPUVector(`${e}-count`,o.count).data[0],overflow:t.importGPUVector(`${e}-overflow`,o.overflow).data[0]}}function Ft(t,e){const o=q(t,`${e.id}-degrees`,"uint32",e.vertexCount),r=q(t,`${e.id}-cursors`,"uint32",e.vertexCount),i=q(t,`${e.id}-scanned-offsets`,"uint32",e.vertexCount);ko(t,{id:`${e.id}-initialize`,degrees:o,cursors:r,invalidEdgeCount:e.invalidEdgeCount,dispatchLayout:Ie(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension)});for(const[u,d]of e.sources.sourceVertices.data.entries())d.length>0&&Mo(t,{id:`${e.id}-degrees-${u}`,sourceVertices:d,targetVertices:e.sources.targetVertices.data[u],degrees:o,invalidEdgeCount:e.invalidEdgeCount,vertexCount:e.vertexCount,directed:e.directed,reverse:e.reverse,dispatchLayout:Ie(d.length,e.maxComputeWorkgroupsPerDimension)});const s=new _o({id:`${e.id}-scan`,input:o,output:i});no(t,xo(s,t,e.maxComputeWorkgroupsPerDimension)),Go(t,{id:`${e.id}-finalize`,degrees:o,scannedOffsets:i,adjacency:e.adjacency,vertexCount:e.vertexCount,dispatchLayout:Ie(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension)});let n=0;for(const[u,d]of e.sources.sourceVertices.data.entries()){if(d.length>0&&e.adjacency.neighbors.length>0){const c=e.sources.edgeWeights?.data[u],v=c?q(t,`${e.id}-slots-${u}`,"uint32",d.length*(e.directed?1:2)):void 0,g=Ie(d.length,e.maxComputeWorkgroupsPerDimension);Wo(t,{id:`${e.id}-scatter-${u}`,sourceVertices:d,targetVertices:e.sources.targetVertices.data[u],sourceEdgeIds:e.sources.edgeIds?.data[u],sourceBase:n,scannedOffsets:i,cursors:r,adjacency:e.adjacency,slots:v,vertexCount:e.vertexCount,directed:e.directed,reverse:e.reverse,dispatchLayout:g}),c&&v&&e.adjacency.edgeWeights&&Bo(t,{id:`${e.id}-weights-${u}`,sourceWeights:c,outputWeights:e.adjacency.edgeWeights,slots:v,directed:e.directed,dispatchLayout:g})}n+=d.length}}function ko(t,e){const o=e.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${a(e.invalidEdgeCount)}u;
@group(0) @binding(2) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:"",r=e.invalidEdgeCount?"if (index == 0u) { atomicStore(&invalidEdges[INVALID_OFFSET], 0u); }":"",i=`
const VERTEX_COUNT: u32 = ${e.degrees.length}u;
const DEGREES_OFFSET: u32 = ${a(e.degrees)}u;
const CURSORS_OFFSET: u32 = ${a(e.cursors)}u;
@group(0) @binding(0) var<storage, read_write> degrees: array<atomic<u32>>;
@group(0) @binding(1) var<storage, read_write> cursors: array<atomic<u32>>;
${o}

@compute @workgroup_size(${ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${Fe(e.dispatchLayout)}
  if (index < VERTEX_COUNT) {
    atomicStore(&degrees[DEGREES_OFFSET + index], 0u);
    atomicStore(&cursors[CURSORS_OFFSET + index], 0u);
  }
  ${r}
}`,s={degrees:{view:e.degrees,usage:"storage-write"},cursors:{view:e.cursors,usage:"storage-write"}};e.invalidEdgeCount&&(s.invalidEdges={view:e.invalidEdgeCount,usage:"storage-write"}),t.add(O({id:e.id,source:i,bindings:s,dispatchLayout:e.dispatchLayout}))}function Mo(t,e){const o=e.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${a(e.invalidEdgeCount)}u;
@group(0) @binding(3) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:"",r=e.invalidEdgeCount?"atomicAdd(&invalidEdges[INVALID_OFFSET], 1u);":"",i=e.reverse?"targetVertex":"sourceVertex",s=e.reverse?"sourceVertex":"targetVertex",n=e.directed?"":`if (sourceVertex != targetVertex) {
    atomicAdd(&degrees[DEGREES_OFFSET + ${s}], 1u);
  }`,u=`
const EDGE_COUNT: u32 = ${e.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SOURCES_OFFSET: u32 = ${a(e.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${a(e.targetVertices)}u;
const DEGREES_OFFSET: u32 = ${a(e.degrees)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read_write> degrees: array<atomic<u32>>;
${o}

@compute @workgroup_size(${ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${Fe(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) {
    ${r}
    return;
  }
  atomicAdd(&degrees[DEGREES_OFFSET + ${i}], 1u);
  ${n}
}`,d={sourceVertices:{view:e.sourceVertices,usage:"storage-read"},targetVertices:{view:e.targetVertices,usage:"storage-read"},degrees:{view:e.degrees,usage:"storage-read-write"}};e.invalidEdgeCount&&(d.invalidEdges={view:e.invalidEdgeCount,usage:"storage-read-write"}),t.add(O({id:e.id,source:u,bindings:d,dispatchLayout:e.dispatchLayout}))}function Go(t,e){const o=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const CAPACITY: u32 = ${e.adjacency.neighbors.length}u;
const DEGREES_OFFSET: u32 = ${a(e.degrees)}u;
const SCANNED_OFFSET: u32 = ${a(e.scannedOffsets)}u;
const OFFSETS_OFFSET: u32 = ${a(e.adjacency.offsets)}u;
const COUNT_OFFSET: u32 = ${a(e.adjacency.count)}u;
const OVERFLOW_OFFSET: u32 = ${a(e.adjacency.overflow)}u;
@group(0) @binding(0) var<storage, read> degrees: array<u32>;
@group(0) @binding(1) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> offsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputCount: array<u32>;
@group(0) @binding(4) var<storage, read_write> outputOverflow: array<u32>;

@compute @workgroup_size(${ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${Fe(e.dispatchLayout)}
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
}`;t.add(O({id:e.id,source:o,bindings:{degrees:{view:e.degrees,usage:"storage-read"},scannedOffsets:{view:e.scannedOffsets,usage:"storage-read"},offsets:{view:e.adjacency.offsets,usage:"storage-write"},outputCount:{view:e.adjacency.count,usage:"storage-write"},outputOverflow:{view:e.adjacency.overflow,usage:"storage-write"}},dispatchLayout:e.dispatchLayout}))}function Wo(t,e){const o=e.sourceEdgeIds?`const SOURCE_EDGE_IDS_OFFSET: u32 = ${a(e.sourceEdgeIds)}u;
@group(0) @binding(6) var<storage, read> sourceEdgeIds: array<u32>;`:"",r=e.sourceEdgeIds?7:6,i=e.slots?`const SLOTS_OFFSET: u32 = ${a(e.slots)}u;
@group(0) @binding(${r}) var<storage, read_write> slots: array<u32>;`:"",s=e.directed?1:2,n=e.slots?`slots[SLOTS_OFFSET + index * ${s}u] = ${Re}u;
  ${e.directed?"":`slots[SLOTS_OFFSET + index * 2u + 1u] = ${Re}u;`}`:"",u=e.reverse?"targetVertex":"sourceVertex",d=e.reverse?"sourceVertex":"targetVertex",c=d,v=u,g=e.slots?`slots[SLOTS_OFFSET + index * ${s}u] = firstSlot;`:"",h=e.slots?"slots[SLOTS_OFFSET + index * 2u + 1u] = secondSlot;":"",R=e.directed?"":`if (sourceVertex != targetVertex) {
    let secondSlot = scannedOffsets[SCANNED_OFFSET + ${c}] +
      atomicAdd(&cursors[CURSORS_OFFSET + ${c}], 1u);
    if (secondSlot < CAPACITY) {
      neighbors[NEIGHBORS_OFFSET + secondSlot] = ${v};
      outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + secondSlot] = edgeIdentifier;
      ${h}
    }
  }`,b=e.sourceEdgeIds?"sourceEdgeIds[SOURCE_EDGE_IDS_OFFSET + index]":`${e.sourceBase}u + index`,S=`
const EDGE_COUNT: u32 = ${e.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const CAPACITY: u32 = ${e.adjacency.neighbors.length}u;
const SOURCES_OFFSET: u32 = ${a(e.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${a(e.targetVertices)}u;
const SCANNED_OFFSET: u32 = ${a(e.scannedOffsets)}u;
const CURSORS_OFFSET: u32 = ${a(e.cursors)}u;
const NEIGHBORS_OFFSET: u32 = ${a(e.adjacency.neighbors)}u;
const OUTPUT_EDGE_IDS_OFFSET: u32 = ${a(e.adjacency.edgeIds)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> cursors: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> neighbors: array<u32>;
@group(0) @binding(5) var<storage, read_write> outputEdgeIds: array<u32>;
${o}
${i}

@compute @workgroup_size(${ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${Fe(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  ${n}
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) { return; }
  let edgeIdentifier = ${b};
  let firstSlot = scannedOffsets[SCANNED_OFFSET + ${u}] +
    atomicAdd(&cursors[CURSORS_OFFSET + ${u}], 1u);
  if (firstSlot < CAPACITY) {
    neighbors[NEIGHBORS_OFFSET + firstSlot] = ${d};
    outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + firstSlot] = edgeIdentifier;
    ${g}
  }
  ${R}
}`,w={sourceVertices:{view:e.sourceVertices,usage:"storage-read"},targetVertices:{view:e.targetVertices,usage:"storage-read"},scannedOffsets:{view:e.scannedOffsets,usage:"storage-read"},cursors:{view:e.cursors,usage:"storage-read-write"},neighbors:{view:e.adjacency.neighbors,usage:"storage-write"},outputEdgeIds:{view:e.adjacency.edgeIds,usage:"storage-write"}};e.sourceEdgeIds&&(w.sourceEdgeIds={view:e.sourceEdgeIds,usage:"storage-read"}),e.slots&&(w.slots={view:e.slots,usage:"storage-write"}),t.add(O({id:e.id,source:S,bindings:w,dispatchLayout:e.dispatchLayout}))}function Bo(t,e){const o=e.directed?1:2,r=e.directed?"":`let secondSlot = slots[SLOTS_OFFSET + index * 2u + 1u];
  if (secondSlot != ${Re}u) {
    outputWeights[OUTPUT_OFFSET + secondSlot] = weight;
  }`,i=`
const EDGE_COUNT: u32 = ${e.sourceWeights.length}u;
const SOURCE_OFFSET: u32 = ${a(e.sourceWeights)}u;
const OUTPUT_OFFSET: u32 = ${a(e.outputWeights)}u;
const SLOTS_OFFSET: u32 = ${a(e.slots)}u;
@group(0) @binding(0) var<storage, read> sourceWeights: array<f32>;
@group(0) @binding(1) var<storage, read> slots: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputWeights: array<f32>;

@compute @workgroup_size(${ee})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${Fe(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let weight = sourceWeights[SOURCE_OFFSET + index];
  let firstSlot = slots[SLOTS_OFFSET + index * ${o}u];
  if (firstSlot != ${Re}u) {
    outputWeights[OUTPUT_OFFSET + firstSlot] = weight;
  }
  ${r}
}`;t.add(O({id:e.id,source:i,bindings:{sourceWeights:{view:e.sourceWeights,usage:"storage-read"},slots:{view:e.slots,usage:"storage-read"},outputWeights:{view:e.outputWeights,usage:"storage-write"}},dispatchLayout:e.dispatchLayout}))}function Ie(t,e){return j("GPUGraphAlgorithmsTopology",t,ee,e)}function Fe(t){return E(t,ee)}const tt=4294967295,he=4;class zo{id;graph;forward;reverse;invalidEdgeCount;get outputByteLength(){const e=Pe(this.forward,"forward"),o=this.reverse?Pe(this.reverse,"reverse"):[];return[...e,...o].reduce((r,{vector:i})=>r+Ae(i.data[0]).byteLength,Ae(this.invalidEdgeCount.data[0]).byteLength)}constructor(e){if(this.id=e.id??"gpu-graph-topology",this.graph=e.graph,this.forward=e.forward,this.reverse=e.reverse,this.invalidEdgeCount=e.invalidEdgeCount,!Number.isSafeInteger(this.graph.edgeCount)||this.graph.edgeCount<0)throw new Error(`${this.id} source edge count must be a non-negative uint32`);if(this.graph.edgeCount>tt||!this.graph.directed&&this.graph.edgeCount>Math.floor(tt/2))throw new Error(`${this.id} directed or symmetrized adjacency counts must fit in uint32`);if(this.reverse&&!this.graph.directed)throw new Error(`${this.id} reverse adjacency requires a directed graph`);if($t(this.graph,this.forward,`${this.id} forward`),this.reverse&&$t(this.graph,this.reverse,`${this.id} reverse`),Q(this.invalidEdgeCount,"uint32",`${this.id} invalidEdgeCount`),this.invalidEdgeCount.length!==1)throw new Error(`${this.id} invalidEdgeCount must contain exactly one uint32 row`);Xo(this)}addToGraph(e){Do(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function $t(t,e,o){if(Q(e.offsets,"uint32",`${o} offsets`),Q(e.neighbors,"uint32",`${o} neighbors`),Q(e.edgeIds,"uint32",`${o} edgeIds`),Q(e.count,"uint32",`${o} count`),Q(e.overflow,"uint32",`${o} overflow`),e.offsets.length!==t.vertexCount+1)throw new Error(`${o} offsets must contain vertexCount + 1 rows`);if(e.neighbors.length!==e.edgeIds.length)throw new Error(`${o} neighbors and edgeIds must have matching capacities`);if(e.count.length!==1||e.overflow.length!==1)throw new Error(`${o} count and overflow must each contain exactly one uint32 row`);if(!!e.edgeWeights!=!!t.edgeWeights)throw new Error(`${o} edgeWeights must match the source graph edge weights`);if(e.edgeWeights&&(Q(e.edgeWeights,"float32",`${o} edgeWeights`),e.edgeWeights.length!==e.neighbors.length))throw new Error(`${o} edgeWeights and neighbors must have matching capacities`)}function Q(t,e,o){if(t.data.length!==1||t.format!==e||t.stride!==1||t.byteStride!==he||t.rowByteLength!==he||t.valueLength!==t.length||t.bufferLayout||!Number.isSafeInteger(t.length)||t.length<0||t.length>tt)throw new Error(`${o} must contain one packed ${e} chunk with uint32 capacity`);const r=t.data[0];if(r.format!==e||r.length!==t.length||r.stride!==1||r.byteStride!==he||r.rowByteLength!==he||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%he!==0)throw new Error(`${o} must contain one packed, uint32-aligned ${e} chunk`)}function Xo(t){const e=new Map,o=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[]];for(const i of o)for(const s of i.data){const n=Ae(s);e.has(n)||e.set(n,i.name)}const r=[...Pe(t.forward,"forward"),...t.reverse?Pe(t.reverse,"reverse"):[],{name:"invalidEdgeCount",vector:t.invalidEdgeCount}];for(const{name:i,vector:s}of r){const n=Ae(s.data[0]);if(e.get(n)!==void 0)throw new Error(`${t.id} ${i} must use a distinct physical buffer allocation`);e.set(n,i)}}function Pe(t,e){return[{name:`${e}.offsets`,vector:t.offsets},{name:`${e}.neighbors`,vector:t.neighbors},{name:`${e}.edgeIds`,vector:t.edgeIds},...t.edgeWeights?[{name:`${e}.edgeWeights`,vector:t.edgeWeights}]:[],{name:`${e}.count`,vector:t.count},{name:`${e}.overflow`,vector:t.overflow}]}function Ae(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const ot=256;function Yo(t,e,o){if(t.topology.graph.vertexCount===0)return;const r=t.direction==="incoming"&&t.topology.graph.directed?t.topology.reverse:t.topology.forward,i=e.importGPUVector(`${t.id}-offsets`,r.offsets).data[0],s=e.importGPUVector(`${t.id}-output`,t.output).data[0];Ho(e,{id:t.id,offsets:i,output:s},o)}function Ho(t,e,o){t.add(qo(e,o))}function qo({id:t="gpu-graph-degree",offsets:e,output:o,adjacencyMask:r,vertexMask:i,neighbors:s},n){He(e,"CSR offsets"),He(o,"Degree output");const u=o.length;if(e.length!==u+1)throw new Error("CSR offsets must contain one row start per vertex and a final sentinel");if(i&&(!s||i.length!==u))throw new Error("Vertex masks require one flag per vertex and a CSR neighbor view");if(r&&s&&r.length!==s.length)throw new Error("Adjacency mask and neighbor views must cover the same slots");const d=[...r?[{name:"adjacencyMask",view:r}]:[],...i&&s?[{name:"vertexMask",view:i},{name:"neighbors",view:s}]:[]];for(const{name:m,view:_}of d)He(_,m);if(u===0)return[];const c=r?.length??s?.length,v=[{name:"output",view:o},...c===0?[]:[{name:"offsets",view:e},...d]].map(({name:m,view:_},T)=>({name:m,view:_,location:T,writable:m==="output"})),g=(m,_,T)=>`${m}[${a(_)}u + ${T}]`,h=g("offsets",e,"index"),R=g("offsets",e,"index + 1u"),b=g("output",o,"index");let S=`${b} = ${R} - ${h};`;if(c===0)S=`${b} = 0u;`;else if(c!==void 0){const m=i?`if (${g("vertexMask",i,"index")} == 0u) {
      ${b} = 0u;
      return;
    }`:"",_=r?`if (${g("adjacencyMask",r,"slot")} == 0u) { continue; }`:"",T=i&&s?`
      let neighbor = ${g("neighbors",s,"slot")};
      if (neighbor >= VERTEX_COUNT || ${g("vertexMask",i,"neighbor")} == 0u) { continue; }`:"";S=`
  ${m}
  var degree = 0u;
  let end = min(${R}, ${c}u);
  for (var slot = ${h}; slot < end; slot++) {
    ${_}
    ${T}
    degree += 1u;
  }
  ${b} = degree;`}const w=Ko(u,n),N=`
const VERTEX_COUNT: u32 = ${u}u;
${v.map(({name:m,location:_,writable:T})=>`@group(0) @binding(${_}) var<storage, ${T?"read_write":"read"}> ${m}: array<u32>;`).join(`
`)}

@compute @workgroup_size(${ot})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(w,ot)}
  if (index >= VERTEX_COUNT) { return; }
  ${S}
}`;return[so({command:"dispatch",id:t,source:N,bindings:v.map(({name:m,view:_,writable:T})=>({name:m,buffer:_,usage:T?"storage-write":"storage-read"})),workgroups:[w.x,w.y,w.z]})]}function Ko(t,e){return j("GPUGraphAlgorithmsDegree",t,ot,e)}const pe=4;class jo{id;topology;output;direction;constructor(e){if(this.id=e.id??"gpu-graph-degree",this.topology=e.topology,this.output=e.output,this.direction=e.direction??"outgoing",this.direction!=="outgoing"&&this.direction!=="incoming")throw new Error(`${this.id} direction must be outgoing or incoming`);if(this.direction==="incoming"&&this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} incoming directed degree requires reverse adjacency`);Zo(this.output,this.topology.graph.vertexCount,this.id),Qo(this.topology,this.output,this.id)}addToGraph(e){Yo(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Zo(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==pe||t.rowByteLength!==pe||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} output must contain one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} output length must equal vertexCount`);const r=t.data[0];if(r.format!=="uint32"||r.length!==t.length||r.stride!==1||r.byteStride!==pe||r.rowByteLength!==pe||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%pe!==0)throw new Error(`${o} output must contain one packed, uint32-aligned chunk`)}function Qo(t,e,o){const r=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],...Ct(t.forward),...t.reverse?Ct(t.reverse):[],t.invalidEdgeCount],i=bt(e.data[0]);for(const s of r)if(s.data.some(n=>bt(n)===i))throw new Error(`${o} output must use a distinct physical buffer allocation`)}function Ct(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function bt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const J=256,yt=4294967295;function Jo(t,e,o){if(t.topology.graph.vertexCount===0)return;const r=t.topology.graph.directed&&t.direction==="incoming",i=It(e,`${t.id}-${r?"incoming":"outgoing"}`,r?t.topology.reverse:t.topology.forward),s={id:t.id,vertexCount:t.topology.graph.vertexCount,seeds:e.importGPUVector(`${t.id}-seeds`,t.seeds),distances:e.importGPUVector(`${t.id}-distances`,t.distances).data[0],predecessors:e.importGPUVector(`${t.id}-predecessors`,t.predecessors).data[0],...t.mask?{mask:e.importGPUVector(`${t.id}-mask`,t.mask).data[0]}:{},...t.seedCount?{seedCount:e.importGPUVector(`${t.id}-seed-count`,t.seedCount).data[0]}:{},...t.activeDepth?{activeDepth:e.importGPUVector(`${t.id}-active-depth`,t.activeDepth).data[0]}:{},primaryAdjacency:i,...t.topology.graph.directed&&t.direction==="both"?{secondaryAdjacency:It(e,`${t.id}-incoming`,t.topology.reverse)}:{},maxComputeWorkgroupsPerDimension:o};er(e,s);let n=0;for(const[u,d]of s.seeds.data.entries())d.length>0&&tr(e,{state:s,seeds:d,seedBase:n,chunkIndex:u}),n+=d.length;for(let u=0;u<t.maxDepth;u++)Vt(e,{state:s,adjacency:s.primaryAdjacency,depth:u,direction:r?"incoming":"outgoing"}),s.secondaryAdjacency&&Vt(e,{state:s,adjacency:s.secondaryAdjacency,depth:u,direction:"incoming"})}function It(t,e,o){return{offsets:t.importGPUVector(`${e}-offsets`,o.offsets).data[0],neighbors:t.importGPUVector(`${e}-neighbors`,o.neighbors).data[0],overflow:t.importGPUVector(`${e}-overflow`,o.overflow).data[0]}}function er(t,e){const o={distances:{view:e.distances,usage:"storage-write",atomic:!0},predecessors:{view:e.predecessors,usage:"storage-write",atomic:!0},...e.mask?{mask:{view:e.mask,usage:"storage-write",atomic:!0}}:{}},r=e.mask?`const MASK_OFFSET: u32 = ${a(e.mask)}u;`:"",i=e.mask?"atomicStore(&mask[MASK_OFFSET + index], 0u);":"",s=nt(e.vertexCount,e.maxComputeWorkgroupsPerDimension),n=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const DISTANCES_OFFSET: u32 = ${a(e.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${a(e.predecessors)}u;
${r}
${V(o)}

@compute @workgroup_size(${J})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(s,J)}
  if (index >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + index], ${yt}u);
  atomicStore(&predecessors[PREDECESSORS_OFFSET + index], ${yt}u);
  ${i}
}`;t.add(O({id:`${e.id}-initialize`,source:n,bindings:o,dispatchLayout:s}))}function tr(t,e){const{state:o}=e,r={seeds:{view:e.seeds,usage:"storage-read"},distances:{view:o.distances,usage:"storage-read-write",atomic:!0},overflow:{view:o.primaryAdjacency.overflow,usage:"storage-read"},...o.secondaryAdjacency?{secondaryOverflow:{view:o.secondaryAdjacency.overflow,usage:"storage-read"}}:{},...o.mask?{mask:{view:o.mask,usage:"storage-read-write",atomic:!0}}:{},...o.seedCount?{activeSeedCount:{view:o.seedCount,usage:"storage-read"}}:{}},i=[o.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${a(o.secondaryAdjacency.overflow)}u;`:"",o.mask?`const MASK_OFFSET: u32 = ${a(o.mask)}u;`:"",o.seedCount?`const ACTIVE_SEED_COUNT_OFFSET: u32 = ${a(o.seedCount)}u;`:""].join(`
`),s=o.secondaryAdjacency?" || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u":"",n=o.seedCount?`if (${e.seedBase}u + index >= activeSeedCount[ACTIVE_SEED_COUNT_OFFSET]) { return; }`:"",u=o.mask?"atomicStore(&mask[MASK_OFFSET + vertex], 1u);":"",d=nt(e.seeds.length,o.maxComputeWorkgroupsPerDimension),c=`
const SEED_COUNT: u32 = ${e.seeds.length}u;
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const SEEDS_OFFSET: u32 = ${a(e.seeds)}u;
const DISTANCES_OFFSET: u32 = ${a(o.distances)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.primaryAdjacency.overflow)}u;
${i}
${V(r)}

@compute @workgroup_size(${J})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(d,J)}
  if (index >= SEED_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${s}) { return; }
  ${n}
  let vertex = seeds[SEEDS_OFFSET + index];
  if (vertex >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + vertex], 0u);
  ${u}
}`;t.add(O({id:`${o.id}-seed-${e.chunkIndex}`,source:c,bindings:r,dispatchLayout:d}))}function Vt(t,e){const{state:o,adjacency:r}=e,i={offsets:{view:r.offsets,usage:"storage-read"},neighbors:{view:r.neighbors,usage:"storage-read"},distances:{view:o.distances,usage:"storage-read-write",atomic:!0},predecessors:{view:o.predecessors,usage:"storage-read-write",atomic:!0},overflow:{view:o.primaryAdjacency.overflow,usage:"storage-read"},...o.secondaryAdjacency?{secondaryOverflow:{view:o.secondaryAdjacency.overflow,usage:"storage-read"}}:{},...o.mask?{mask:{view:o.mask,usage:"storage-read-write",atomic:!0}}:{},...o.activeDepth?{activeDepth:{view:o.activeDepth,usage:"storage-read"}}:{}},s=[o.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${a(o.secondaryAdjacency.overflow)}u;`:"",o.mask?`const MASK_OFFSET: u32 = ${a(o.mask)}u;`:"",o.activeDepth?`const ACTIVE_DEPTH_OFFSET: u32 = ${a(o.activeDepth)}u;`:""].join(`
`),n=o.secondaryAdjacency?" || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u":"",u=o.activeDepth?`if (${e.depth}u >= activeDepth[ACTIVE_DEPTH_OFFSET]) { return; }`:"",d=o.mask?"atomicStore(&mask[MASK_OFFSET + neighbor], 1u);":"",c=nt(o.vertexCount,o.maxComputeWorkgroupsPerDimension),v=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${r.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${a(r.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${a(r.neighbors)}u;
const DISTANCES_OFFSET: u32 = ${a(o.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${a(o.predecessors)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.primaryAdjacency.overflow)}u;
${s}
${V(i)}

@compute @workgroup_size(${J})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(c,J)}
  if (index >= VERTEX_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${n}) { return; }
  ${u}
  if (atomicLoad(&distances[DISTANCES_OFFSET + index]) != ${e.depth}u) { return; }
  let first = min(offsets[OFFSETS_OFFSET + index], CAPACITY);
  let last = min(offsets[OFFSETS_OFFSET + index + 1u], CAPACITY);
  for (var slot = first; slot < last; slot++) {
    let neighbor = neighbors[NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT) { continue; }
    let previousDistance = atomicMin(&distances[DISTANCES_OFFSET + neighbor], ${e.depth+1}u);
    if (previousDistance >= ${e.depth+1}u) {
      atomicMin(&predecessors[PREDECESSORS_OFFSET + neighbor], index);
      ${d}
    }
  }
}`;t.add(O({id:`${o.id}-depth-${e.depth}-${e.direction}`,source:v,bindings:i,dispatchLayout:c}))}function nt(t,e){return j("GPUGraphAlgorithmsBreadthFirstSearch",t,J,e)}const ao=4294967295,or=1024,_e=4;class rr{id;topology;seeds;distances;predecessors;mask;seedCount;maxDepth;activeDepth;direction;constructor(e){if(this.id=e.id??"gpu-graph-breadth-first-search",this.topology=e.topology,this.seeds=e.seeds,this.distances=e.distances,this.predecessors=e.predecessors,this.mask=e.mask,this.seedCount=e.seedCount,this.maxDepth=e.maxDepth??1,this.activeDepth=e.activeDepth,this.direction=e.direction??"outgoing",!["outgoing","incoming","both"].includes(this.direction))throw new Error(`${this.id} direction must be outgoing, incoming, or both`);if(this.direction!=="outgoing"&&this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} incoming or bidirectional directed search requires reverse adjacency`);if(!Number.isSafeInteger(this.maxDepth)||this.maxDepth<0||this.maxDepth>or)throw new Error(`${this.id} maxDepth must be a safe integer between zero and 1024`);ir(this.seeds,this.id),Ee(this.distances,this.topology.graph.vertexCount,`${this.id} distances`),Ee(this.predecessors,this.topology.graph.vertexCount,`${this.id} predecessors`),this.mask&&Ee(this.mask,this.topology.graph.vertexCount,`${this.id} mask`),this.seedCount&&Ee(this.seedCount,1,`${this.id} seedCount`),this.activeDepth&&Ee(this.activeDepth,1,`${this.id} activeDepth`),sr(this)}addToGraph(e){Jo(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function ir(t,e){if(uo(t,`${e} seeds`),!Number.isSafeInteger(t.length)||t.length<0||t.length>ao||t.data.reduce((o,r)=>o+r.length,0)!==t.length)throw new Error(`${e} seed row count must fit in uint32`);for(const o of t.data)co(o,`${e} seed chunk`)}function Ee(t,e,o){if(uo(t,o),t.data.length!==1)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);if(co(t.data[0],o),t.data[0].length!==e)throw new Error(`${o} chunk must contain exactly ${e} uint32 rows`)}function uo(t,e){if(t.format!=="uint32"||t.stride!==1||t.byteStride!==_e||t.rowByteLength!==_e||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${e} must contain packed uint32 rows`)}function co(t,e){if(t.format!=="uint32"||!Number.isSafeInteger(t.length)||t.length<0||t.length>ao||t.stride!==1||t.byteStride!==_e||t.rowByteLength!==_e||t.valueLength!==t.length||!Number.isSafeInteger(t.byteOffset)||t.byteOffset<0||t.byteOffset%_e!==0)throw new Error(`${e} must contain packed, uint32-aligned rows`)}function sr(t){const e=[t.topology.graph.sourceVertices,t.topology.graph.targetVertices,...t.topology.graph.edgeWeights?[t.topology.graph.edgeWeights]:[],...t.topology.graph.edgeIds?[t.topology.graph.edgeIds]:[],...Rt(t.topology.forward),...t.topology.reverse?Rt(t.topology.reverse):[],t.topology.invalidEdgeCount,t.seeds,...t.seedCount?[t.seedCount]:[],...t.activeDepth?[t.activeDepth]:[]],o=new Set;for(const i of e)for(const s of i.data)o.add(Pt(s));const r=[{name:"distances",vector:t.distances},{name:"predecessors",vector:t.predecessors},...t.mask?[{name:"mask",vector:t.mask}]:[]];for(const{name:i,vector:s}of r){const n=Pt(s.data[0]);if(o.has(n))throw new Error(`${t.id} ${i} must use a distinct physical buffer allocation`);o.add(n)}}function Rt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Pt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const Y=256,nr=4294967295;function ar(t,e,o){if(t.topology.graph.vertexCount===0&&!t.converged)return;const r={id:t.id,vertexCount:t.topology.graph.vertexCount,offsets:e.importGPUVector(`${t.id}-offsets`,t.topology.forward.offsets).data[0],neighbors:e.importGPUVector(`${t.id}-neighbors`,t.topology.forward.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-overflow`,t.topology.forward.overflow).data[0],output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.converged?{converged:e.importGPUVector(`${t.id}-converged`,t.converged).data[0]}:{},maxComputeWorkgroupsPerDimension:o};e.add(ur(r,t.iterations))}function ur(t,e){if(t.vertexCount===0&&!t.converged)return[];const o=[dr(t)];if(t.vertexCount&&t.neighbors.length)for(let r=0;r<e;r++)t.converged&&o.push(cr({state:t,iteration:r})),o.push(lr({state:t,iteration:r}),fr({state:t,iteration:r}));return o}function ke(t){return t.overflow?`overflow[${a(t.overflow)}u] != 0u`:`overflow[${a(t.offsets)+t.vertexCount}u] > ${t.neighbors.length}u`}function dr(t){const e={...t.vertexCount?{output:{view:t.output,usage:"storage-write",atomic:!0}}:{},...t.vertexMask&&t.vertexCount?{vertexMask:{view:t.vertexMask,usage:"storage-read"}}:{},overflow:{view:t.overflow??t.offsets,usage:"storage-read"},...t.converged?{converged:{view:t.converged,usage:"storage-write",atomic:!0}}:{}},o=t.converged?`const CONVERGED_OFFSET: u32 = ${a(t.converged)}u;`:"",r=t.vertexMask?`vertexMask[${a(t.vertexMask)}u + index] != 0u`:"true",i=t.vertexCount?`if (index < VERTEX_COUNT) {
    let component = select(${nr}u, index, !hasOverflow && (${r}));
    atomicStore(&output[OUTPUT_OFFSET + index], component);
  }`:"",s=t.converged?`if (index == 0u) {
    let emptyAndValid = (VERTEX_COUNT == 0u || ${t.neighbors.length}u == 0u) && !hasOverflow;
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, emptyAndValid));
  }`:"",n=Me(Math.max(t.vertexCount,1),t.maxComputeWorkgroupsPerDimension),u=`
const VERTEX_COUNT: u32 = ${t.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(t.output)}u;
${o}
${V(e)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(n,Y)}
  let hasOverflow = ${ke(t)};
  ${i}
  ${s}
}`;return De({id:`${t.id}-initialize`,source:u,bindings:e,dispatchLayout:n})}function cr(t){const{state:e}=t,o=e.converged,r={overflow:{view:e.overflow??e.offsets,usage:"storage-read"},converged:{view:o,usage:"storage-write",atomic:!0}},i=Me(1,e.maxComputeWorkgroupsPerDimension),s=`
const CONVERGED_OFFSET: u32 = ${a(o)}u;
${V(r)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(i,Y)}
  if (index != 0u) { return; }
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, (${ke(e)})));
}`;return De({id:`${e.id}-iteration-${t.iteration}-reset`,source:s,bindings:r,dispatchLayout:i})}function lr(t){const{state:e}=t,o={offsets:{view:e.offsets,usage:"storage-read"},neighbors:{view:e.neighbors,usage:"storage-read"},...e.adjacencyMask?{adjacencyMask:{view:e.adjacencyMask,usage:"storage-read"}}:{},output:{view:e.output,usage:"storage-read-write",atomic:!0},overflow:{view:e.overflow??e.offsets,usage:"storage-read"},...e.converged?{converged:{view:e.converged,usage:"storage-read-write",atomic:!0}}:{}},r=e.converged?`const CONVERGED_OFFSET: u32 = ${a(e.converged)}u;`:"",i=e.converged?"if (previous > lower) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }":"",s=Me(e.vertexCount,e.maxComputeWorkgroupsPerDimension),n=e.adjacencyMask?`if (adjacencyMask[${a(e.adjacencyMask)}u + slot] == 0u) { continue; }`:"",u=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const CAPACITY: u32 = ${e.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${a(e.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${a(e.neighbors)}u;
const OUTPUT_OFFSET: u32 = ${a(e.output)}u;
${r}
${V(o)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(s,Y)}
  if (index >= VERTEX_COUNT || (${ke(e)})) { return; }
  let first = min(offsets[OFFSETS_OFFSET + index], CAPACITY);
  let last = min(offsets[OFFSETS_OFFSET + index + 1u], CAPACITY);
  for (var slot = first; slot < last; slot++) {
    ${n}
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
}`;return De({id:`${e.id}-iteration-${t.iteration}-hook`,source:u,bindings:o,dispatchLayout:s})}function fr(t){const{state:e}=t,o={output:{view:e.output,usage:"storage-read-write",atomic:!0},overflow:{view:e.overflow??e.offsets,usage:"storage-read"},...e.converged?{converged:{view:e.converged,usage:"storage-read-write",atomic:!0}}:{}},r=e.converged?`const CONVERGED_OFFSET: u32 = ${a(e.converged)}u;`:"",i=e.converged?`if (previous > parentComponent) {
    atomicStore(&converged[CONVERGED_OFFSET], 0u);
  }`:"",s=Me(e.vertexCount,e.maxComputeWorkgroupsPerDimension),n=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(e.output)}u;
${r}
${V(o)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(s,Y)}
  if (index >= VERTEX_COUNT || (${ke(e)})) { return; }
  let component = atomicLoad(&output[OUTPUT_OFFSET + index]);
  if (component >= VERTEX_COUNT) { return; }
  let parentComponent = atomicLoad(&output[OUTPUT_OFFSET + component]);
  if (parentComponent >= component) { return; }
  let previous = atomicMin(&output[OUTPUT_OFFSET + index], parentComponent);
  ${i}
}`;return De({id:`${e.id}-iteration-${t.iteration}-jump`,source:n,bindings:o,dispatchLayout:s})}function Me(t,e){return j("GPUGraphAlgorithmsConnectedComponents",t,Y,e)}const gr=32,vr=1024,Oe=4;class hr{id;topology;output;iterations;converged;constructor(e){this.id=e.id??"gpu-graph-connected-components",this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??gr,this.converged=e.converged,pr(this.iterations,this.id),At(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&At(this.converged,1,`${this.id} converged`),Er(this)}addToGraph(e){ar(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function pr(t,e){if(!Number.isSafeInteger(t)||t<1||t>vr)throw new Error(`${e} iterations must be a safe integer between one and 1024`)}function At(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==Oe||t.rowByteLength!==Oe||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);const r=t.data[0];if(r.format!=="uint32"||r.length!==e||r.stride!==1||r.byteStride!==Oe||r.rowByteLength!==Oe||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%Oe!==0)throw new Error(`${o} must contain one packed, uint32-aligned chunk`)}function Er(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Ut(e.forward),...e.reverse?Ut(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const s of o)for(const n of s.data)r.add(Nt(n));const i=[{name:"output",vector:t.output},...t.converged?[{name:"converged",vector:t.converged}]:[]];for(const{name:s,vector:n}of i){const u=Nt(n.data[0]);if(r.has(u))throw new Error(`${t.id} ${s} must use a distinct physical buffer allocation`);r.add(u)}}function Ut(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Nt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const H=256,lo=4294967295;function Or(t,e,o){const r=t.topology.graph.vertexCount;if(r===0&&!t.converged)return;const i=t.topology.graph.directed?t.topology.reverse:void 0,s={id:t.id,vertexCount:r,forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,t.topology.forward.neighbors).data[0],forwardOverflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.converged?{converged:e.importGPUVector(`${t.id}-converged`,t.converged).data[0]}:{},...r>0?{scratch:q(e,`${t.id}-next-labels`,"uint32",r)}:{},maxComputeWorkgroupsPerDimension:o};if(wr(e,s),r!==0)for(let n=0;n<t.iterations;n++)s.converged&&Sr(e,{state:s,iteration:n}),mr(e,{state:s,iteration:n}),Tr(e,{state:s,iteration:n})}function wr(t,e){const o={output:{view:e.output,usage:"storage-write"},forwardOverflow:{view:e.forwardOverflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.converged?{converged:{view:e.converged,usage:"storage-write",atomic:!0}}:{}},r=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(e.reverseOverflow)}u;`:"",i=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",s=e.converged?`const CONVERGED_OFFSET: u32 = ${a(e.converged)}u;`:"",n=e.converged?`if (index == 0u) {
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, VERTEX_COUNT == 0u && !hasOverflow));
  }`:"",u=Ge(e,Math.max(e.vertexCount,1)),d=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(e.output)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${a(e.forwardOverflow)}u;
${r}
${s}
${V(o)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(u,H)}
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${i};
  if (index < VERTEX_COUNT) {
    output[OUTPUT_OFFSET + index] = select(index, ${lo}u, hasOverflow);
  }
  ${n}
}`;t.add(O({id:`${e.id}-initialize`,source:d,bindings:o,dispatchLayout:u}))}function Sr(t,e){const{state:o}=e,r=o.converged,i={forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{},converged:{view:r,usage:"storage-write",atomic:!0}},s=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",n=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",u=Ge(o,1),d=`
const FORWARD_OVERFLOW_OFFSET: u32 = ${a(o.forwardOverflow)}u;
const CONVERGED_OFFSET: u32 = ${a(r)}u;
${s}
${V(i)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(u,H)}
  if (index != 0u) { return; }
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${n};
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, hasOverflow));
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-reset`,source:d,bindings:i,dispatchLayout:u}))}function mr(t,e){const{state:o}=e,r=o.scratch,i={output:{view:o.output,usage:"storage-read"},scratch:{view:r,usage:"storage-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},s=!!(o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow),n=s?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${a(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${a(o.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",u=s?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",d=s?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT && neighbor != vertex && output[OUTPUT_OFFSET + neighbor] == candidate) {
      votes++;
    }
  }`:"",c=s?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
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
  }`:"",v=Ge(o,o.vertexCount),g=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const OUTPUT_OFFSET: u32 = ${a(o.output)}u;
const SCRATCH_OFFSET: u32 = ${a(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${a(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${a(o.forwardNeighbors)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${a(o.forwardOverflow)}u;
${n}
${V(i)}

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
  ${d}
  return votes;
}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(v,H)}
  if (index >= VERTEX_COUNT) { return; }
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${u}) {
    scratch[SCRATCH_OFFSET + index] = ${lo}u;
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
  ${c}
  scratch[SCRATCH_OFFSET + index] = selectedLabel;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-vote`,source:g,bindings:i,dispatchLayout:v}))}function Tr(t,e){const{state:o}=e,r=o.scratch,i={output:{view:o.output,usage:"storage-read-write"},scratch:{view:r,usage:"storage-read"},...o.converged?{converged:{view:o.converged,usage:"storage-read-write",atomic:!0}}:{}},s=o.converged?`const CONVERGED_OFFSET: u32 = ${a(o.converged)}u;`:"",n=o.converged?"if (nextLabel != previousLabel) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }":"",u=Ge(o,o.vertexCount),d=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(o.output)}u;
const SCRATCH_OFFSET: u32 = ${a(r)}u;
${s}
${V(i)}

@compute @workgroup_size(${H})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(u,H)}
  if (index >= VERTEX_COUNT) { return; }
  let previousLabel = output[OUTPUT_OFFSET + index];
  let nextLabel = scratch[SCRATCH_OFFSET + index];
  output[OUTPUT_OFFSET + index] = nextLabel;
  ${n}
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-publish`,source:d,bindings:i,dispatchLayout:u}))}function Ge(t,e){return _r(e,t.maxComputeWorkgroupsPerDimension)}function _r(t,e){return j("GPUGraphAlgorithmsLabelPropagation",t,H,e)}const xr=32,Fr=1024,we=4;class $r{id;topology;output;iterations;converged;constructor(e){if(this.id=e.id??"gpu-graph-label-propagation",this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??xr,this.converged=e.converged,!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Fr)throw new Error(`${this.id} iterations must be a safe integer between one and 1024`);if(this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed weak-neighbor votes require reverse adjacency`);Lt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&Lt(this.converged,1,`${this.id} converged`),Cr(this)}addToGraph(e){Or(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Lt(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==we||t.rowByteLength!==we||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);const r=t.data[0];if(r.format!=="uint32"||r.length!==e||r.stride!==1||r.byteStride!==we||r.rowByteLength!==we||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%we!==0)throw new Error(`${o} must contain one packed, uint32-aligned chunk`)}function Cr(t){const{topology:e}=t,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Dt(e.forward),...e.reverse?Dt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const s of o)for(const n of s.data)r.add(kt(n));const i=[{name:"output",vector:t.output},...t.converged?[{name:"converged",vector:t.converged}]:[]];for(const{name:s,vector:n}of i){const u=kt(n.data[0]);if(r.has(u))throw new Error(`${t.id} ${s} must use a distinct physical buffer allocation`);r.add(u)}}function Dt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function kt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const A=256;function br(t,e,o){if(t.topology.graph.vertexCount===0&&!t.residual)return;const r=t.topology.graph.directed,i=e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],s=r?t.topology.reverse:t.topology.forward,n={id:t.id,vertexCount:t.topology.graph.vertexCount,damping:t.damping,forwardOffsets:i,incomingOffsets:r?e.importGPUVector(`${t.id}-incoming-offsets`,s.offsets).data[0]:i,incomingNeighbors:e.importGPUVector(`${t.id}-incoming-neighbors`,s.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...r?{reverseOverflow:e.importGPUVector(`${t.id}-incoming-overflow`,s.overflow).data[0]}:{},output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.residual?{residual:e.importGPUVector(`${t.id}-residual`,t.residual).data[0]}:{},maxComputeWorkgroupsPerDimension:o};if(yr(e,n),n.vertexCount===0)return;const u=q(e,`${n.id}-workspace`,"float32",n.vertexCount),d=Ir(e,n);for(let c=0;c<t.iterations;c++){Vr(e,{state:n,workspace:u,iteration:c});const v=je(e,{id:`${n.id}-iteration-${c}-dangling`,state:n,input:u,levels:d});Rr(e,{state:n,workspace:u,danglingMass:v,iteration:c});const g=je(e,{id:`${n.id}-iteration-${c}-sum`,state:n,input:u,levels:d}),h=!!(n.residual&&c===t.iterations-1);Pr(e,{state:n,workspace:u,rankSum:g,iteration:c,collectResidual:h}),h&&je(e,{id:`${n.id}-residual`,state:n,input:u,levels:d,output:n.residual})}}function yr(t,e){const o={output:{view:e.output,usage:"storage-write"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.residual?{residual:{view:e.residual,usage:"storage-write"}}:{}},r=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(e.reverseOverflow)}u;`:"",i=e.residual?`const RESIDUAL_OFFSET: u32 = ${a(e.residual)}u;`:"",s=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",n=e.residual?"if (index == 0u) { residual[RESIDUAL_OFFSET] = 0.0; }":"",u=$e(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(e.output)}u;
const OVERFLOW_OFFSET: u32 = ${a(e.overflow)}u;
${r}
${i}
${V(o)}

@compute @workgroup_size(${A})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(u,A)}
  if (index < VERTEX_COUNT) {
    let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${s};
    let uniformScore = 1.0 / f32(max(VERTEX_COUNT, 1u));
    output[OUTPUT_OFFSET + index] = select(uniformScore, 0.0, hasOverflow);
  }
  ${n}
}`;t.add(O({id:`${e.id}-initialize`,source:d,bindings:o,dispatchLayout:u}))}function Ir(t,e){const o=[];let r=e.vertexCount;do r=Math.ceil(r/A),o.push(q(t,`${e.id}-reduction-level-${o.length}`,"float32",r));while(r>1);return o}function Vr(t,e){const{state:o,workspace:r}=e,i={output:{view:o.output,usage:"storage-read"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},workspace:{view:r,usage:"storage-write"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},s=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",n=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",u=$e(o.vertexCount,o.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(o.output)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${a(o.forwardOffsets)}u;
const WORKSPACE_OFFSET: u32 = ${a(r)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
${s}
${V(i)}

@compute @workgroup_size(${A})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(u,A)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${n};
  var contribution = 0.0;
  if (!hasOverflow) {
    let degree =
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u] -
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index];
    if (degree == 0u) { contribution = output[OUTPUT_OFFSET + index]; }
  }
  workspace[WORKSPACE_OFFSET + index] = contribution;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-gather-dangling`,source:d,bindings:i,dispatchLayout:u}))}function Rr(t,e){const{state:o,workspace:r,danglingMass:i}=e,s={output:{view:o.output,usage:"storage-read"},workspace:{view:r,usage:"storage-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},...o.reverseOverflow?{incomingOffsets:{view:o.incomingOffsets,usage:"storage-read"}}:{},incomingNeighbors:{view:o.incomingNeighbors,usage:"storage-read"},danglingMass:{view:i,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},n=o.reverseOverflow?`const INCOMING_OFFSETS_OFFSET: u32 = ${a(o.incomingOffsets)}u;`:"",u=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",d=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",c=o.reverseOverflow?"incomingOffsets":"forwardOffsets",v=o.reverseOverflow?"INCOMING_OFFSETS_OFFSET":"FORWARD_OFFSETS_OFFSET",g=$e(o.vertexCount,o.maxComputeWorkgroupsPerDimension),h=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${o.incomingNeighbors.length}u;
const DAMPING: f32 = ${o.damping};
const OUTPUT_OFFSET: u32 = ${a(o.output)}u;
const WORKSPACE_OFFSET: u32 = ${a(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${a(o.forwardOffsets)}u;
const INCOMING_NEIGHBORS_OFFSET: u32 = ${a(o.incomingNeighbors)}u;
const DANGLING_MASS_OFFSET: u32 = ${a(i)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
${n}
${u}
${V(s)}

@compute @workgroup_size(${A})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(g,A)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${d};
  if (hasOverflow) {
    workspace[WORKSPACE_OFFSET + index] = 0.0;
    return;
  }
  let first = min(${c}[${v} + index], CAPACITY);
  let last = min(${c}[${v} + index + 1u], CAPACITY);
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
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-pull`,source:h,bindings:s,dispatchLayout:g}))}function Pr(t,e){const{state:o,workspace:r,rankSum:i}=e,s={output:{view:o.output,usage:"storage-read-write"},workspace:{view:r,usage:e.collectResidual?"storage-read-write":"storage-read"},rankSum:{view:i,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},n=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",u=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",d=e.collectResidual?"workspace[WORKSPACE_OFFSET + index] = difference;":"",c=$e(o.vertexCount,o.maxComputeWorkgroupsPerDimension),v=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${a(o.output)}u;
const WORKSPACE_OFFSET: u32 = ${a(r)}u;
const RANK_SUM_OFFSET: u32 = ${a(i)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
${n}
${V(s)}

@compute @workgroup_size(${A})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(c,A)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${u};
  let total = rankSum[RANK_SUM_OFFSET];
  let validTotal = total > 0.0 && total == total && abs(total) <= 3.402823466e+38;
  var next = 0.0;
  var difference = 0.0;
  if (!hasOverflow && validTotal) {
    next = workspace[WORKSPACE_OFFSET + index] / total;
    difference = abs(next - output[OUTPUT_OFFSET + index]);
  }
  output[OUTPUT_OFFSET + index] = next;
  ${d}
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-normalize`,source:v,bindings:s,dispatchLayout:c}))}function je(t,e){let o=e.input;for(const[r,i]of e.levels.entries()){const n=r===e.levels.length-1&&e.output?e.output:i;Ar(t,{id:`${e.id}-level-${r}`,input:o,output:n,maxComputeWorkgroupsPerDimension:e.state.maxComputeWorkgroupsPerDimension}),o=n}return o}function Ar(t,e){const o={inputValues:{view:e.input,usage:"storage-read"},outputValues:{view:e.output,usage:"storage-write"}},r=$e(e.input.length,e.maxComputeWorkgroupsPerDimension),i=bo(t.device)==="subgroups",s=i?`let subgroupTotal = subgroupAdd(value);
  if (subgroupInvocationId == 0u) {
    reductionValues[subgroupId] = subgroupTotal;
  }
  workgroupBarrier();
  let subgroupCount = ${A}u / subgroupSize;
  if (subgroupCount > 1u) {
    for (var stride = subgroupCount / 2u; stride > 0u; stride /= 2u) {
      if (localInvocationIndex < stride) {
        reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
      }
      workgroupBarrier();
    }
  }`:`reductionValues[localInvocationIndex] = value;
  workgroupBarrier();

  for (var stride = ${A/2}u; stride > 0u; stride /= 2u) {
    if (localInvocationIndex < stride) {
      reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
    }
    workgroupBarrier();
  }`,n=`
${i?`enable subgroups;
requires subgroup_id;`:""}
const INPUT_COUNT: u32 = ${e.input.length}u;
const OUTPUT_COUNT: u32 = ${e.output.length}u;
const INPUT_OFFSET: u32 = ${a(e.input)}u;
const OUTPUT_OFFSET: u32 = ${a(e.output)}u;
${V(o)}
var<workgroup> reductionValues: array<f32, ${A}>;

@compute @workgroup_size(${A})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  ${i?`@builtin(subgroup_invocation_id) subgroupInvocationId: u32,
  @builtin(subgroup_size) subgroupSize: u32,
  @builtin(subgroup_id) subgroupId: u32,`:""}
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(r,A)}
  if (workgroupIndex >= OUTPUT_COUNT) { return; }
  var value = 0.0;
  if (index < INPUT_COUNT) { value = inputValues[INPUT_OFFSET + index]; }
  ${s}
  if (localInvocationIndex == 0u) {
    outputValues[OUTPUT_OFFSET + workgroupIndex] = reductionValues[0];
  }
}`;t.add(O({id:e.id,source:n,bindings:o,dispatchLayout:r}))}function $e(t,e){return j("GPUGraphAlgorithmsPageRank",t,A,e)}const Ur=.85,Nr=40,Lr=1024,Se=4;class Dr{id;topology;output;damping;iterations;residual;constructor(e){if(this.id=e.id??"gpu-graph-page-rank",this.topology=e.topology,this.output=e.output,this.damping=e.damping??Ur,this.iterations=e.iterations??Nr,this.residual=e.residual,this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed PageRank requires reverse adjacency`);if(!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw new Error(`${this.id} damping must be a finite number between zero and one`);if(!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Lr)throw new Error(`${this.id} iterations must be a safe integer between one and 1024`);Mt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.residual&&Mt(this.residual,1,`${this.id} residual`),kr(this)}addToGraph(e){br(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Mt(t,e,o){if(t.data.length!==1||t.format!=="float32"||t.stride!==1||t.byteStride!==Se||t.rowByteLength!==Se||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed float32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} float32 rows`);const r=t.data[0];if(r.format!=="float32"||r.length!==e||r.stride!==1||r.byteStride!==Se||r.rowByteLength!==Se||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%Se!==0)throw new Error(`${o} must contain one packed, float32-aligned chunk`)}function kr(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Gt(e.forward),...e.reverse?Gt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const s of o)for(const n of s.data)r.add(Wt(n));const i=[{name:"output",vector:t.output},...t.residual?[{name:"residual",vector:t.residual}]:[]];for(const{name:s,vector:n}of i){const u=Wt(n.data[0]);if(r.has(u))throw new Error(`${t.id} ${s} must use a distinct physical buffer allocation`);r.add(u)}}function Gt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Wt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const D=256,Mr=1e-4;function Gr(t,e,o){if(t.topology.graph.vertexCount===0&&!t.reset)return;const r=t.topology.graph.directed,i=t.topology.reverse,s={id:t.id,vertexCount:t.topology.graph.vertexCount,seed:t.seed,repulsion:t.repulsion,attraction:t.attraction,gravity:t.gravity,damping:t.damping,maxVelocity:t.maxVelocity,timeStep:t.timeStep,positions:e.importGPUVector(`${t.id}-positions`,t.positions).data[0],velocities:e.importGPUVector(`${t.id}-velocities`,t.velocities).data[0],...t.pinned?{pinned:e.importGPUVector(`${t.id}-pinned`,t.pinned).data[0]}:{},...t.reset?{reset:e.importGPUVector(`${t.id}-reset`,t.reset).data[0]}:{},forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,t.topology.forward.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...r&&i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},maxComputeWorkgroupsPerDimension:o};if(s.reset&&s.vertexCount>0&&Wr(e,s),s.reset&&Br(e,s),s.vertexCount!==0)for(let n=0;n<t.iterationsPerFrame;n++)zr(e,{state:s,iteration:n}),Xr(e,{state:s,iteration:n})}function Wr(t,e){const o=e.reset,r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:o,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(e.reverseOverflow)}u;`:"",s=e.pinned?`const PINNED_OFFSET: u32 = ${a(e.pinned)}u;`:"",n=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",u=e.pinned?"pinned[PINNED_OFFSET + index] != 0u":"false",d=Be(e.vertexCount,e.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SEED: u32 = ${e.seed}u;
const POSITIONS_OFFSET: u32 = ${a(e.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(e.velocities)}u;
const RESET_OFFSET: u32 = ${a(o)}u;
const OVERFLOW_OFFSET: u32 = ${a(e.overflow)}u;
${i}
${s}
${We(r)}

fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  result ^= result >> 16u;
  return result;
}

@compute @workgroup_size(${D})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(d,D)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${n};
  if (hasOverflow || ${u}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;t.add(O({id:`${e.id}-initialize`,source:c,bindings:r,dispatchLayout:d}))}function Br(t,e){const o=e.reset,r={reset:{view:o,usage:"storage-write"}},i=Be(1,e.maxComputeWorkgroupsPerDimension),s=`
const RESET_OFFSET: u32 = ${a(o)}u;
${We(r)}

@compute @workgroup_size(${D})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(i,D)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;t.add(O({id:`${e.id}-clear-reset`,source:s,bindings:r,dispatchLayout:i}))}function zr(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},i=o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${a(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${a(o.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",s=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",n=o.reverseOffsets&&o.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:"",u=Math.ceil(o.vertexCount/D),d=Be(o.vertexCount,o.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const TILE_COUNT: u32 = ${u}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(o.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${a(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${a(o.forwardNeighbors)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
const REPULSION: f32 = ${o.repulsion};
const ATTRACTION: f32 = ${o.attraction};
const GRAVITY: f32 = ${o.gravity};
const DAMPING: f32 = ${o.damping};
const MAX_VELOCITY: f32 = ${o.maxVelocity};
const TIME_STEP: f32 = ${o.timeStep};
const MINIMUM_DISTANCE_SQUARED: f32 = ${Mr};
${i}
${We(r)}
var<workgroup> tilePositions: array<vec2<f32>, ${D}>;

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${D})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(d,D)}
  if (workgroupIndex >= TILE_COUNT) { return; }
  let isActiveVertex = index < VERTEX_COUNT;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${s};
  var position = vec2<f32>(0.0);
  if (isActiveVertex) { position = readPosition(index); }
  var force = -GRAVITY * position;

  for (var tile = 0u; tile < TILE_COUNT; tile++) {
    let sourceVertex = tile * ${D}u + localInvocationIndex;
    if (sourceVertex < VERTEX_COUNT) {
      tilePositions[localInvocationIndex] = readPosition(sourceVertex);
    } else {
      tilePositions[localInvocationIndex] = vec2<f32>(0.0);
    }
    workgroupBarrier();

    if (isActiveVertex && !hasOverflow) {
      let firstVertex = tile * ${D}u;
      let count = min(${D}u, VERTEX_COUNT - firstVertex);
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
  ${n}
  let previousVelocity = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previousVelocity + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-forces`,source:c,bindings:r,dispatchLayout:d}))}function Xr(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read-write"},velocities:{view:o.velocities,usage:"storage-read-write"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{},...o.pinned?{pinned:{view:o.pinned,usage:"storage-read"}}:{}},i=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",s=o.pinned?`const PINNED_OFFSET: u32 = ${a(o.pinned)}u;`:"",n=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",u=o.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",d=Be(o.vertexCount,o.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const TIME_STEP: f32 = ${o.timeStep};
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(o.velocities)}u;
const OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
${i}
${s}
${We(r)}

@compute @workgroup_size(${D})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(d,D)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  let blocked = overflow[OVERFLOW_OFFSET] != 0u${n}${u};
  if (blocked) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-integrate`,source:c,bindings:r,dispatchLayout:d}))}function We(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",s=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${s}>;`}).join(`
`)}function Be(t,e){return j("GPUGraphAlgorithmsForceLayout",t,D,e)}const Yr=4294967295,Hr=1024,Bt=4;class qr{id;topology;positions;velocities;pinned;reset;seed;iterationsPerFrame;repulsion;attraction;gravity;damping;maxVelocity;timeStep;constructor(e){if(this.id=e.id??"gpu-graph-force-layout",this.topology=e.topology,this.positions=e.positions,this.velocities=e.velocities,this.pinned=e.pinned,this.reset=e.reset,this.seed=e.seed??0,this.iterationsPerFrame=e.iterationsPerFrame??4,this.repulsion=e.repulsion??1,this.attraction=e.attraction??.1,this.gravity=e.gravity??.01,this.damping=e.damping??.9,this.maxVelocity=e.maxVelocity??1,this.timeStep=e.timeStep??1,this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed force layout requires reverse adjacency`);if(!Number.isSafeInteger(this.seed)||this.seed<0||this.seed>Yr)throw new Error(`${this.id} seed must be an unsigned 32-bit integer`);if(!Number.isSafeInteger(this.iterationsPerFrame)||this.iterationsPerFrame<1||this.iterationsPerFrame>Hr)throw new Error(`${this.id} iterationsPerFrame must be an integer between one and 1024`);if(Ze(this.repulsion,`${this.id} repulsion`),Ze(this.attraction,`${this.id} attraction`),Ze(this.gravity,`${this.id} gravity`),!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw new Error(`${this.id} damping must be a finite number between zero and one`);zt(this.maxVelocity,`${this.id} maxVelocity`),zt(this.timeStep,`${this.id} timeStep`);const o=this.topology.graph.vertexCount;Ve(this.positions,"float32x2",o,`${this.id} positions`),Ve(this.velocities,"float32x2",o,`${this.id} velocities`),this.pinned&&Ve(this.pinned,"uint32",o,`${this.id} pinned`),this.reset&&Ve(this.reset,"uint32",1,`${this.id} reset`);const r=Ue(this.positions.data[0]).usage,i=C.STORAGE|C.VERTEX;if((r&i)!==i)throw new Error(`${this.id} positions require both STORAGE and VERTEX buffer usage`);if((Ue(this.velocities.data[0]).usage&C.STORAGE)===0)throw new Error(`${this.id} velocities require STORAGE buffer usage`);Kr(this)}addToGraph(e){Gr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Ze(t,e){if(!Number.isFinite(t)||t<0)throw new Error(`${e} must be a finite non-negative number`)}function zt(t,e){if(!Number.isFinite(t)||t<=0)throw new Error(`${e} must be a finite positive number`)}function Ve(t,e,o,r){const i=e==="float32x2"?2:1,s=i*Bt;if(t.data.length!==1||t.format!==e||t.stride!==i||t.byteStride!==s||t.rowByteLength!==s||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${r} must contain exactly one packed ${e} chunk`);if(t.length!==o)throw new Error(`${r} must contain exactly ${o} ${e} rows`);const n=t.data[0];if(n.format!==e||n.length!==o||n.stride!==i||n.byteStride!==s||n.rowByteLength!==s||n.valueLength!==n.length||!Number.isSafeInteger(n.byteOffset)||n.byteOffset<0||n.byteOffset%Bt!==0)throw new Error(`${r} must contain one packed, uint32-aligned ${e} chunk`)}function Kr(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Xt(e.forward),...e.reverse?Xt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const s of o)for(const n of s.data)r.add(Ue(n));const i=[{name:"positions",vector:t.positions},{name:"velocities",vector:t.velocities},...t.pinned?[{name:"pinned",vector:t.pinned}]:[],...t.reset?[{name:"reset",vector:t.reset}]:[]];for(const{name:s,vector:n}of i){const u=Ue(n.data[0]);if(r.has(u))throw new Error(`${t.id} ${s} must use a distinct physical buffer allocation`);r.add(u)}}function Xt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Ue(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const U=256,jr=1e-4;function Zr(t,e,o){const r=t.layout,i=r.topology.reverse,s={id:t.id,vertexCount:r.topology.graph.vertexCount,cellCount:t.cellCount,gridSize:t.gridSize,bounds:t.bounds,theta:t.theta,nearCellRadius:t.nearCellRadius,seed:r.seed,repulsion:r.repulsion,attraction:r.attraction,gravity:r.gravity,damping:r.damping,maxVelocity:r.maxVelocity,timeStep:r.timeStep,positions:e.importGPUVector(`${t.id}-positions`,r.positions).data[0],velocities:e.importGPUVector(`${t.id}-velocities`,r.velocities).data[0],...r.pinned?{pinned:e.importGPUVector(`${t.id}-pinned`,r.pinned).data[0]}:{},...r.reset?{reset:e.importGPUVector(`${t.id}-reset`,r.reset).data[0]}:{},forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,r.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,r.topology.forward.neighbors).data[0],forwardOverflow:e.importGPUVector(`${t.id}-forward-overflow`,r.topology.forward.overflow).data[0],...r.topology.graph.directed&&i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},cellOffsets:e.importGPUVector(`${t.id}-cell-offsets`,t.cellOffsets).data[0],vertexIds:e.importGPUVector(`${t.id}-vertex-ids`,t.vertexIds).data[0],cellCenters:e.importGPUVector(`${t.id}-cell-centers`,t.cellCenters).data[0],count:e.importGPUVector(`${t.id}-index-count`,t.count).data[0],overflow:e.importGPUVector(`${t.id}-index-overflow`,t.overflow).data[0],validity:q(e,`${t.id}-validity`,"uint32",1),maxComputeWorkgroupsPerDimension:o};s.reset&&s.vertexCount>0&&Qr(e,s),s.reset&&Jr(e,s);const n=s.vertexCount===0?1:r.iterationsPerFrame;for(let u=0;u<n;u++){const d=new Fo({id:`${s.id}-iteration-${u}-index`,positions:s.positions,gridSize:s.gridSize,bounds:s.bounds,cellOffsets:s.cellOffsets,objectIds:s.vertexIds,count:s.count,overflow:s.overflow});no(e,$o(d,e,s.maxComputeWorkgroupsPerDimension)),ei(e,{state:s,iteration:u}),ti(e,{state:s,iteration:u}),s.vertexCount>0&&(oi(e,{state:s,iteration:u}),ri(e,{state:s,iteration:u}),ii(e,{state:s,iteration:u}))}}function Qr(t,e){const o=e.reset,r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:o,usage:"storage-read"},forwardOverflow:{view:e.forwardOverflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(e.reverseOverflow)}u;`:"",s=e.pinned?`const PINNED_OFFSET: u32 = ${a(e.pinned)}u;`:"",n=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",u=e.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",d=oe(e,e.vertexCount),c=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SEED: u32 = ${e.seed}u;
const POSITIONS_OFFSET: u32 = ${a(e.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(e.velocities)}u;
const RESET_OFFSET: u32 = ${a(o)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${a(e.forwardOverflow)}u;
${i}
${s}
${te(r)}

fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  result ^= result >> 16u;
  return result;
}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(d,U)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${n}${u}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;t.add(O({id:`${e.id}-initialize`,source:c,bindings:r,dispatchLayout:d}))}function Jr(t,e){const o=e.reset,r={reset:{view:o,usage:"storage-write"}},i=oe(e,1),s=`
const RESET_OFFSET: u32 = ${a(o)}u;
${te(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(i,U)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;t.add(O({id:`${e.id}-clear-reset`,source:s,bindings:r,dispatchLayout:i}))}function ei(t,e){const{state:o}=e,r={count:{view:o.count,usage:"storage-read"},indexOverflow:{view:o.overflow,usage:"storage-read"},forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},validity:{view:o.validity,usage:"storage-write"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},i=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${a(o.reverseOverflow)}u;`:"",s=o.reverseOverflow?" && reverseOverflow[REVERSE_OVERFLOW_OFFSET] == 0u":"",n=oe(o,1),u=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const COUNT_OFFSET: u32 = ${a(o.count)}u;
const INDEX_OVERFLOW_OFFSET: u32 = ${a(o.overflow)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${a(o.forwardOverflow)}u;
const VALIDITY_OFFSET: u32 = ${a(o.validity)}u;
${i}
${te(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(n,U)}
  if (index != 0u) { return; }
  let isValid =
    count[COUNT_OFFSET] == VERTEX_COUNT &&
    indexOverflow[INDEX_OVERFLOW_OFFSET] == 0u &&
    forwardOverflow[FORWARD_OVERFLOW_OFFSET] == 0u${s};
  validity[VALIDITY_OFFSET] = select(0u, 1u, isValid);
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-validate`,source:u,bindings:r,dispatchLayout:n}))}function ti(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},cellOffsets:{view:o.cellOffsets,usage:"storage-read"},vertexIds:{view:o.vertexIds,usage:"storage-read"},cellCenters:{view:o.cellCenters,usage:"storage-write"},validity:{view:o.validity,usage:"storage-read"}},i=oe(o,o.cellCount),s=`
const CELL_COUNT: u32 = ${o.cellCount}u;
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${o.vertexIds.length}u;
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const CELL_OFFSETS_OFFSET: u32 = ${a(o.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${a(o.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${a(o.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${a(o.validity)}u;
${te(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(i,U)}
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
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-cell-centers`,source:s,bindings:r,dispatchLayout:i}))}function oi(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},cellOffsets:{view:o.cellOffsets,usage:"storage-read"},vertexIds:{view:o.vertexIds,usage:"storage-read"},cellCenters:{view:o.cellCenters,usage:"storage-read"},validity:{view:o.validity,usage:"storage-read"}},i=oe(o,o.vertexCount),s=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CELL_COUNT: u32 = ${o.cellCount}u;
const WIDTH: u32 = ${o.gridSize[0]}u;
const HEIGHT: u32 = ${o.gridSize[1]}u;
const CAPACITY: u32 = ${o.vertexIds.length}u;
const NEAR_CELL_RADIUS: u32 = ${o.nearCellRadius}u;
const MINIMUM_X: f32 = ${k(o.bounds[0])};
const MINIMUM_Y: f32 = ${k(o.bounds[1])};
const MAXIMUM_X: f32 = ${k(o.bounds[2])};
const MAXIMUM_Y: f32 = ${k(o.bounds[3])};
const THETA: f32 = ${k(o.theta)};
const REPULSION: f32 = ${k(o.repulsion)};
const GRAVITY: f32 = ${k(o.gravity)};
const TIME_STEP: f32 = ${k(o.timeStep)};
const MINIMUM_DISTANCE_SQUARED: f32 = ${jr};
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(o.velocities)}u;
const CELL_OFFSETS_OFFSET: u32 = ${a(o.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${a(o.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${a(o.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${a(o.validity)}u;
${te(r)}

${Co}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(i,U)}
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
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-repulsion`,source:s,bindings:r,dispatchLayout:i}))}function ri(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},validity:{view:o.validity,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"}}:{}},i=o.reverseOffsets&&o.reverseNeighbors?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${a(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${a(o.reverseNeighbors)}u;`:"",s=o.reverseOffsets&&o.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:"",n=oe(o,o.vertexCount),u=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(o.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${a(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${a(o.forwardNeighbors)}u;
const VALIDITY_OFFSET: u32 = ${a(o.validity)}u;
const ATTRACTION: f32 = ${k(o.attraction)};
const DAMPING: f32 = ${k(o.damping)};
const MAX_VELOCITY: f32 = ${k(o.maxVelocity)};
const TIME_STEP: f32 = ${k(o.timeStep)};
${i}
${te(r)}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(n,U)}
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
  ${s}
  let previous = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previous + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-attraction`,source:u,bindings:r,dispatchLayout:n}))}function ii(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read-write"},velocities:{view:o.velocities,usage:"storage-read-write"},validity:{view:o.validity,usage:"storage-read"},...o.pinned?{pinned:{view:o.pinned,usage:"storage-read"}}:{}},i=o.pinned?`const PINNED_OFFSET: u32 = ${a(o.pinned)}u;`:"",s=o.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",n=oe(o,o.vertexCount),u=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const POSITIONS_OFFSET: u32 = ${a(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${a(o.velocities)}u;
const VALIDITY_OFFSET: u32 = ${a(o.validity)}u;
const TIME_STEP: f32 = ${k(o.timeStep)};
${i}
${te(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${E(n,U)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (validity[VALIDITY_OFFSET] == 0u${s}) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;t.add(O({id:`${o.id}-iteration-${e.iteration}-integrate`,source:u,bindings:r,dispatchLayout:n}))}function te(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",s=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${s}>;`}).join(`
`)}function k(t){const e=`${Math.fround(t)}`;return e.includes(".")||e.includes("e")?e:`${e}.0`}function oe(t,e){return si(e,t.maxComputeWorkgroupsPerDimension)}function si(t,e){return j("GPUGraphAlgorithmsSpatialForceLayout",t,U,e)}const rt=4294967295,Yt=4;class ni{id;layout;gridSize;bounds;theta;nearCellRadius;cellCount;cellOffsets;vertexIds;cellCenters;count;overflow;constructor(e){if(this.id=e.id??"gpu-graph-spatial-force-layout",this.layout=e.layout,this.gridSize=e.gridSize,this.bounds=e.bounds,this.theta=e.theta??.6,this.nearCellRadius=e.nearCellRadius??1,this.cellOffsets=e.cellOffsets,this.vertexIds=e.vertexIds,this.cellCenters=e.cellCenters,this.count=e.count,this.overflow=e.overflow,this.gridSize.length!==2||this.gridSize.some(r=>!Number.isSafeInteger(r)||r<1))throw new Error(`${this.id} gridSize requires two positive integer dimensions`);const o=this.gridSize[0]*this.gridSize[1];if(!Number.isSafeInteger(o)||o>=rt)throw new Error(`${this.id} grid cell count and trailing offset must fit in uint32`);if(this.cellCount=o,this.bounds.length!==4||!this.bounds.every(Number.isFinite)||this.bounds[0]>=this.bounds[2]||this.bounds[1]>=this.bounds[3])throw new Error(`${this.id} bounds require finite, strictly increasing x and y extents`);if(!Number.isFinite(this.theta)||this.theta<0)throw new Error(`${this.id} theta must be a finite non-negative number`);if(!Number.isSafeInteger(this.nearCellRadius)||this.nearCellRadius<0||this.nearCellRadius>rt)throw new Error(`${this.id} nearCellRadius must be a non-negative uint32`);me(this.cellOffsets,"uint32",`${this.id} cellOffsets`,o+1),me(this.vertexIds,"uint32",`${this.id} vertexIds`),me(this.cellCenters,"float32x2",`${this.id} cellCenters`,o),me(this.count,"uint32",`${this.id} count`,1),me(this.overflow,"uint32",`${this.id} overflow`,1),ai(this)}addToGraph(e){Zr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function me(t,e,o,r){const i=e==="float32x2"?2:1,s=i*Yt;if(t.data.length!==1||t.format!==e||t.stride!==i||t.byteStride!==s||t.rowByteLength!==s||t.valueLength!==t.length||t.bufferLayout||!Number.isSafeInteger(t.length)||t.length<0||t.length>rt)throw new Error(`${o} must contain exactly one packed ${e} chunk`);if(r!==void 0&&t.length!==r)throw new Error(`${o} must contain exactly ${r} ${e} rows`);const n=t.data[0];if(n.format!==e||n.length!==t.length||n.stride!==i||n.byteStride!==s||n.rowByteLength!==s||n.valueLength!==n.length||!Number.isSafeInteger(n.byteOffset)||n.byteOffset<0||n.byteOffset%Yt!==0)throw new Error(`${o} must contain one packed, uint32-aligned ${e} chunk`)}function ai(t){const e=t.layout,o=e.topology,r=[o.graph.sourceVertices,o.graph.targetVertices,...o.graph.edgeWeights?[o.graph.edgeWeights]:[],...o.graph.edgeIds?[o.graph.edgeIds]:[],...Ht(o.forward),...o.reverse?Ht(o.reverse):[],o.invalidEdgeCount,e.positions,e.velocities,...e.pinned?[e.pinned]:[],...e.reset?[e.reset]:[]],i=new Set;for(const n of r)for(const u of n.data)i.add(qt(u));const s=[{name:"cellOffsets",vector:t.cellOffsets},{name:"vertexIds",vector:t.vertexIds},{name:"cellCenters",vector:t.cellCenters},{name:"count",vector:t.count},{name:"overflow",vector:t.overflow}];for(const{name:n,vector:u}of s){const d=qt(u.data[0]);if(i.has(d))throw new Error(`${t.id} ${n} must use a distinct physical buffer allocation`);i.add(d)}}function Ht(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function qt(t){return t.buffer instanceof K?t.buffer.buffer:t.buffer}const Te=4,Kt=8,jt=2,ui=512,di=16384,ci=65536,li=65536,Qe=[-2,-2,2,2],Zt=.1;class fi{id="gpu-graph-deck-effect";props={};useInPicking=!1;device;dataset;graph;topology;degree;pageRank;components;communities;search;layout;spatialLayout;activeLayoutMode;renderMode;renderedVertexCount;renderedEdgeCount;analysisGraph;searchGraph;frameGraph;layoutPaused=!1;buffers=[];vectors=[];seeds;seedCount;activeDepth;pinned;reset;pinnedVertices=new Set;onStats;analysisStages;selectedVertex=0;neighborhoodDepth=jt;completedAnalysisStages=0;searchPending=!0;frameCount=0;previousFrameTime=0;analysisEncodeMilliseconds=0;smoothedFramesPerSecond=0;destroyed=!1;constructor(e,o,r={}){if(e.type!=="webgpu")throw new Error("GraphExplorerEffect requires WebGPU");this.device=e,this.dataset=o,this.onStats=r.onStats;const i=o.sourceChunks.reduce((g,h)=>g+h.length,0),s=Math.max(o.vertexCount*8,i*Te);if(s>e.limits.maxStorageBufferBindingSize||s>e.limits.maxBufferSize)throw new Error("Graph population exceeds the current WebGPU adapter buffer limits");const n=o.vertexCount>=di;if(this.activeLayoutMode=r.layoutMode==="sampled"||n?"sampled":r.layoutMode==="spatial"||o.vertexCount>ui?"spatial":"exact",this.activeLayoutMode==="sampled"&&!r.addSampledLayoutToGraph)throw new Error("Sampled graph layout requires a caller-provided GPU contributor");this.renderMode=r.pointMode??o.vertexCount>=ci?"points":"circles",this.renderedVertexCount=o.vertexCount;const u=Math.max(0,Math.floor(r.maxVisibleEdges??li));if(this.graph=new No({vertexCount:o.vertexCount,directed:!0,sourceVertices:this.createChunkedVector("source-vertices",o.sourceChunks),targetVertices:this.createChunkedVector("target-vertices",o.targetChunks)}),this.renderedEdgeCount=Math.min(this.graph.edgeCount,u),this.topology=new zo({id:"gpu-graph-deck-topology",graph:this.graph,forward:this.createAdjacency("forward",o.vertexCount,this.graph.edgeCount),reverse:this.createAdjacency("reverse",o.vertexCount,this.graph.edgeCount),invalidEdgeCount:this.createScalarVector("invalid-edges","uint32",1)}),this.degree=new jo({id:"gpu-graph-deck-degree",topology:this.topology,output:this.createScalarVector("degrees","uint32",o.vertexCount)}),this.pageRank=new Dr({id:"gpu-graph-deck-page-rank",topology:this.topology,output:this.createScalarVector("importance","float32",o.vertexCount),iterations:n?2:12}),this.components=new hr({id:"gpu-graph-deck-components",topology:this.topology,output:this.createScalarVector("components","uint32",o.vertexCount),iterations:n?2:16}),this.communities=new $r({id:"gpu-graph-deck-communities",topology:this.topology,output:this.createScalarVector("communities","uint32",o.vertexCount),iterations:n?2:8}),this.seeds=this.createScalarVector("seeds","uint32",1,Uint32Array.of(0)),this.seedCount=this.createScalarVector("seed-count","uint32",1,Uint32Array.of(1)),this.activeDepth=this.createScalarVector("active-depth","uint32",1,Uint32Array.of(jt)),this.search=new rr({id:"gpu-graph-deck-neighborhood",topology:this.topology,seeds:this.seeds,seedCount:this.seedCount,distances:this.createScalarVector("distances","uint32",o.vertexCount),predecessors:this.createScalarVector("predecessors","uint32",o.vertexCount),mask:this.createScalarVector("selection-mask","uint32",o.vertexCount),maxDepth:Kt,activeDepth:this.activeDepth,direction:"both"}),this.pinned=this.createScalarVector("pinned","uint32",o.vertexCount),this.reset=this.createScalarVector("reset","uint32",1,Uint32Array.of(0)),this.layout=new qr({id:"gpu-graph-deck-force-layout",topology:this.topology,positions:this.createCoordinateVector("positions",o.positions,C.VERTEX),velocities:this.createCoordinateVector("velocities",o.velocities),pinned:this.pinned,reset:this.reset,seed:439041101,iterationsPerFrame:this.activeLayoutMode==="exact"?2:1,repulsion:this.activeLayoutMode==="sampled"?.0015:.005*Math.min(1,128/o.vertexCount),attraction:this.activeLayoutMode==="sampled"?.04:.045,gravity:this.activeLayoutMode==="sampled"?.005:.025,damping:this.activeLayoutMode==="sampled"?.9:.85,maxVelocity:this.activeLayoutMode==="sampled"?.02:this.activeLayoutMode==="spatial"?.025:.045}),this.activeLayoutMode==="spatial"){const g=gi(o.vertexCount),h=g[0]*g[1];this.spatialLayout=new ni({id:"gpu-graph-deck-spatial-layout",layout:this.layout,gridSize:g,bounds:Qe,theta:.65,nearCellRadius:1,cellOffsets:this.createScalarVector("spatial-cell-offsets","uint32",h+1),vertexIds:this.createScalarVector("spatial-vertex-ids","uint32",o.vertexCount),cellCenters:this.createCoordinateVector("spatial-cell-centers",new Float32Array(h*2)),count:this.createScalarVector("spatial-count","uint32",1),overflow:this.createScalarVector("spatial-overflow","uint32",1)})}const d=new be(e,{id:"gpu-graph-deck-analysis"});if(this.topology.addToGraph(d),this.degree.addToGraph(d),n||(this.components.addToGraph(d),this.communities.addToGraph(d),this.pageRank.addToGraph(d)),this.analysisGraph=d.compile(),this.analysisStages=[this.analysisGraph],n)for(const[g,h]of[["components",this.components],["communities",this.communities],["page-rank",this.pageRank]]){const R=new be(e,{id:`gpu-graph-deck-${g}-analysis`});h.addToGraph(R),this.analysisStages.push(R.compile())}const c=new be(e,{id:"gpu-graph-deck-frame"}),v=new be(e,{id:"gpu-graph-deck-selection"});this.search.addToGraph(v),this.searchGraph=v.compile(),this.activeLayoutMode==="sampled"?r.addSampledLayoutToGraph(c,this.layout):this.spatialLayout?this.spatialLayout.addToGraph(c):this.layout.addToGraph(c),this.frameGraph=c.compile()}get positions(){return this.getVectorBuffer(this.layout.positions)}get importance(){return this.getVectorBuffer(this.pageRank.output)}get componentLabels(){return this.getVectorBuffer(this.components.output)}get communityLabels(){return this.getVectorBuffer(this.communities.output)}get degreeValues(){return this.getVectorBuffer(this.degree.output)}get distances(){return this.getVectorBuffer(this.search.distances)}get selectionMask(){return this.getVectorBuffer(this.search.mask)}get currentSelection(){return this.selectedVertex}get currentNeighborhoodDepth(){return this.neighborhoodDepth}setup(e){}preRender(e){if(this.destroyed||!e.viewports[0])return;let o=!1;if(this.completedAnalysisStages<this.analysisStages.length){const n=this.analysisStages[this.completedAnalysisStages].encode(this.device.commandEncoder,{parameters:void 0});this.analysisEncodeMilliseconds+=n.stats.cpuEncodeTimeMilliseconds,this.completedAnalysisStages++,o=!0}if(this.searchGraph&&this.searchPending&&this.completedAnalysisStages>0&&(this.searchGraph.encode(this.device.commandEncoder,{parameters:void 0}),this.searchPending=!1),this.layoutPaused){o&&this.publishStats(0);return}const r=this.frameGraph.encode(this.device.commandEncoder,{parameters:void 0});this.frameCount++;const i=performance.now();if(this.previousFrameTime>0&&i>this.previousFrameTime){const s=1e3/(i-this.previousFrameTime);this.smoothedFramesPerSecond=this.smoothedFramesPerSecond===0?s:this.smoothedFramesPerSecond*.85+s*.15}this.previousFrameTime=i,(this.frameCount===1||o||this.frameCount%10===0)&&this.publishStats(r.stats.cpuEncodeTimeMilliseconds)}setSelectedVertex(e){e!==null&&!this.isValidVertex(e)||(this.selectedVertex=e,e===null?this.getVectorBuffer(this.seedCount).write(Uint32Array.of(0)):(this.getVectorBuffer(this.seeds).write(Uint32Array.of(e)),this.getVectorBuffer(this.seedCount).write(Uint32Array.of(1))),this.searchPending=!0)}setNeighborhoodDepth(e){this.neighborhoodDepth=Math.max(0,Math.min(Kt,Math.round(e))),this.getVectorBuffer(this.activeDepth).write(Uint32Array.of(this.neighborhoodDepth)),this.searchPending=!0}setPinnedVertex(e,o){this.isValidVertex(e)&&(this.getVectorBuffer(this.pinned).write(Uint32Array.of(o?1:0),e*Te),o?this.pinnedVertices.add(e):this.pinnedVertices.delete(e))}isVertexPinned(e){return this.pinnedVertices.has(e)}setVertexPosition(e,o){if(!this.isValidVertex(e)||!o.every(Number.isFinite))return;const r=this.spatialLayout?o.map((i,s)=>Math.min(Qe[s+2]-Zt,Math.max(Qe[s]+Zt,i))):o;this.positions.write(Float32Array.from(r),e*2*Te),this.getVectorBuffer(this.layout.velocities).write(Float32Array.of(0,0),e*2*Te)}clearPins(){this.getVectorBuffer(this.pinned).write(new Uint32Array(this.graph.vertexCount)),this.pinnedVertices.clear()}requestReset(){this.getVectorBuffer(this.reset).write(Uint32Array.of(1))}cleanup(e){if(!this.destroyed){this.destroyed=!0;for(const o of this.analysisStages)o.destroy();this.searchGraph?.destroy(),this.frameGraph.destroy();for(const o of this.vectors.reverse())o.destroy();for(const o of this.buffers.reverse())o.destroy()}}isValidVertex(e){return Number.isSafeInteger(e)&&e>=0&&e<this.graph.vertexCount}publishStats(e){if(!this.onStats)return;const o=this.spatialLayout,r=o?[o.cellOffsets,o.vertexIds,o.cellCenters,o.count,o.overflow].reduce((i,s)=>i+this.getVectorBuffer(s).byteLength,0):0;this.onStats({vertexCount:this.graph.vertexCount,edgeCount:this.graph.edgeCount,renderedVertexCount:this.renderedVertexCount,renderedEdgeCount:this.renderedEdgeCount,frameCount:this.frameCount,layoutMode:this.activeLayoutMode,renderMode:this.renderMode,gridCellCount:o?.cellCount??0,residentBufferBytes:this.buffers.reduce((i,s)=>i+s.byteLength,0),transientBufferBytes:this.analysisStages.reduce((i,s)=>i+s.stats.physicalTransientBytes,0)+(this.searchGraph?.stats.physicalTransientBytes??0)+this.frameGraph.stats.physicalTransientBytes,spatialIndexBytes:r,analysisNodeCount:this.analysisStages.reduce((i,s)=>i+s.stats.nodeOrder.length,0),frameNodeCount:this.frameGraph.stats.nodeOrder.length,analysisEncodeMilliseconds:this.analysisEncodeMilliseconds,frameEncodeMilliseconds:e,framesPerSecond:this.smoothedFramesPerSecond,completedAnalysisStages:this.completedAnalysisStages,totalAnalysisStages:this.analysisStages.length,pageRankIterations:this.pageRank.iterations,componentIterations:this.components.iterations,communityIterations:this.communities.iterations})}createChunkedVector(e,o){const r=o.map((s,n)=>{const u=this.device.createBuffer({id:`gpu-graph-deck-${e}-${n}`,data:s.length===0?new Uint32Array(1):s,usage:C.STORAGE|C.COPY_DST});return this.buffers.push(u),new Eo({buffer:u,format:"uint32",length:s.length,ownsBuffer:!1})}),i=new Ye({type:"data",name:e,format:"uint32",data:r,ownsData:!1});return this.vectors.push(i),i}createScalarVector(e,o,r,i){const s=this.device.createBuffer({id:`gpu-graph-deck-${e}`,byteLength:Math.max(r,1)*Te,usage:C.STORAGE|C.COPY_SRC|C.COPY_DST});i?.length&&s.write(i),this.buffers.push(s);const n=new Ye({type:"buffer",name:e,format:o,buffer:s,length:r,ownsBuffer:!1});return this.vectors.push(n),n}createCoordinateVector(e,o,r=0){const i=this.device.createBuffer({id:`gpu-graph-deck-${e}`,data:o,usage:C.STORAGE|C.COPY_DST|C.COPY_SRC|r});this.buffers.push(i);const s=new Ye({type:"buffer",name:e,format:"float32x2",buffer:i,length:o.length/2,ownsBuffer:!1});return this.vectors.push(s),s}createAdjacency(e,o,r){return{offsets:this.createScalarVector(`${e}-offsets`,"uint32",o+1),neighbors:this.createScalarVector(`${e}-neighbors`,"uint32",r),edgeIds:this.createScalarVector(`${e}-edge-ids`,"uint32",r),count:this.createScalarVector(`${e}-count`,"uint32",1),overflow:this.createScalarVector(`${e}-overflow`,"uint32",1)}}getVectorBuffer(e){return e.data[0].buffer}}function gi(t){const e=Math.max(4,Math.min(32,Math.ceil(Math.sqrt(3)*t**.25)));return[e,e]}const W=4,vi=128,B=[128,256,512,1024,2048,4096,8192,16384,32768,65536,131072,262144,524288,1048576],it=1024,hi=512,xe=16384,pi=65536,Qt=48;function Jt(t=vi){if(!Number.isSafeInteger(t)||t<W*2)throw new Error("Graph explorer requires at least eight graph vertices");const e=new Float32Array(t*2),o=new Float32Array(t*2);let r=1;for(let d=0;d<W;d++){const c=Math.floor(d*t/W),g=Math.floor((d+1)*t/W)-c-+(d===W-1);g>=2&&(r+=g*(g>3?2:1),r+=Math.min(Qt,Math.floor((g-1)/4)))}const i=new Uint32Array(r),s=new Uint32Array(r);let n=0;for(let d=0;d<W;d++){const c=Math.floor(d*t/W),v=Math.floor((d+1)*t/W),g=d===W-1?v-1:v,h=g-c,R=d%2===0?-.52:.52,b=d<2?-.43:.43;for(let S=c;S<v;S++){const w=S-c,N=w*2.399963229728653,m=t>=xe?Math.sqrt((w+.5)/Math.max(h,1))*.38:.11+w%7*.016;e[S*2]=R+Math.cos(N)*m,e[S*2+1]=b+Math.sin(N)*m,!(S>=g||h<2)&&(i[n]=S,s[n]=c+(w+1)%h,n++,h>3&&(i[n]=S,s[n]=c+(w+3)%h,n++),w>0&&w%4===0&&w<=Qt*4&&(i[n]=S,s[n]=c,n++))}}i[n]=0,s[n]=Math.floor(t/W);const u=Math.ceil(r/2);return{vertexCount:t,sourceChunks:[i.subarray(0,u),i.subarray(u,u),i.subarray(u)],targetChunks:[s.subarray(0,u),s.subarray(u,u),s.subarray(u)],positions:e,velocities:o}}const ae=256,Ei=4;function Oi(t,e){const o=e.topology.graph,r=o.directed?e.topology.reverse:void 0,i={layout:e,vertexCount:o.vertexCount,positions:t.importGPUVector(`${e.id}-sampled-positions`,e.positions).data[0],velocities:t.importGPUVector(`${e.id}-sampled-velocities`,e.velocities).data[0],forwardOffsets:t.importGPUVector(`${e.id}-sampled-forward-offsets`,e.topology.forward.offsets).data[0],forwardNeighbors:t.importGPUVector(`${e.id}-sampled-forward-neighbors`,e.topology.forward.neighbors).data[0],overflow:t.importGPUVector(`${e.id}-sampled-forward-overflow`,e.topology.forward.overflow).data[0],...r?{reverseOffsets:t.importGPUVector(`${e.id}-sampled-reverse-offsets`,r.offsets).data[0],reverseNeighbors:t.importGPUVector(`${e.id}-sampled-reverse-neighbors`,r.neighbors).data[0],reverseOverflow:t.importGPUVector(`${e.id}-sampled-reverse-overflow`,r.overflow).data[0]}:{},...e.pinned?{pinned:t.importGPUVector(`${e.id}-sampled-pinned`,e.pinned).data[0]}:{},...e.reset?{reset:t.importGPUVector(`${e.id}-sampled-reset`,e.reset).data[0]}:{}};if(i.reset&&(i.vertexCount>0&&wi(t,i),Si(t,i)),i.vertexCount!==0)for(let s=0;s<e.iterationsPerFrame;s++)mi(t,i,s),Ti(t,i,s)}function wi(t,e){const o={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:e.reset,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},r=e.reverseOverflow?` || reverseOverflow[${$(e.reverseOverflow)}u] != 0u`:"",i=e.pinned?` || pinned[${$(e.pinned)}u + index] != 0u`:"",s=`
${Xe(o)}
${at(t,e.vertexCount)}
${fo(e.vertexCount,e.layout.seed)}
@compute @workgroup_size(${ae})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u || reset[${$(e.reset)}u] == 0u) { return; }
  let velocityIndex = ${$(e.velocities)}u + index * 2u;
  velocities[velocityIndex] = 0.0;
  velocities[velocityIndex + 1u] = 0.0;
  if (overflow[${$(e.overflow)}u] != 0u${r}${i}) { return; }
  let positionIndex = ${$(e.positions)}u + index * 2u;
  let anchor = getCommunityAnchor(index);
  positions[positionIndex] = anchor.x;
  positions[positionIndex + 1u] = anchor.y;
}`;ze(t,`${e.layout.id}-sampled-initialize`,s,o,e.vertexCount)}function Si(t,e){const o={reset:{view:e.reset,usage:"storage-write"}},r=`
${Xe(o)}
@compute @workgroup_size(${ae})
fn main(@builtin(global_invocation_id) globalId: vec3<u32>) {
  if (globalId.x == 0u) { reset[${$(e.reset)}u] = 0u; }
}`;ze(t,`${e.layout.id}-sampled-clear-reset`,r,o,1)}function mi(t,e,o){const r={positions:{view:e.positions,usage:"storage-read"},velocities:{view:e.velocities,usage:"storage-read-write"},forwardOffsets:{view:e.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:e.forwardNeighbors,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOffsets&&e.reverseNeighbors&&e.reverseOverflow?{reverseOffsets:{view:e.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:e.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{}},i=e.reverseOverflow?` || reverseOverflow[${$(e.reverseOverflow)}u] != 0u`:"",s=e.reverseOffsets&&e.reverseNeighbors?`
  let reverseFirst = min(reverseOffsets[${$(e.reverseOffsets)}u + index],
    ${e.reverseNeighbors.length}u);
  let reverseLast = min(reverseOffsets[${$(e.reverseOffsets)}u + index + 1u],
    ${e.reverseNeighbors.length}u);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let otherVertex = reverseNeighbors[${$(e.reverseNeighbors)}u + slot];
    if (otherVertex < ${e.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }`:"",n=`
${Xe(r)}
${at(t,e.vertexCount)}
${fo(e.vertexCount,e.layout.seed)}
fn readPosition(vertex: u32) -> vec2<f32> {
  let offset = ${$(e.positions)}u + vertex * 2u;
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
@compute @workgroup_size(${ae})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u) { return; }
  let velocityIndex = ${$(e.velocities)}u + index * 2u;
  if (overflow[${$(e.overflow)}u] != 0u${i}) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }
  let position = readPosition(index);
  let anchor = getCommunityAnchor(index);
  var force = (anchor - position) * 0.12 - ${X(e.layout.gravity)} * position;
  for (var sampleIndex = 0u; sampleIndex < ${Ei}u; sampleIndex++) {
    let otherVertex = hash(index ^ (${e.layout.seed}u + sampleIndex * 0x9e3779b9u)) %
      ${e.vertexCount}u;
    if (otherVertex != index) {
      let difference = position - readPosition(otherVertex);
      force += ${X(e.layout.repulsion)} * difference /
        max(dot(difference, difference), 0.0001);
    }
  }
  let first = min(forwardOffsets[${$(e.forwardOffsets)}u + index],
    ${e.forwardNeighbors.length}u);
  let last = min(forwardOffsets[${$(e.forwardOffsets)}u + index + 1u],
    ${e.forwardNeighbors.length}u);
  var neighborDisplacement = vec2<f32>(0.0);
  var neighborCount = 0u;
  for (var slot = first; slot < last; slot++) {
    let otherVertex = forwardNeighbors[${$(e.forwardNeighbors)}u + slot];
    if (otherVertex < ${e.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }
  ${s}
  force += ${X(e.layout.attraction)} * neighborDisplacement /
    max(f32(neighborCount), 1.0);
  var velocity =
    (vec2<f32>(velocities[velocityIndex], velocities[velocityIndex + 1u]) +
      force * ${X(e.layout.timeStep)}) * ${X(e.layout.damping)};
  let speed = length(velocity);
  if (speed > ${X(e.layout.maxVelocity)}) {
    velocity *= ${X(e.layout.maxVelocity)} / speed;
  }
  velocities[velocityIndex] = velocity.x;
  velocities[velocityIndex + 1u] = velocity.y;
}`;ze(t,`${e.layout.id}-sampled-force-${o}`,n,r,e.vertexCount)}function Ti(t,e,o){const r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-read-write"},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.pinned?`
  if (pinned[${$(e.pinned)}u + index] != 0u) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }`:"",s=`
${Xe(r)}
${at(t,e.vertexCount)}
@compute @workgroup_size(${ae})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u) { return; }
  let velocityIndex = ${$(e.velocities)}u + index * 2u;
  ${i}
  let positionIndex = ${$(e.positions)}u + index * 2u;
  positions[positionIndex] += velocities[velocityIndex] * ${X(e.layout.timeStep)};
  positions[positionIndex + 1u] += velocities[velocityIndex + 1u] *
    ${X(e.layout.timeStep)};
}`;ze(t,`${e.layout.id}-sampled-integrate-${o}`,s,r,e.vertexCount)}function ze(t,e,o,r,i){const s=go(t,i);t.addComputePass({id:e,resources:Object.values(r).map(({view:n,usage:u})=>({buffer:n,usage:u})),compile:({device:n})=>{const u=new Oo(n,{id:e,source:o,shaderLayout:{bindings:Object.keys(r).map((d,c)=>({name:d,type:"storage",group:0,location:c}))}});return{encode:({computePass:d,getBuffer:c})=>{const v={};for(const[g,h]of Object.entries(r))v[g]=c(h.view);u.setBindings(v),u.dispatch(d,s[0],s[1],s[2])},destroy:()=>u.destroy()}}})}function Xe(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",s=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${s}>;`}).join(`
`)}function at(t,e){const o=go(t,e);return`
fn getInvocationIndex(workgroupId: vec3<u32>, localInvocationIndex: u32) -> u32 {
  return ((workgroupId.z * ${o[1]}u + workgroupId.y) * ${o[0]}u +
    workgroupId.x) * ${ae}u + localInvocationIndex;
}`}function fo(t,e){return`
fn getCommunityAnchor(vertex: u32) -> vec2<f32> {
  let community = min((vertex * 4u) / ${t}u, 3u);
  let first = (community * ${t}u) / 4u;
  let next = ((community + 1u) * ${t}u) / 4u;
  let localIndex = vertex - first;
  let population = max(next - first, 1u);
  let radius = sqrt((f32(localIndex) + 0.5) / f32(population)) * 0.38;
  let angle = f32(localIndex) * 2.39996323 + f32(${e}u & 255u) * 0.003;
  let centerX = select(-0.52, 0.52, (community & 1u) != 0u);
  let centerY = select(-0.43, 0.43, community >= 2u);
  return vec2<f32>(centerX + cos(angle) * radius, centerY + sin(angle) * radius);
}`}function go(t,e){const o=Math.max(1,Math.ceil(e/ae)),r=t.device.limits.maxComputeWorkgroupsPerDimension,i=Math.min(o,r),s=Math.min(Math.ceil(o/i),r),n=Math.ceil(o/(i*s));if(n>r)throw new Error("Graph explorer sampled layout exceeds bounded GPU dispatch");return[i,s,n]}function $(t){return t.byteOffset/Uint32Array.BYTES_PER_ELEMENT}function X(t){return Number.isInteger(t)?`${t}.0`:`${t}`}const st=2;function _i(t,e){const o=document.createElement("section");o.setAttribute("aria-label","GPU graph explorer controls and live diagnostics"),o.setAttribute("data-gpu-graph-inspector",""),Object.assign(o.style,{position:"absolute",left:"18px",top:"76px",zIndex:"2",width:"min(324px, calc(100% - 36px))",maxHeight:"calc(100% - 94px)",overflowY:"auto",boxSizing:"border-box",padding:"16px",borderRadius:"16px",background:"linear-gradient(160deg, rgba(11, 18, 38, 0.96), rgba(8, 13, 27, 0.92))",border:"1px solid rgba(113, 161, 242, 0.24)",boxShadow:"0 18px 55px rgba(0, 0, 0, 0.34)",backdropFilter:"blur(16px)",pointerEvents:"auto",touchAction:"auto",color:"#edf4ff",font:"12px/1.48 system-ui, sans-serif"});const r=Math.max(0,B.indexOf(it));o.innerHTML=`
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
        max="${B.length-1}" step="1"
        value="${r}" style="width:100%;margin:8px 0 0;accent-color:#76bbff" />
      <span style="display:flex;justify-content:space-between;color:#8798b2;font-size:10px">
        <span>128</span>
        <span>${B[B.length-1].toLocaleString()} vertices</span>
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
        type="range" min="0" max="8" value="${st}"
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
    <p style="margin:4px 0 0;color:#8293ad;font-size:11px">Click a node · drag to pin · scroll to zoom</p>`,t.appendChild(o);for(const f of o.querySelectorAll("select, button"))Object.assign(f.style,{border:"1px solid rgba(136, 170, 222, 0.26)",borderRadius:"7px",background:"#121d32",color:"#e6efff",padding:"5px 7px",font:"11px system-ui, sans-serif"});const i=o.querySelector("[data-gpu-graph-size]"),s=o.querySelector("[data-gpu-graph-size-value]"),n=o.querySelector("[data-gpu-graph-size-decrease]"),u=o.querySelector("[data-gpu-graph-size-increase]"),d=o.querySelector("[data-gpu-graph-layout]"),c=o.querySelector("[data-gpu-graph-color]"),v=o.querySelector("[data-gpu-graph-node-size]"),g=o.querySelector("[data-gpu-graph-edges]"),h=o.querySelector("[data-gpu-graph-depth]"),R=o.querySelector("[data-gpu-graph-edge-count]"),b=o.querySelector("[data-gpu-graph-pause]"),S=o.querySelector("[data-gpu-graph-reset]"),w=o.querySelector("[data-gpu-graph-release]"),N=o.querySelector("[data-gpu-graph-status]"),m=o.querySelector("[data-gpu-graph-fps]"),_=o.querySelector("[data-gpu-graph-encode]"),T=o.querySelector("[data-gpu-graph-memory]"),ue=o.querySelector("[data-gpu-graph-index]"),y=o.querySelector("[data-gpu-graph-pipeline]"),P=o.querySelector("[data-gpu-graph-iterations]"),de=["pointerdown","pointermove","pointerup","mousedown","mouseup","touchstart","touchmove","touchend","keydown","keyup"],ce=f=>{f.stopPropagation()};for(const f of de)o.addEventListener(f,ce);let L=null,z=null,Z=null,l=!1;const F=()=>{const f=e.getEffect();if(!f||!N)return;const p=e.getStats(),le=f.currentSelection===null?"none":`${f.currentSelection}`,fe=f.graph.vertexCount,Ot=B.findIndex(ho=>ho===fe),ge=e.getPendingVertexCount();n&&(n.disabled=ge!==null),u&&(u.disabled=ge!==null),z===null&&ge===null?(i&&Ot>=0&&(i.value=`${Ot}`),s&&(s.textContent=fe.toLocaleString())):s&&ge!==null&&(s.textContent=ge.toLocaleString());const wt=d?.querySelector('option[value="exact"]');wt&&(wt.disabled=fe>hi);const St=d?.querySelector('option[value="spatial"]');St&&(St.disabled=fe>=xe),g&&(g.checked=e.getEdgesVisible());const mt=e.getEdgesVisible()?f.renderedEdgeCount:0;R&&(R.textContent=`${mt.toLocaleString()} / ${f.graph.edgeCount.toLocaleString()}`);const vo=f.activeLayoutMode==="sampled"&&f.graph.vertexCount>=xe?" · bounded analytics; convergence not sampled":"";N.textContent=e.getLoadingStatus()??`${fe.toLocaleString()} resident vertices · ${mt.toLocaleString()} / ${f.graph.edgeCount.toLocaleString()} original edges drawn · ${f.activeLayoutMode} GPU layout · ${f.renderMode} · selected ${le}${vo}`,m&&(m.textContent=p?.framesPerSecond?`${Math.round(p.framesPerSecond)} fps`:"warming up"),_&&(_.textContent=p?`${p.frameEncodeMilliseconds.toFixed(2)} ms`:"pending"),T&&(T.textContent=p?eo(p.residentBufferBytes+p.transientBufferBytes):"pending"),ue&&(ue.textContent=p?.gridCellCount?`${p.gridCellCount} cells · ${eo(p.spatialIndexBytes)}`:f.activeLayoutMode==="sampled"?"4 samples / vertex":"exact"),y&&(y.textContent=p?`${p.completedAnalysisStages}/${p.totalAnalysisStages} init · ${p.frameNodeCount} frame`:"compiling"),P&&(P.textContent=p?`P${p.pageRankIterations} · W${p.componentIterations} · L${p.communityIterations}`:"pending")},M=()=>B[Number(i?.value??r)]??it,x=()=>{L!==null&&(clearTimeout(L),L=null);const f=z??M();z=null,(e.getPendingVertexCount()!==null||e.getEffect()?.graph.vertexCount!==f)&&e.resize(f)},I=()=>{z=M(),s&&(s.textContent=z.toLocaleString()),L!==null&&clearTimeout(L),L=setTimeout(x,140)},re=f=>{if(!i||i.disabled)return;const p=Math.max(0,Math.min(B.length-1,Number(i.value)+f));i.value=`${p}`,I(),x()},G=f=>{if(!i||i.disabled)return;let p=Number(i.value);switch(f.key){case"ArrowRight":case"ArrowUp":p++;break;case"ArrowLeft":case"ArrowDown":p--;break;case"Home":p=0;break;case"End":p=B.length-1;break;default:return}f.preventDefault(),f.stopPropagation();const le=Math.max(0,Math.min(B.length-1,p));i.value=`${le}`,I(),x()},ie=f=>{if(!i||i.disabled)return;const p=i.getBoundingClientRect();if(p.width<=0)return;const le=Math.max(0,Math.min(1,(f.clientX-p.left)/p.width));i.value=`${Math.round(le*(B.length-1))}`,I(),L!==null&&(clearTimeout(L),L=null)},se=f=>{!i||i.disabled||f.button!==0||(f.preventDefault(),f.stopPropagation(),Z=f.pointerId,i.focus(),i.setPointerCapture(f.pointerId),ie(f))},ne=f=>{f.pointerId===Z&&(f.stopPropagation(),ie(f))},Ce=f=>{!i||f.pointerId!==Z||(f.stopPropagation(),ie(f),Z=null,i.hasPointerCapture(f.pointerId)&&i.releasePointerCapture(f.pointerId),x())},ut=()=>re(-1),dt=()=>re(1),ct=()=>{const f=d?.value;(f==="auto"||f==="exact"||f==="spatial"||f==="sampled")&&e.setLayoutMode(f)},lt=()=>{const f=c?.value;(f==="community"||f==="component"||f==="degree"||f==="pagerank"||f==="distance")&&e.setColorMode(f)},ft=()=>{const f=v?.value;(f==="pagerank"||f==="degree"||f==="uniform")&&e.setNodeSizeMode(f)},gt=()=>{e.setEdgesVisible(g?.checked??!0)},vt=()=>{l=!l,b&&(b.textContent=l?"Resume":"Pause",b.setAttribute("aria-label",l?"Resume progressive GPU layout":"Pause progressive GPU layout")),e.setPaused(l)},ht=()=>{e.getEffect()?.setNeighborhoodDepth(Number(h?.value??st)),e.redraw("GPU Graph deck neighborhood depth changed")},pt=()=>{e.getEffect()?.requestReset(),e.redraw("GPU Graph deck deterministic layout reset")},Et=()=>{e.getEffect()?.clearPins(),F(),e.redraw("GPU Graph deck pins released")};return i?.addEventListener("input",I),i?.addEventListener("change",x),i?.addEventListener("keydown",G),i?.addEventListener("pointerdown",se),i?.addEventListener("pointermove",ne),i?.addEventListener("pointerup",Ce),i?.addEventListener("pointercancel",Ce),n?.addEventListener("click",ut),u?.addEventListener("click",dt),d?.addEventListener("change",ct),c?.addEventListener("change",lt),v?.addEventListener("change",ft),g?.addEventListener("change",gt),h?.addEventListener("input",ht),b?.addEventListener("click",vt),S?.addEventListener("click",pt),w?.addEventListener("click",Et),{update:F,destroy:()=>{L!==null&&clearTimeout(L);for(const f of de)o.removeEventListener(f,ce);i?.removeEventListener("input",I),i?.removeEventListener("change",x),i?.removeEventListener("keydown",G),i?.removeEventListener("pointerdown",se),i?.removeEventListener("pointermove",ne),i?.removeEventListener("pointerup",Ce),i?.removeEventListener("pointercancel",Ce),n?.removeEventListener("click",ut),u?.removeEventListener("click",dt),d?.removeEventListener("change",ct),c?.removeEventListener("change",lt),v?.removeEventListener("change",ft),g?.removeEventListener("change",gt),h?.removeEventListener("input",ht),b?.removeEventListener("click",vt),S?.removeEventListener("click",pt),w?.removeEventListener("click",Et),o.remove()}}}function eo(t){return t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(2)} MB`}function xi(){document.body.style.margin="0";const t=document.createElement("div");return Object.assign(t.style,{position:"fixed",inset:"0",overflow:"hidden",background:"#070d18"}),document.body.appendChild(t),t}function Fi(t,e={}){const{dataset:o,layoutMode:r="auto",pointMode:i,maxVisibleEdges:s=pi,...n}=e,u=o??Jt(it),d=xi();getComputedStyle(d).position==="static"&&(d.style.position="relative");let c=null,v=null,g=null,h=r,R="community",b="pagerank",S=u.vertexCount<xe,w=null,N=null,m=0,_=null,T=null,ue=!1,y;const P=_i(d,{getEffect:()=>c,getStats:()=>g,getPendingVertexCount:()=>w,getLoadingStatus:()=>N,getEdgesVisible:()=>S,resize:l=>de(l),setLayoutMode:l=>{h=l,c&&de(c.graph.vertexCount)},setColorMode:l=>{R=l,z("GPU Graph GPU visual color encoding changed")},setNodeSizeMode:l=>{b=l,z("GPU Graph GPU node sizing changed")},setEdgesVisible:l=>{S=l,z("GPU Graph source-chunk edge visibility changed")},setPaused:l=>{ue=l,c&&(c.layoutPaused=l),y?.setProps({_animate:!l}),l||y?.redraw("GPU Graph progressive GPU layout resumed")},redraw:l=>y?.redraw(l)});return y=new wo({parent:d,...So({...n,deviceType:"webgpu"}),views:new mo({id:"gpu-graph-orthographic"}),initialViewState:{target:[0,0,0],zoom:6.8,minZoom:4,maxZoom:12},controller:{dragPan:!0,scrollZoom:{smooth:!0,speed:.02},doubleClickZoom:!0,touchZoom:!0},_animate:!0,pickAsync:"auto",layers:[],effects:[],getTooltip:l=>$i(l,c),onClick:l=>{c?.setSelectedVertex(l.picked&&l.index>=0?l.index:null),P.update(),y.redraw("GPU Graph deck selection changed")},onDragStart:(l,F)=>{!c||!l.picked||l.index<0||(T=l.index,c.setSelectedVertex(T),c.setPinnedVertex(T,!0),to(c,T,l),P.update(),F.stopPropagation(),y.redraw("GPU Graph vertex drag started"))},onDrag:(l,F)=>{!c||T===null||(to(c,T,l),F.stopPropagation(),y.redraw("GPU Graph vertex dragged"))},onDragEnd:(l,F)=>{T!==null&&(T=null,P.update(),F.stopPropagation(),y.redraw("GPU Graph vertex pinned"))},onLoad:({deck:l,device:F})=>{if(F.type!=="webgpu")throw new Error("GPU Graph deck explorer requires WebGPU");v=F,L(u,l)},onFinalize:()=>{v=null,m++,_!==null&&cancelAnimationFrame(_),T=null,P.destroy(),d.remove()}}),y;function de(l){const F=++m;w=l,N=`Preparing ${l.toLocaleString()} resident vertices…`,P.update(),ce(F,()=>{let M;try{M=Jt(l)}catch(x){N=x instanceof Error?x.message:"Graph generation failed",w=null,P.update();return}N=`Uploading ${l.toLocaleString()} vertices and ${M.sourceChunks.reduce((x,I)=>x+I.length,0).toLocaleString()} original edges…`,P.update(),ce(F,()=>{try{L(M),N=null,w=null,P.update()}catch(x){N=x instanceof Error?x.message:"The current adapter cannot hold this graph",w=null,P.update()}})})}function ce(l,F){_!==null&&cancelAnimationFrame(_),_=requestAnimationFrame(()=>{l!==m||!v||(_=requestAnimationFrame(()=>{_=null,l===m&&v&&F()}))})}function L(l,F=y){if(!v)return;const M=c?.currentNeighborhoodDepth??st,x=c?c.currentSelection:0;g=null,T=null,l.vertexCount>=xe&&(S=!1);const I=new fi(v,l,{layoutMode:h,pointMode:i,maxVisibleEdges:s,addSampledLayoutToGraph:Oi,onStats:re=>{g=re,P.update()}});I.layoutPaused=ue,I.setNeighborhoodDepth(M),I.setSelectedVertex(x!==null&&x<l.vertexCount?x:null),c=I,F.setProps({effects:[I],layers:Z(I)}),P.update()}function z(l){!c||!y||(y.setProps({layers:Z(c)}),P.update(),y.redraw(l))}function Z(l){const F=l.graph.sourceVertices.data.filter(G=>G.length>0).length;let M=l.renderedEdgeCount,x=F;const I=S?l.graph.sourceVertices.data.flatMap((G,ie)=>{if(G.length===0)return[];const se=l.graph.targetVertices.data[ie],ne=Math.min(G.length,Math.ceil(M/Math.max(x,1)));return M-=ne,x--,ne===0?[]:[new Je({id:`gpu-graph-edges-${ie}`,data:[],pickable:!1,positions:l.positions,sourceVertices:G.buffer instanceof C?G.buffer:G.buffer.buffer,targetVertices:se.buffer instanceof C?se.buffer:se.buffer.buffer,distances:l.distances,edgeCount:ne,opacity:l.graph.vertexCount>1024?.22:.55})]}):[],re=new et({id:"gpu-graph-nodes",data:[],pickable:!0,autoHighlight:!0,positions:l.positions,importance:l.importance,degrees:l.degreeValues,components:l.componentLabels,communities:l.communityLabels,distances:l.distances,selectionMask:l.selectionMask,colorMode:R,sizeMode:b,pointMode:l.renderMode==="points",vertexCount:l.graph.vertexCount,opacity:1});return[...I,re]}}function to(t,e,o){const r=o.coordinate;!r||r.length<2||t.setVertexPosition(e,[r[0],r[1]])}function $i(t,e){if(!t.picked||t.index<0||!e)return null;const o=e.isVertexPinned(t.index)?"pinned":"movable";return`Vertex ${t.index} · ${o}
GPU communities · PageRank · neighborhood`}Fi();
