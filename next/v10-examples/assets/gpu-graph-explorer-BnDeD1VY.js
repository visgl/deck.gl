import{w as go,B as $,t as vo,ad as ho,ac as bo,K as q,D as j,G as Fo,aa as Qe,x as $o,A as yo,i as Co}from"./deck-example-device-Czj4gqGU.js";import{O as Io}from"./orthographic-view-D9u4qDqM.js";import{r as Vo,k as H,m as Ro,t as Eo,l as Po,h as u,f as K,i as O,b as Z,v as Je,p as Re}from"./gpu-scan-CjyEIGX9.js";import{a as Ao,g as Uo,G as Lo}from"./gpu-grid-index-BnCqDvOK.js";function No(t){return Vo(t,{requiresSubgroupId:!0})}const It={depthWriteEnabled:!1,blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"src-alpha",blendColorDstFactor:"one-minus-src-alpha",blendAlphaSrcFactor:"one",blendAlphaDstFactor:"one-minus-src-alpha"},ko=`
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
}`,ke=class ke extends go{getAttributeManager(){return null}getNumInstances(){return this.props.edgeCount}initializeState({device:e}){if(e.type!=="webgpu")throw new Error("GPUGraphEdgeLayer requires WebGPU");const o=e.createBuffer({id:`${this.id}-style-uniforms`,byteLength:16,usage:$.UNIFORM|$.COPY_DST}),r=new vo(e,{...this.getShaders({modules:[ho],source:ko}),id:`${this.id}-model`,topology:"line-list",isInstanced:!0,vertexCount:2,instanceCount:this.props.edgeCount,bufferLayout:[],bindings:{positions:this.props.positions,sourceVertices:this.props.sourceVertices,targetVertices:this.props.targetVertices,distances:this.props.distances,edgeStyle:o},parameters:It});this.setState({model:r,styleUniforms:o})}updateState({props:e,oldProps:o}){const{model:r,styleUniforms:i}=this.state;!r||!i||((e.positions!==o.positions||e.sourceVertices!==o.sourceVertices||e.targetVertices!==o.targetVertices||e.distances!==o.distances)&&r.setBindings({positions:e.positions,sourceVertices:e.sourceVertices,targetVertices:e.targetVertices,distances:e.distances,edgeStyle:i}),r.setInstanceCount(e.edgeCount))}getModels(){const e=this.state.model;return e?[e]:[]}draw({renderPass:e}){const{model:o,styleUniforms:r}=this.state;!o||!r||(r.write(new Float32Array([this.props.opacity??1,0,0,0])),o.setInstanceCount(this.props.edgeCount),o.draw(e))}finalizeState(e){const o=this.state;o.model?.destroy(),o.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}};ke.layerName="GPUGraphEdgeLayer",ke.defaultProps={parameters:It};let nt=ke;const et=65536,Vt={depthWriteEnabled:!1,blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"src-alpha",blendColorDstFactor:"one-minus-src-alpha",blendAlphaSrcFactor:"one",blendAlphaDstFactor:"one-minus-src-alpha"},Do=`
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
}`,De=class De extends go{getAttributeManager(){return null}getNumInstances(){return this.props.vertexCount}initializeState({device:e}){if(e.type!=="webgpu")throw new Error("GPUGraphNodeLayer requires WebGPU");const o=e.createBuffer({id:`${this.id}-style-uniforms`,byteLength:32,usage:$.UNIFORM|$.COPY_DST}),r=this.props.pointMode??this.props.vertexCount>=et,i=new vo(e,{...this.getShaders({modules:[ho,bo],source:Do}),id:`${this.id}-model`,topology:r?"point-list":"triangle-list",isInstanced:!0,vertexCount:r?1:6,instanceCount:this.props.vertexCount,attributes:{nodePosition:this.props.positions},bufferLayout:[{name:"nodePosition",format:"float32x2",stepMode:"instance"}],bindings:{importance:this.props.importance,components:this.props.components,communities:this.props.communities,degrees:this.props.degrees,distances:this.props.distances,selectionMask:this.props.selectionMask,nodeStyle:o},parameters:Vt});this.setState({model:i,styleUniforms:o})}updateState({props:e,oldProps:o}){const{model:r,styleUniforms:i}=this.state;if(!r||!i)return;e.positions!==o.positions&&r.setAttributes({nodePosition:e.positions}),(e.importance!==o.importance||e.components!==o.components||e.communities!==o.communities||e.degrees!==o.degrees||e.distances!==o.distances||e.selectionMask!==o.selectionMask)&&r.setBindings({importance:e.importance,components:e.components,communities:e.communities,degrees:e.degrees,distances:e.distances,selectionMask:e.selectionMask,nodeStyle:i});const n=e.pointMode??e.vertexCount>=et;r.setTopology(n?"point-list":"triangle-list"),r.setVertexCount(n?1:6),r.setInstanceCount(e.vertexCount)}getModels(){const e=this.state.model;return e?[e]:[]}draw({renderPass:e,shaderModuleProps:o}){const{model:r,styleUniforms:i}=this.state;if(!r||!i)return;const n=new ArrayBuffer(32);new Float32Array(n,0,4).set([Math.max(1.4,Math.min(6,60/Math.sqrt(Math.max(this.props.vertexCount,1)))),this.props.opacity??1,o?.picking?.isActive?1:0,this.props.vertexCount]),new Uint32Array(n,16,4).set([Mo(this.props.colorMode??"community"),Go(this.props.sizeMode??"pagerank"),Number(this.props.pointMode??this.props.vertexCount>=et),0]),i.write(new Uint8Array(n)),r.setInstanceCount(this.props.vertexCount),r.draw(e)}getPickingInfo({info:e}){return e}finalizeState(e){const o=this.state;o.model?.destroy(),o.styleUniforms?.destroy(),this.setState({model:null,styleUniforms:null}),super.finalizeState(e)}};De.layerName="GPUGraphNodeLayer",De.defaultProps={parameters:Vt};let st=De;function Mo(t){return["community","component","degree","pagerank","distance"].indexOf(t)}function Go(t){return["pagerank","degree","uniform"].indexOf(t)}const Wo=4294967294,Bo=4294967295,he=4,zo=Object.freeze([]);class Xo{vertexCount;sourceVertices;targetVertices;edgeWeights;edgeIds;nodeAttributes;edgeAttributes;directed;constructor({vertexCount:e,sourceVertices:o,targetVertices:r,edgeWeights:i,edgeIds:n,nodeAttributes:s,edgeAttributes:a,directed:d=!0}){if(!Number.isSafeInteger(e)||e<0||e>Wo)throw new Error("GPUGraphAlgorithmsData vertexCount must leave room for uint32 adjacency offsets");if(Pe(o,"uint32","sourceVertices"),Pe(r,"uint32","targetVertices"),tt(o,r,"targetVertices"),o.length>Bo)throw new Error("GPUGraphAlgorithmsData edgeCount must fit in uint32");if(i&&(Pe(i,"float32","edgeWeights"),tt(o,i,"edgeWeights")),n&&(Pe(n,"uint32","edgeIds"),tt(o,n,"edgeIds")),s&&s.numRows!==e)throw new Error("GPUGraphAlgorithmsData nodeAttributes must contain one row per vertex");a&&Yo(a,o,r,i,n),this.vertexCount=e,this.sourceVertices=o,this.targetVertices=r,this.edgeWeights=i,this.edgeIds=n,this.nodeAttributes=s,this.edgeAttributes=a,this.directed=d}get edgeCount(){return this.sourceVertices.length}get sourceEdgeBatches(){return this.edgeAttributes?.batches??zo}}function Pe(t,e,o){if(t.format!==e||t.stride!==1||t.byteStride!==he||t.rowByteLength!==he||t.valueLength!==t.length||t.bufferLayout)throw new Error(`GPUGraphAlgorithmsData ${o} must contain packed ${e} rows`);for(const r of t.data)if(r.format!==e||r.stride!==1||r.byteStride!==he||r.rowByteLength!==he||r.byteOffset%he!==0||r.valueLength!==r.length)throw new Error(`GPUGraphAlgorithmsData ${o} must contain packed ${e} chunks`)}function tt(t,e,o){if(e.length!==t.length||e.data.length!==t.data.length||e.data.some((r,i)=>r.length!==t.data[i].length))throw new Error(`GPUGraphAlgorithmsData ${o} must preserve source edge chunk topology`)}function Yo(t,e,o,r,i){if(t.numRows!==e.length)throw new Error("GPUGraphAlgorithmsData edgeAttributes must contain one row per edge");if(t.batches.length!==e.data.length||t.batches.some((s,a)=>s.numRows!==e.data[a].length))throw new Error("GPUGraphAlgorithmsData edgeAttributes must preserve source edge batch topology");const n={sourceVertices:e,targetVertices:o,...r?{edgeWeights:r}:{},...i?{edgeIds:i}:{}};for(const[s,a]of Object.entries(n))for(const d of new Set([s,a.name])){const c=t.gpuVectors[d];if(c&&(c.data.length!==a.data.length||c.data.some((g,v)=>g!==a.data[v])))throw new Error(`GPUGraphAlgorithmsData edgeAttributes ${d} must preserve source edge data`)}}const re=256,Le=4294967295;function Ho(t,e,o){const r={sourceVertices:e.importGPUVector(`${t.id}-source-vertices`,t.graph.sourceVertices),targetVertices:e.importGPUVector(`${t.id}-target-vertices`,t.graph.targetVertices),...t.graph.edgeIds?{edgeIds:e.importGPUVector(`${t.id}-source-edge-ids`,t.graph.edgeIds)}:{},...t.graph.edgeWeights?{edgeWeights:e.importGPUVector(`${t.id}-source-edge-weights`,t.graph.edgeWeights)}:{}},i=e.importGPUVector(`${t.id}-invalid-edge-count`,t.invalidEdgeCount).data[0];Pt(e,{id:`${t.id}-forward`,vertexCount:t.graph.vertexCount,directed:t.graph.directed,reverse:!1,sources:r,adjacency:Rt(e,`${t.id}-forward`,t.forward),invalidEdgeCount:i,maxComputeWorkgroupsPerDimension:o}),t.reverse&&Pt(e,{id:`${t.id}-reverse`,vertexCount:t.graph.vertexCount,directed:t.graph.directed,reverse:!0,sources:r,adjacency:Rt(e,`${t.id}-reverse`,t.reverse),maxComputeWorkgroupsPerDimension:o})}function Rt(t,e,o){return{offsets:t.importGPUVector(`${e}-offsets`,o.offsets).data[0],neighbors:t.importGPUVector(`${e}-neighbors`,o.neighbors).data[0],edgeIds:t.importGPUVector(`${e}-edge-ids`,o.edgeIds).data[0],...o.edgeWeights?{edgeWeights:t.importGPUVector(`${e}-edge-weights`,o.edgeWeights).data[0]}:{},count:t.importGPUVector(`${e}-count`,o.count).data[0],overflow:t.importGPUVector(`${e}-overflow`,o.overflow).data[0]}}function Pt(t,e){const o=H(t,`${e.id}-degrees`,"uint32",e.vertexCount),r=H(t,`${e.id}-cursors`,"uint32",e.vertexCount),i=H(t,`${e.id}-scanned-offsets`,"uint32",e.vertexCount);qo(t,{id:`${e.id}-initialize`,degrees:o,cursors:r,invalidEdgeCount:e.invalidEdgeCount,dispatchLayout:Ae(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension)});for(const[a,d]of e.sources.sourceVertices.data.entries())d.length>0&&jo(t,{id:`${e.id}-degrees-${a}`,sourceVertices:d,targetVertices:e.sources.targetVertices.data[a],degrees:o,invalidEdgeCount:e.invalidEdgeCount,vertexCount:e.vertexCount,directed:e.directed,reverse:e.reverse,dispatchLayout:Ae(d.length,e.maxComputeWorkgroupsPerDimension)});const n=new Ro({id:`${e.id}-scan`,input:o,output:i});Eo(t,Po(n,t,e.maxComputeWorkgroupsPerDimension)),Ko(t,{id:`${e.id}-finalize`,degrees:o,scannedOffsets:i,adjacency:e.adjacency,vertexCount:e.vertexCount,dispatchLayout:Ae(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension)});let s=0;for(const[a,d]of e.sources.sourceVertices.data.entries()){if(d.length>0&&e.adjacency.neighbors.length>0){const c=e.sources.edgeWeights?.data[a],g=c?H(t,`${e.id}-slots-${a}`,"uint32",d.length*(e.directed?1:2)):void 0,v=Ae(d.length,e.maxComputeWorkgroupsPerDimension);Zo(t,{id:`${e.id}-scatter-${a}`,sourceVertices:d,targetVertices:e.sources.targetVertices.data[a],sourceEdgeIds:e.sources.edgeIds?.data[a],sourceBase:s,scannedOffsets:i,cursors:r,adjacency:e.adjacency,slots:g,vertexCount:e.vertexCount,directed:e.directed,reverse:e.reverse,dispatchLayout:v}),c&&g&&e.adjacency.edgeWeights&&Qo(t,{id:`${e.id}-weights-${a}`,sourceWeights:c,outputWeights:e.adjacency.edgeWeights,slots:g,directed:e.directed,dispatchLayout:v})}s+=d.length}}function qo(t,e){const o=e.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${u(e.invalidEdgeCount)}u;
@group(0) @binding(2) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:"",r=e.invalidEdgeCount?"if (index == 0u) { atomicStore(&invalidEdges[INVALID_OFFSET], 0u); }":"",i=`
const VERTEX_COUNT: u32 = ${e.degrees.length}u;
const DEGREES_OFFSET: u32 = ${u(e.degrees)}u;
const CURSORS_OFFSET: u32 = ${u(e.cursors)}u;
@group(0) @binding(0) var<storage, read_write> degrees: array<atomic<u32>>;
@group(0) @binding(1) var<storage, read_write> cursors: array<atomic<u32>>;
${o}

@compute @workgroup_size(${re})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${$e(e.dispatchLayout)}
  if (index < VERTEX_COUNT) {
    atomicStore(&degrees[DEGREES_OFFSET + index], 0u);
    atomicStore(&cursors[CURSORS_OFFSET + index], 0u);
  }
  ${r}
}`,n={degrees:e.degrees,cursors:e.cursors},s=[{buffer:e.degrees,usage:"storage-write"},{buffer:e.cursors,usage:"storage-write"}];e.invalidEdgeCount&&(n.invalidEdges=e.invalidEdgeCount,s.push({buffer:e.invalidEdgeCount,usage:"storage-write"})),Fe(t,{id:e.id,source:i,bindings:n,resources:s,dispatchLayout:e.dispatchLayout})}function jo(t,e){const o=e.invalidEdgeCount?`const INVALID_OFFSET: u32 = ${u(e.invalidEdgeCount)}u;
@group(0) @binding(3) var<storage, read_write> invalidEdges: array<atomic<u32>>;`:"",r=e.invalidEdgeCount?"atomicAdd(&invalidEdges[INVALID_OFFSET], 1u);":"",i=e.reverse?"targetVertex":"sourceVertex",n=e.reverse?"sourceVertex":"targetVertex",s=e.directed?"":`if (sourceVertex != targetVertex) {
    atomicAdd(&degrees[DEGREES_OFFSET + ${n}], 1u);
  }`,a=`
const EDGE_COUNT: u32 = ${e.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SOURCES_OFFSET: u32 = ${u(e.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${u(e.targetVertices)}u;
const DEGREES_OFFSET: u32 = ${u(e.degrees)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read_write> degrees: array<atomic<u32>>;
${o}

@compute @workgroup_size(${re})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${$e(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) {
    ${r}
    return;
  }
  atomicAdd(&degrees[DEGREES_OFFSET + ${i}], 1u);
  ${s}
}`,d={sourceVertices:e.sourceVertices,targetVertices:e.targetVertices,degrees:e.degrees},c=[{buffer:e.sourceVertices,usage:"storage-read"},{buffer:e.targetVertices,usage:"storage-read"},{buffer:e.degrees,usage:"storage-read-write"}];e.invalidEdgeCount&&(d.invalidEdges=e.invalidEdgeCount,c.push({buffer:e.invalidEdgeCount,usage:"storage-read-write"})),Fe(t,{id:e.id,source:a,bindings:d,resources:c,dispatchLayout:e.dispatchLayout})}function Ko(t,e){const o=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const CAPACITY: u32 = ${e.adjacency.neighbors.length}u;
const DEGREES_OFFSET: u32 = ${u(e.degrees)}u;
const SCANNED_OFFSET: u32 = ${u(e.scannedOffsets)}u;
const OFFSETS_OFFSET: u32 = ${u(e.adjacency.offsets)}u;
const COUNT_OFFSET: u32 = ${u(e.adjacency.count)}u;
const OVERFLOW_OFFSET: u32 = ${u(e.adjacency.overflow)}u;
@group(0) @binding(0) var<storage, read> degrees: array<u32>;
@group(0) @binding(1) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> offsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> outputCount: array<u32>;
@group(0) @binding(4) var<storage, read_write> outputOverflow: array<u32>;

@compute @workgroup_size(${re})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${$e(e.dispatchLayout)}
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
}`;Fe(t,{id:e.id,source:o,resources:[{buffer:e.degrees,usage:"storage-read"},{buffer:e.scannedOffsets,usage:"storage-read"},{buffer:e.adjacency.offsets,usage:"storage-write"},{buffer:e.adjacency.count,usage:"storage-write"},{buffer:e.adjacency.overflow,usage:"storage-write"}],bindings:{degrees:e.degrees,scannedOffsets:e.scannedOffsets,offsets:e.adjacency.offsets,outputCount:e.adjacency.count,outputOverflow:e.adjacency.overflow},dispatchLayout:e.dispatchLayout})}function Zo(t,e){const o=e.sourceEdgeIds?`const SOURCE_EDGE_IDS_OFFSET: u32 = ${u(e.sourceEdgeIds)}u;
@group(0) @binding(6) var<storage, read> sourceEdgeIds: array<u32>;`:"",r=e.sourceEdgeIds?7:6,i=e.slots?`const SLOTS_OFFSET: u32 = ${u(e.slots)}u;
@group(0) @binding(${r}) var<storage, read_write> slots: array<u32>;`:"",n=e.directed?1:2,s=e.slots?`slots[SLOTS_OFFSET + index * ${n}u] = ${Le}u;
  ${e.directed?"":`slots[SLOTS_OFFSET + index * 2u + 1u] = ${Le}u;`}`:"",a=e.reverse?"targetVertex":"sourceVertex",d=e.reverse?"sourceVertex":"targetVertex",c=d,g=a,v=e.slots?`slots[SLOTS_OFFSET + index * ${n}u] = firstSlot;`:"",h=e.slots?"slots[SLOTS_OFFSET + index * 2u + 1u] = secondSlot;":"",I=e.directed?"":`if (sourceVertex != targetVertex) {
    let secondSlot = scannedOffsets[SCANNED_OFFSET + ${c}] +
      atomicAdd(&cursors[CURSORS_OFFSET + ${c}], 1u);
    if (secondSlot < CAPACITY) {
      neighbors[NEIGHBORS_OFFSET + secondSlot] = ${g};
      outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + secondSlot] = edgeIdentifier;
      ${h}
    }
  }`,V=e.sourceEdgeIds?"sourceEdgeIds[SOURCE_EDGE_IDS_OFFSET + index]":`${e.sourceBase}u + index`,m=`
const EDGE_COUNT: u32 = ${e.sourceVertices.length}u;
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const CAPACITY: u32 = ${e.adjacency.neighbors.length}u;
const SOURCES_OFFSET: u32 = ${u(e.sourceVertices)}u;
const TARGETS_OFFSET: u32 = ${u(e.targetVertices)}u;
const SCANNED_OFFSET: u32 = ${u(e.scannedOffsets)}u;
const CURSORS_OFFSET: u32 = ${u(e.cursors)}u;
const NEIGHBORS_OFFSET: u32 = ${u(e.adjacency.neighbors)}u;
const OUTPUT_EDGE_IDS_OFFSET: u32 = ${u(e.adjacency.edgeIds)}u;
@group(0) @binding(0) var<storage, read> sourceVertices: array<u32>;
@group(0) @binding(1) var<storage, read> targetVertices: array<u32>;
@group(0) @binding(2) var<storage, read> scannedOffsets: array<u32>;
@group(0) @binding(3) var<storage, read_write> cursors: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> neighbors: array<u32>;
@group(0) @binding(5) var<storage, read_write> outputEdgeIds: array<u32>;
${o}
${i}

@compute @workgroup_size(${re})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${$e(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  ${s}
  let sourceVertex = sourceVertices[SOURCES_OFFSET + index];
  let targetVertex = targetVertices[TARGETS_OFFSET + index];
  if (sourceVertex >= VERTEX_COUNT || targetVertex >= VERTEX_COUNT) { return; }
  let edgeIdentifier = ${V};
  let firstSlot = scannedOffsets[SCANNED_OFFSET + ${a}] +
    atomicAdd(&cursors[CURSORS_OFFSET + ${a}], 1u);
  if (firstSlot < CAPACITY) {
    neighbors[NEIGHBORS_OFFSET + firstSlot] = ${d};
    outputEdgeIds[OUTPUT_EDGE_IDS_OFFSET + firstSlot] = edgeIdentifier;
    ${v}
  }
  ${I}
}`,S={sourceVertices:e.sourceVertices,targetVertices:e.targetVertices,scannedOffsets:e.scannedOffsets,cursors:e.cursors,neighbors:e.adjacency.neighbors,outputEdgeIds:e.adjacency.edgeIds},x=[{buffer:e.sourceVertices,usage:"storage-read"},{buffer:e.targetVertices,usage:"storage-read"},{buffer:e.scannedOffsets,usage:"storage-read"},{buffer:e.cursors,usage:"storage-read-write"},{buffer:e.adjacency.neighbors,usage:"storage-write"},{buffer:e.adjacency.edgeIds,usage:"storage-write"}];e.sourceEdgeIds&&(S.sourceEdgeIds=e.sourceEdgeIds,x.push({buffer:e.sourceEdgeIds,usage:"storage-read"})),e.slots&&(S.slots=e.slots,x.push({buffer:e.slots,usage:"storage-write"})),Fe(t,{id:e.id,source:m,bindings:S,resources:x,dispatchLayout:e.dispatchLayout})}function Qo(t,e){const o=e.directed?1:2,r=e.directed?"":`let secondSlot = slots[SLOTS_OFFSET + index * 2u + 1u];
  if (secondSlot != ${Le}u) {
    outputWeights[OUTPUT_OFFSET + secondSlot] = weight;
  }`,i=`
const EDGE_COUNT: u32 = ${e.sourceWeights.length}u;
const SOURCE_OFFSET: u32 = ${u(e.sourceWeights)}u;
const OUTPUT_OFFSET: u32 = ${u(e.outputWeights)}u;
const SLOTS_OFFSET: u32 = ${u(e.slots)}u;
@group(0) @binding(0) var<storage, read> sourceWeights: array<f32>;
@group(0) @binding(1) var<storage, read> slots: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputWeights: array<f32>;

@compute @workgroup_size(${re})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${$e(e.dispatchLayout)}
  if (index >= EDGE_COUNT) { return; }
  let weight = sourceWeights[SOURCE_OFFSET + index];
  let firstSlot = slots[SLOTS_OFFSET + index * ${o}u];
  if (firstSlot != ${Le}u) {
    outputWeights[OUTPUT_OFFSET + firstSlot] = weight;
  }
  ${r}
}`;Fe(t,{id:e.id,source:i,resources:[{buffer:e.sourceWeights,usage:"storage-read"},{buffer:e.slots,usage:"storage-read"},{buffer:e.outputWeights,usage:"storage-write"}],bindings:{sourceWeights:e.sourceWeights,slots:e.slots,outputWeights:e.outputWeights},dispatchLayout:e.dispatchLayout})}function Fe(t,e){t.addComputePass({id:e.id,resources:e.resources,compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function Ae(t,e){return K("GPUGraphAlgorithmsTopology",t,re,e)}function $e(t){return O(t,re)}const at=4294967295,Ee=4;class Jo{id;graph;forward;reverse;invalidEdgeCount;constructor(e){if(this.id=e.id??"gpu-graph-topology",this.graph=e.graph,this.forward=e.forward,this.reverse=e.reverse,this.invalidEdgeCount=e.invalidEdgeCount,!Number.isSafeInteger(this.graph.edgeCount)||this.graph.edgeCount<0)throw new Error(`${this.id} source edge count must be a non-negative uint32`);if(this.graph.edgeCount>at||!this.graph.directed&&this.graph.edgeCount>Math.floor(at/2))throw new Error(`${this.id} directed or symmetrized adjacency counts must fit in uint32`);if(this.reverse&&!this.graph.directed)throw new Error(`${this.id} reverse adjacency requires a directed graph`);if(At(this.graph,this.forward,`${this.id} forward`),this.reverse&&At(this.graph,this.reverse,`${this.id} reverse`),te(this.invalidEdgeCount,"uint32",`${this.id} invalidEdgeCount`),this.invalidEdgeCount.length!==1)throw new Error(`${this.id} invalidEdgeCount must contain exactly one uint32 row`);er(this)}addToGraph(e){Ho(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function At(t,e,o){if(te(e.offsets,"uint32",`${o} offsets`),te(e.neighbors,"uint32",`${o} neighbors`),te(e.edgeIds,"uint32",`${o} edgeIds`),te(e.count,"uint32",`${o} count`),te(e.overflow,"uint32",`${o} overflow`),e.offsets.length!==t.vertexCount+1)throw new Error(`${o} offsets must contain vertexCount + 1 rows`);if(e.neighbors.length!==e.edgeIds.length)throw new Error(`${o} neighbors and edgeIds must have matching capacities`);if(e.count.length!==1||e.overflow.length!==1)throw new Error(`${o} count and overflow must each contain exactly one uint32 row`);if(!!e.edgeWeights!=!!t.edgeWeights)throw new Error(`${o} edgeWeights must match the source graph edge weights`);if(e.edgeWeights&&(te(e.edgeWeights,"float32",`${o} edgeWeights`),e.edgeWeights.length!==e.neighbors.length))throw new Error(`${o} edgeWeights and neighbors must have matching capacities`)}function te(t,e,o){if(t.data.length!==1||t.format!==e||t.stride!==1||t.byteStride!==Ee||t.rowByteLength!==Ee||t.valueLength!==t.length||t.bufferLayout||!Number.isSafeInteger(t.length)||t.length<0||t.length>at)throw new Error(`${o} must contain one packed ${e} chunk with uint32 capacity`);const r=t.data[0];if(r.format!==e||r.length!==t.length||r.stride!==1||r.byteStride!==Ee||r.rowByteLength!==Ee||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%Ee!==0)throw new Error(`${o} must contain one packed, uint32-aligned ${e} chunk`)}function er(t){const e=new Map,o=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[]];for(const i of o)for(const n of i.data){const s=Lt(n);e.has(s)||e.set(s,i.name)}const r=[...Ut(t.forward,"forward"),...t.reverse?Ut(t.reverse,"reverse"):[],{name:"invalidEdgeCount",vector:t.invalidEdgeCount}];for(const{name:i,vector:n}of r){const s=Lt(n.data[0]);if(e.get(s)!==void 0)throw new Error(`${t.id} ${i} must use a distinct physical buffer allocation`);e.set(s,i)}}function Ut(t,e){return[{name:`${e}.offsets`,vector:t.offsets},{name:`${e}.neighbors`,vector:t.neighbors},{name:`${e}.edgeIds`,vector:t.edgeIds},...t.edgeWeights?[{name:`${e}.edgeWeights`,vector:t.edgeWeights}]:[],{name:`${e}.count`,vector:t.count},{name:`${e}.overflow`,vector:t.overflow}]}function Lt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const ut=256;function tr(t,e,o){if(t.topology.graph.vertexCount===0)return;const r=t.direction==="incoming"&&t.topology.graph.directed?t.topology.reverse:t.topology.forward,i=e.importGPUVector(`${t.id}-offsets`,r.offsets).data[0],n=e.importGPUVector(`${t.id}-output`,t.output).data[0];or(e,{id:t.id,offsets:i,output:n},o)}function or(t,{id:e="gpu-graph-degree",offsets:o,output:r,adjacencyMask:i,vertexMask:n,neighbors:s},a){Je(o,"CSR offsets"),Je(r,"Degree output");const d=r.length;if(o.length!==d+1)throw new Error("CSR offsets must contain one row start per vertex and a final sentinel");if(n&&(!s||n.length!==d))throw new Error("Vertex masks require one flag per vertex and a CSR neighbor view");if(i&&s&&i.length!==s.length)throw new Error("Adjacency mask and neighbor views must cover the same slots");const c=[...i?[{name:"adjacencyMask",view:i}]:[],...n&&s?[{name:"vertexMask",view:n},{name:"neighbors",view:s}]:[]];for(const{name:E,view:T}of c)Je(T,E);if(d===0)return;const g=i?.length??s?.length,v=[{name:"output",view:r},...g===0?[]:[{name:"offsets",view:o},...c]].map(({name:E,view:T},w)=>({name:E,view:T,location:w,writable:E==="output"})),h=(E,T,w)=>`${E}[${u(T)}u + ${w}]`,I=h("offsets",o,"index"),V=h("offsets",o,"index + 1u"),m=h("output",r,"index");let S=`${m} = ${V} - ${I};`;if(g===0)S=`${m} = 0u;`;else if(g!==void 0){const E=n?`if (${h("vertexMask",n,"index")} == 0u) {
      ${m} = 0u;
      return;
    }`:"",T=i?`if (${h("adjacencyMask",i,"slot")} == 0u) { continue; }`:"",w=n&&s?`
      let neighbor = ${h("neighbors",s,"slot")};
      if (neighbor >= VERTEX_COUNT || ${h("vertexMask",n,"neighbor")} == 0u) { continue; }`:"";S=`
  ${E}
  var degree = 0u;
  let end = min(${V}, ${g}u);
  for (var slot = ${I}; slot < end; slot++) {
    ${T}
    ${w}
    degree += 1u;
  }
  ${m} = degree;`}const x=rr(d,a),N=`
const VERTEX_COUNT: u32 = ${d}u;
${v.map(({name:E,location:T,writable:w})=>`@group(0) @binding(${T}) var<storage, ${w?"read_write":"read"}> ${E}: array<u32>;`).join(`
`)}

@compute @workgroup_size(${ut})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(x,ut)}
  if (index >= VERTEX_COUNT) { return; }
  ${S}
}`,k=v.map(({name:E,location:T,writable:w})=>({name:E,group:0,location:T,type:w?"storage":"read-only-storage"}));t.addComputePass({id:e,resources:v.map(({view:E,writable:T})=>({buffer:E,usage:T?"storage-write":"storage-read"})),compile:({device:E})=>{const T=new q(E,{id:e,source:N,shaderLayout:{bindings:k}});return{encode:({computePass:w,getBuffer:y})=>{T.dispatch(w,{bindings:Object.fromEntries(v.map(({name:Q,view:J})=>[Q,Z(J,y)])),x:x.x,y:x.y,z:x.z})},destroy:()=>T.destroy()}}})}function rr(t,e){return K("GPUGraphAlgorithmsDegree",t,ut,e)}const pe=4;class ir{id;topology;output;direction;constructor(e){if(this.id=e.id??"gpu-graph-degree",this.topology=e.topology,this.output=e.output,this.direction=e.direction??"outgoing",this.direction!=="outgoing"&&this.direction!=="incoming")throw new Error(`${this.id} direction must be outgoing or incoming`);if(this.direction==="incoming"&&this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} incoming directed degree requires reverse adjacency`);nr(this.output,this.topology.graph.vertexCount,this.id),sr(this.topology,this.output,this.id)}addToGraph(e){tr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function nr(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==pe||t.rowByteLength!==pe||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} output must contain one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} output length must equal vertexCount`);const r=t.data[0];if(r.format!=="uint32"||r.length!==t.length||r.stride!==1||r.byteStride!==pe||r.rowByteLength!==pe||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%pe!==0)throw new Error(`${o} output must contain one packed, uint32-aligned chunk`)}function sr(t,e,o){const r=[t.graph.sourceVertices,t.graph.targetVertices,...t.graph.edgeWeights?[t.graph.edgeWeights]:[],...t.graph.edgeIds?[t.graph.edgeIds]:[],...Nt(t.forward),...t.reverse?Nt(t.reverse):[],t.invalidEdgeCount],i=kt(e.data[0]);for(const n of r)if(n.data.some(s=>kt(s)===i))throw new Error(`${o} output must use a distinct physical buffer allocation`)}function Nt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function kt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const oe=256,Dt=4294967295;function ar(t,e,o){if(t.topology.graph.vertexCount===0)return;const r=t.topology.graph.directed&&t.direction==="incoming",i=Mt(e,`${t.id}-${r?"incoming":"outgoing"}`,r?t.topology.reverse:t.topology.forward),n={id:t.id,vertexCount:t.topology.graph.vertexCount,seeds:e.importGPUVector(`${t.id}-seeds`,t.seeds),distances:e.importGPUVector(`${t.id}-distances`,t.distances).data[0],predecessors:e.importGPUVector(`${t.id}-predecessors`,t.predecessors).data[0],...t.mask?{mask:e.importGPUVector(`${t.id}-mask`,t.mask).data[0]}:{},...t.seedCount?{seedCount:e.importGPUVector(`${t.id}-seed-count`,t.seedCount).data[0]}:{},...t.activeDepth?{activeDepth:e.importGPUVector(`${t.id}-active-depth`,t.activeDepth).data[0]}:{},primaryAdjacency:i,...t.topology.graph.directed&&t.direction==="both"?{secondaryAdjacency:Mt(e,`${t.id}-incoming`,t.topology.reverse)}:{},maxComputeWorkgroupsPerDimension:o};ur(e,n);let s=0;for(const[a,d]of n.seeds.data.entries())d.length>0&&dr(e,{state:n,seeds:d,seedBase:s,chunkIndex:a}),s+=d.length;for(let a=0;a<t.maxDepth;a++)Gt(e,{state:n,adjacency:n.primaryAdjacency,depth:a,direction:r?"incoming":"outgoing"}),n.secondaryAdjacency&&Gt(e,{state:n,adjacency:n.secondaryAdjacency,depth:a,direction:"incoming"})}function Mt(t,e,o){return{offsets:t.importGPUVector(`${e}-offsets`,o.offsets).data[0],neighbors:t.importGPUVector(`${e}-neighbors`,o.neighbors).data[0],overflow:t.importGPUVector(`${e}-overflow`,o.overflow).data[0]}}function ur(t,e){const o={distances:{view:e.distances,usage:"storage-write",atomic:!0},predecessors:{view:e.predecessors,usage:"storage-write",atomic:!0},...e.mask?{mask:{view:e.mask,usage:"storage-write",atomic:!0}}:{}},r=e.mask?`const MASK_OFFSET: u32 = ${u(e.mask)}u;`:"",i=e.mask?"atomicStore(&mask[MASK_OFFSET + index], 0u);":"",n=vt(e.vertexCount,e.maxComputeWorkgroupsPerDimension),s=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const DISTANCES_OFFSET: u32 = ${u(e.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${u(e.predecessors)}u;
${r}
${ft(o)}

@compute @workgroup_size(${oe})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(n,oe)}
  if (index >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + index], ${Dt}u);
  atomicStore(&predecessors[PREDECESSORS_OFFSET + index], ${Dt}u);
  ${i}
}`;gt(t,{id:`${e.id}-initialize`,source:s,bindings:o,dispatchLayout:n})}function dr(t,e){const{state:o}=e,r={seeds:{view:e.seeds,usage:"storage-read"},distances:{view:o.distances,usage:"storage-read-write",atomic:!0},overflow:{view:o.primaryAdjacency.overflow,usage:"storage-read"},...o.secondaryAdjacency?{secondaryOverflow:{view:o.secondaryAdjacency.overflow,usage:"storage-read"}}:{},...o.mask?{mask:{view:o.mask,usage:"storage-read-write",atomic:!0}}:{},...o.seedCount?{activeSeedCount:{view:o.seedCount,usage:"storage-read"}}:{}},i=[o.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${u(o.secondaryAdjacency.overflow)}u;`:"",o.mask?`const MASK_OFFSET: u32 = ${u(o.mask)}u;`:"",o.seedCount?`const ACTIVE_SEED_COUNT_OFFSET: u32 = ${u(o.seedCount)}u;`:""].join(`
`),n=o.secondaryAdjacency?" || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u":"",s=o.seedCount?`if (${e.seedBase}u + index >= activeSeedCount[ACTIVE_SEED_COUNT_OFFSET]) { return; }`:"",a=o.mask?"atomicStore(&mask[MASK_OFFSET + vertex], 1u);":"",d=vt(e.seeds.length,o.maxComputeWorkgroupsPerDimension),c=`
const SEED_COUNT: u32 = ${e.seeds.length}u;
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const SEEDS_OFFSET: u32 = ${u(e.seeds)}u;
const DISTANCES_OFFSET: u32 = ${u(o.distances)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.primaryAdjacency.overflow)}u;
${i}
${ft(r)}

@compute @workgroup_size(${oe})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(d,oe)}
  if (index >= SEED_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${n}) { return; }
  ${s}
  let vertex = seeds[SEEDS_OFFSET + index];
  if (vertex >= VERTEX_COUNT) { return; }
  atomicStore(&distances[DISTANCES_OFFSET + vertex], 0u);
  ${a}
}`;gt(t,{id:`${o.id}-seed-${e.chunkIndex}`,source:c,bindings:r,dispatchLayout:d})}function Gt(t,e){const{state:o,adjacency:r}=e,i={offsets:{view:r.offsets,usage:"storage-read"},neighbors:{view:r.neighbors,usage:"storage-read"},distances:{view:o.distances,usage:"storage-read-write",atomic:!0},predecessors:{view:o.predecessors,usage:"storage-read-write",atomic:!0},overflow:{view:o.primaryAdjacency.overflow,usage:"storage-read"},...o.secondaryAdjacency?{secondaryOverflow:{view:o.secondaryAdjacency.overflow,usage:"storage-read"}}:{},...o.mask?{mask:{view:o.mask,usage:"storage-read-write",atomic:!0}}:{},...o.activeDepth?{activeDepth:{view:o.activeDepth,usage:"storage-read"}}:{}},n=[o.secondaryAdjacency?`const SECONDARY_OVERFLOW_OFFSET: u32 = ${u(o.secondaryAdjacency.overflow)}u;`:"",o.mask?`const MASK_OFFSET: u32 = ${u(o.mask)}u;`:"",o.activeDepth?`const ACTIVE_DEPTH_OFFSET: u32 = ${u(o.activeDepth)}u;`:""].join(`
`),s=o.secondaryAdjacency?" || secondaryOverflow[SECONDARY_OVERFLOW_OFFSET] != 0u":"",a=o.activeDepth?`if (${e.depth}u >= activeDepth[ACTIVE_DEPTH_OFFSET]) { return; }`:"",d=o.mask?"atomicStore(&mask[MASK_OFFSET + neighbor], 1u);":"",c=vt(o.vertexCount,o.maxComputeWorkgroupsPerDimension),g=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${r.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${u(r.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${u(r.neighbors)}u;
const DISTANCES_OFFSET: u32 = ${u(o.distances)}u;
const PREDECESSORS_OFFSET: u32 = ${u(o.predecessors)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.primaryAdjacency.overflow)}u;
${n}
${ft(i)}

@compute @workgroup_size(${oe})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(c,oe)}
  if (index >= VERTEX_COUNT) { return; }
  if (overflow[OVERFLOW_OFFSET] != 0u${s}) { return; }
  ${a}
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
}`;gt(t,{id:`${o.id}-depth-${e.depth}-${e.direction}`,source:g,bindings:i,dispatchLayout:c})}function ft(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.atomic?"atomic<u32>":"u32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function gt(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function vt(t,e){return K("GPUGraphAlgorithmsBreadthFirstSearch",t,oe,e)}const po=4294967295,cr=1024,_e=4;class lr{id;topology;seeds;distances;predecessors;mask;seedCount;maxDepth;activeDepth;direction;constructor(e){if(this.id=e.id??"gpu-graph-breadth-first-search",this.topology=e.topology,this.seeds=e.seeds,this.distances=e.distances,this.predecessors=e.predecessors,this.mask=e.mask,this.seedCount=e.seedCount,this.maxDepth=e.maxDepth??1,this.activeDepth=e.activeDepth,this.direction=e.direction??"outgoing",!["outgoing","incoming","both"].includes(this.direction))throw new Error(`${this.id} direction must be outgoing, incoming, or both`);if(this.direction!=="outgoing"&&this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} incoming or bidirectional directed search requires reverse adjacency`);if(!Number.isSafeInteger(this.maxDepth)||this.maxDepth<0||this.maxDepth>cr)throw new Error(`${this.id} maxDepth must be a safe integer between zero and 1024`);fr(this.seeds,this.id),Oe(this.distances,this.topology.graph.vertexCount,`${this.id} distances`),Oe(this.predecessors,this.topology.graph.vertexCount,`${this.id} predecessors`),this.mask&&Oe(this.mask,this.topology.graph.vertexCount,`${this.id} mask`),this.seedCount&&Oe(this.seedCount,1,`${this.id} seedCount`),this.activeDepth&&Oe(this.activeDepth,1,`${this.id} activeDepth`),gr(this)}addToGraph(e){ar(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function fr(t,e){if(Oo(t,`${e} seeds`),!Number.isSafeInteger(t.length)||t.length<0||t.length>po||t.data.reduce((o,r)=>o+r.length,0)!==t.length)throw new Error(`${e} seed row count must fit in uint32`);for(const o of t.data)wo(o,`${e} seed chunk`)}function Oe(t,e,o){if(Oo(t,o),t.data.length!==1)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);if(wo(t.data[0],o),t.data[0].length!==e)throw new Error(`${o} chunk must contain exactly ${e} uint32 rows`)}function Oo(t,e){if(t.format!=="uint32"||t.stride!==1||t.byteStride!==_e||t.rowByteLength!==_e||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${e} must contain packed uint32 rows`)}function wo(t,e){if(t.format!=="uint32"||!Number.isSafeInteger(t.length)||t.length<0||t.length>po||t.stride!==1||t.byteStride!==_e||t.rowByteLength!==_e||t.valueLength!==t.length||!Number.isSafeInteger(t.byteOffset)||t.byteOffset<0||t.byteOffset%_e!==0)throw new Error(`${e} must contain packed, uint32-aligned rows`)}function gr(t){const e=[t.topology.graph.sourceVertices,t.topology.graph.targetVertices,...t.topology.graph.edgeWeights?[t.topology.graph.edgeWeights]:[],...t.topology.graph.edgeIds?[t.topology.graph.edgeIds]:[],...Wt(t.topology.forward),...t.topology.reverse?Wt(t.topology.reverse):[],t.topology.invalidEdgeCount,t.seeds,...t.seedCount?[t.seedCount]:[],...t.activeDepth?[t.activeDepth]:[]],o=new Set;for(const i of e)for(const n of i.data)o.add(Bt(n));const r=[{name:"distances",vector:t.distances},{name:"predecessors",vector:t.predecessors},...t.mask?[{name:"mask",vector:t.mask}]:[]];for(const{name:i,vector:n}of r){const s=Bt(n.data[0]);if(o.has(s))throw new Error(`${t.id} ${i} must use a distinct physical buffer allocation`);o.add(s)}}function Wt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Bt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const X=256,vr=4294967295;function hr(t,e,o){if(t.topology.graph.vertexCount===0&&!t.converged)return;const r={id:t.id,vertexCount:t.topology.graph.vertexCount,offsets:e.importGPUVector(`${t.id}-offsets`,t.topology.forward.offsets).data[0],neighbors:e.importGPUVector(`${t.id}-neighbors`,t.topology.forward.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-overflow`,t.topology.forward.overflow).data[0],output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.converged?{converged:e.importGPUVector(`${t.id}-converged`,t.converged).data[0]}:{},maxComputeWorkgroupsPerDimension:o};Er(e,r,t.iterations)}function Er(t,e,o){if(!(e.vertexCount===0&&!e.converged)&&(pr(t,e),!(e.vertexCount===0||e.neighbors.length===0)))for(let r=0;r<o;r++)e.converged&&Or(t,{state:e,iteration:r}),wr(t,{state:e,iteration:r}),Sr(t,{state:e,iteration:r})}function Me(t){return t.overflow?`overflow[${u(t.overflow)}u] != 0u`:`overflow[${u(t.offsets)+t.vertexCount}u] > ${t.neighbors.length}u`}function pr(t,e){const o={...e.vertexCount?{output:{view:e.output,usage:"storage-write",atomic:!0}}:{},...e.vertexMask&&e.vertexCount?{vertexMask:{view:e.vertexMask,usage:"storage-read"}}:{},overflow:{view:e.overflow??e.offsets,usage:"storage-read"},...e.converged?{converged:{view:e.converged,usage:"storage-write",atomic:!0}}:{}},r=e.converged?`const CONVERGED_OFFSET: u32 = ${u(e.converged)}u;`:"",i=e.vertexMask?`vertexMask[${u(e.vertexMask)}u + index] != 0u`:"true",n=e.vertexCount?`if (index < VERTEX_COUNT) {
    let component = select(${vr}u, index, !hasOverflow && (${i}));
    atomicStore(&output[OUTPUT_OFFSET + index], component);
  }`:"",s=e.converged?`if (index == 0u) {
    let emptyAndValid = (VERTEX_COUNT == 0u || ${e.neighbors.length}u == 0u) && !hasOverflow;
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, emptyAndValid));
  }`:"",a=Be(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(e.output)}u;
${r}
${Ge(o)}

@compute @workgroup_size(${X})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,X)}
  let hasOverflow = ${Me(e)};
  ${n}
  ${s}
}`;We(t,{id:`${e.id}-initialize`,source:d,bindings:o,dispatchLayout:a})}function Or(t,e){const{state:o}=e,r=o.converged,i={overflow:{view:o.overflow??o.offsets,usage:"storage-read"},converged:{view:r,usage:"storage-write",atomic:!0}},n=Be(1,o.maxComputeWorkgroupsPerDimension),s=`
const CONVERGED_OFFSET: u32 = ${u(r)}u;
${Ge(i)}

@compute @workgroup_size(${X})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(n,X)}
  if (index != 0u) { return; }
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, (${Me(o)})));
}`;We(t,{id:`${o.id}-iteration-${e.iteration}-reset`,source:s,bindings:i,dispatchLayout:n})}function wr(t,e){const{state:o}=e,r={offsets:{view:o.offsets,usage:"storage-read"},neighbors:{view:o.neighbors,usage:"storage-read"},...o.adjacencyMask?{adjacencyMask:{view:o.adjacencyMask,usage:"storage-read"}}:{},output:{view:o.output,usage:"storage-read-write",atomic:!0},overflow:{view:o.overflow??o.offsets,usage:"storage-read"},...o.converged?{converged:{view:o.converged,usage:"storage-read-write",atomic:!0}}:{}},i=o.converged?`const CONVERGED_OFFSET: u32 = ${u(o.converged)}u;`:"",n=o.converged?"if (previous > lower) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }":"",s=Be(o.vertexCount,o.maxComputeWorkgroupsPerDimension),a=o.adjacencyMask?`if (adjacencyMask[${u(o.adjacencyMask)}u + slot] == 0u) { continue; }`:"",d=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${o.neighbors.length}u;
const OFFSETS_OFFSET: u32 = ${u(o.offsets)}u;
const NEIGHBORS_OFFSET: u32 = ${u(o.neighbors)}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
${i}
${Ge(r)}

@compute @workgroup_size(${X})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(s,X)}
  if (index >= VERTEX_COUNT || (${Me(o)})) { return; }
  let first = min(offsets[OFFSETS_OFFSET + index], CAPACITY);
  let last = min(offsets[OFFSETS_OFFSET + index + 1u], CAPACITY);
  for (var slot = first; slot < last; slot++) {
    ${a}
    let neighbor = neighbors[NEIGHBORS_OFFSET + slot];
    if (neighbor >= VERTEX_COUNT) { continue; }
    let sourceComponent = atomicLoad(&output[OUTPUT_OFFSET + index]);
    let neighborComponent = atomicLoad(&output[OUTPUT_OFFSET + neighbor]);
    if (sourceComponent >= VERTEX_COUNT || neighborComponent >= VERTEX_COUNT) { continue; }
    let lower = min(sourceComponent, neighborComponent);
    let higher = max(sourceComponent, neighborComponent);
    if (higher == lower) { continue; }
    let previous = atomicMin(&output[OUTPUT_OFFSET + higher], lower);
    ${n}
  }
}`;We(t,{id:`${o.id}-iteration-${e.iteration}-hook`,source:d,bindings:r,dispatchLayout:s})}function Sr(t,e){const{state:o}=e,r={output:{view:o.output,usage:"storage-read-write",atomic:!0},overflow:{view:o.overflow??o.offsets,usage:"storage-read"},...o.converged?{converged:{view:o.converged,usage:"storage-read-write",atomic:!0}}:{}},i=o.converged?`const CONVERGED_OFFSET: u32 = ${u(o.converged)}u;`:"",n=o.converged?`if (previous > parentComponent) {
    atomicStore(&converged[CONVERGED_OFFSET], 0u);
  }`:"",s=Be(o.vertexCount,o.maxComputeWorkgroupsPerDimension),a=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
${i}
${Ge(r)}

@compute @workgroup_size(${X})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(s,X)}
  if (index >= VERTEX_COUNT || (${Me(o)})) { return; }
  let component = atomicLoad(&output[OUTPUT_OFFSET + index]);
  if (component >= VERTEX_COUNT) { return; }
  let parentComponent = atomicLoad(&output[OUTPUT_OFFSET + component]);
  if (parentComponent >= component) { return; }
  let previous = atomicMin(&output[OUTPUT_OFFSET + index], parentComponent);
  ${n}
}`;We(t,{id:`${o.id}-iteration-${e.iteration}-jump`,source:a,bindings:r,dispatchLayout:s})}function Ge(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.atomic?"atomic<u32>":"u32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function We(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.entries(e.bindings).map(([i,n],s)=>({name:i,type:n.usage==="storage-read"?"read-only-storage":"storage",group:0,location:s}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function Be(t,e){return K("GPUGraphAlgorithmsConnectedComponents",t,X,e)}const mr=32,Tr=1024,we=4;class xr{id;topology;output;iterations;converged;constructor(e){this.id=e.id??"gpu-graph-connected-components",this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??mr,this.converged=e.converged,_r(this.iterations,this.id),zt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&zt(this.converged,1,`${this.id} converged`),br(this)}addToGraph(e){hr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function _r(t,e){if(!Number.isSafeInteger(t)||t<1||t>Tr)throw new Error(`${e} iterations must be a safe integer between one and 1024`)}function zt(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==we||t.rowByteLength!==we||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);const r=t.data[0];if(r.format!=="uint32"||r.length!==e||r.stride!==1||r.byteStride!==we||r.rowByteLength!==we||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%we!==0)throw new Error(`${o} must contain one packed, uint32-aligned chunk`)}function br(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Xt(e.forward),...e.reverse?Xt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const n of o)for(const s of n.data)r.add(Yt(s));const i=[{name:"output",vector:t.output},...t.converged?[{name:"converged",vector:t.converged}]:[]];for(const{name:n,vector:s}of i){const a=Yt(s.data[0]);if(r.has(a))throw new Error(`${t.id} ${n} must use a distinct physical buffer allocation`);r.add(a)}}function Xt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Yt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const Y=256,So=4294967295;function Fr(t,e,o){const r=t.topology.graph.vertexCount;if(r===0&&!t.converged)return;const i=t.topology.graph.directed?t.topology.reverse:void 0,n={id:t.id,vertexCount:r,forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,t.topology.forward.neighbors).data[0],forwardOverflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.converged?{converged:e.importGPUVector(`${t.id}-converged`,t.converged).data[0]}:{},...r>0?{scratch:H(e,`${t.id}-next-labels`,"uint32",r)}:{},maxComputeWorkgroupsPerDimension:o};if($r(e,n),r!==0)for(let s=0;s<t.iterations;s++)n.converged&&yr(e,{state:n,iteration:s}),Cr(e,{state:n,iteration:s}),Ir(e,{state:n,iteration:s})}function $r(t,e){const o={output:{view:e.output,usage:"storage-write"},forwardOverflow:{view:e.forwardOverflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.converged?{converged:{view:e.converged,usage:"storage-write",atomic:!0}}:{}},r=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(e.reverseOverflow)}u;`:"",i=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",n=e.converged?`const CONVERGED_OFFSET: u32 = ${u(e.converged)}u;`:"",s=e.converged?`if (index == 0u) {
    atomicStore(&converged[CONVERGED_OFFSET], select(0u, 1u, VERTEX_COUNT == 0u && !hasOverflow));
  }`:"",a=Ye(e,Math.max(e.vertexCount,1)),d=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(e.output)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${u(e.forwardOverflow)}u;
${r}
${n}
${ze(o)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,Y)}
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${i};
  if (index < VERTEX_COUNT) {
    output[OUTPUT_OFFSET + index] = select(index, ${So}u, hasOverflow);
  }
  ${s}
}`;Xe(t,{id:`${e.id}-initialize`,source:d,bindings:o,dispatchLayout:a})}function yr(t,e){const{state:o}=e,r=o.converged,i={forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{},converged:{view:r,usage:"storage-write",atomic:!0}},n=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",s=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",a=Ye(o,1),d=`
const FORWARD_OVERFLOW_OFFSET: u32 = ${u(o.forwardOverflow)}u;
const CONVERGED_OFFSET: u32 = ${u(r)}u;
${n}
${ze(i)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,Y)}
  if (index != 0u) { return; }
  let hasOverflow = forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${s};
  atomicStore(&converged[CONVERGED_OFFSET], select(1u, 0u, hasOverflow));
}`;Xe(t,{id:`${o.id}-iteration-${e.iteration}-reset`,source:d,bindings:i,dispatchLayout:a})}function Cr(t,e){const{state:o}=e,r=o.scratch,i={output:{view:o.output,usage:"storage-read"},scratch:{view:r,usage:"storage-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},n=!!(o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow),s=n?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${u(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${u(o.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",a=n?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",d=n?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + vertex + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT && neighbor != vertex && output[OUTPUT_OFFSET + neighbor] == candidate) {
      votes++;
    }
  }`:"",c=n?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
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
  }`:"",g=Ye(o,o.vertexCount),v=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
const SCRATCH_OFFSET: u32 = ${u(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${u(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${u(o.forwardNeighbors)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${u(o.forwardOverflow)}u;
${s}
${ze(i)}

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

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(g,Y)}
  if (index >= VERTEX_COUNT) { return; }
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${a}) {
    scratch[SCRATCH_OFFSET + index] = ${So}u;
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
}`;Xe(t,{id:`${o.id}-iteration-${e.iteration}-vote`,source:v,bindings:i,dispatchLayout:g})}function Ir(t,e){const{state:o}=e,r=o.scratch,i={output:{view:o.output,usage:"storage-read-write"},scratch:{view:r,usage:"storage-read"},...o.converged?{converged:{view:o.converged,usage:"storage-read-write",atomic:!0}}:{}},n=o.converged?`const CONVERGED_OFFSET: u32 = ${u(o.converged)}u;`:"",s=o.converged?"if (nextLabel != previousLabel) { atomicStore(&converged[CONVERGED_OFFSET], 0u); }":"",a=Ye(o,o.vertexCount),d=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
const SCRATCH_OFFSET: u32 = ${u(r)}u;
${n}
${ze(i)}

@compute @workgroup_size(${Y})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,Y)}
  if (index >= VERTEX_COUNT) { return; }
  let previousLabel = output[OUTPUT_OFFSET + index];
  let nextLabel = scratch[SCRATCH_OFFSET + index];
  output[OUTPUT_OFFSET + index] = nextLabel;
  ${s}
}`;Xe(t,{id:`${o.id}-iteration-${e.iteration}-publish`,source:d,bindings:i,dispatchLayout:a})}function ze(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.atomic?"atomic<u32>":"u32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function Xe(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function Ye(t,e){return Vr(e,t.maxComputeWorkgroupsPerDimension)}function Vr(t,e){return K("GPUGraphAlgorithmsLabelPropagation",t,Y,e)}const Rr=32,Pr=1024,Se=4;class Ar{id;topology;output;iterations;converged;constructor(e){if(this.id=e.id??"gpu-graph-label-propagation",this.topology=e.topology,this.output=e.output,this.iterations=e.iterations??Rr,this.converged=e.converged,!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Pr)throw new Error(`${this.id} iterations must be a safe integer between one and 1024`);if(this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed weak-neighbor votes require reverse adjacency`);Ht(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.converged&&Ht(this.converged,1,`${this.id} converged`),Ur(this)}addToGraph(e){Fr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Ht(t,e,o){if(t.data.length!==1||t.format!=="uint32"||t.stride!==1||t.byteStride!==Se||t.rowByteLength!==Se||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed uint32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} uint32 rows`);const r=t.data[0];if(r.format!=="uint32"||r.length!==e||r.stride!==1||r.byteStride!==Se||r.rowByteLength!==Se||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%Se!==0)throw new Error(`${o} must contain one packed, uint32-aligned chunk`)}function Ur(t){const{topology:e}=t,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...qt(e.forward),...e.reverse?qt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const n of o)for(const s of n.data)r.add(jt(s));const i=[{name:"output",vector:t.output},...t.converged?[{name:"converged",vector:t.converged}]:[]];for(const{name:n,vector:s}of i){const a=jt(s.data[0]);if(r.has(a))throw new Error(`${t.id} ${n} must use a distinct physical buffer allocation`);r.add(a)}}function qt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function jt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const R=256;function Lr(t,e,o){if(t.topology.graph.vertexCount===0&&!t.residual)return;const r=t.topology.graph.directed,i=e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],n=r?t.topology.reverse:t.topology.forward,s={id:t.id,vertexCount:t.topology.graph.vertexCount,damping:t.damping,forwardOffsets:i,incomingOffsets:r?e.importGPUVector(`${t.id}-incoming-offsets`,n.offsets).data[0]:i,incomingNeighbors:e.importGPUVector(`${t.id}-incoming-neighbors`,n.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...r?{reverseOverflow:e.importGPUVector(`${t.id}-incoming-overflow`,n.overflow).data[0]}:{},output:e.importGPUVector(`${t.id}-output`,t.output).data[0],...t.residual?{residual:e.importGPUVector(`${t.id}-residual`,t.residual).data[0]}:{},maxComputeWorkgroupsPerDimension:o};if(Nr(e,s),s.vertexCount===0)return;const a=H(e,`${s.id}-workspace`,"float32",s.vertexCount),d=kr(e,s);for(let c=0;c<t.iterations;c++){Dr(e,{state:s,workspace:a,iteration:c});const g=ot(e,{id:`${s.id}-iteration-${c}-dangling`,state:s,input:a,levels:d});Mr(e,{state:s,workspace:a,danglingMass:g,iteration:c});const v=ot(e,{id:`${s.id}-iteration-${c}-sum`,state:s,input:a,levels:d}),h=!!(s.residual&&c===t.iterations-1);Gr(e,{state:s,workspace:a,rankSum:v,iteration:c,collectResidual:h}),h&&ot(e,{id:`${s.id}-residual`,state:s,input:a,levels:d,output:s.residual})}}function Nr(t,e){const o={output:{view:e.output,usage:"storage-write"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.residual?{residual:{view:e.residual,usage:"storage-write"}}:{}},r=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(e.reverseOverflow)}u;`:"",i=e.residual?`const RESIDUAL_OFFSET: u32 = ${u(e.residual)}u;`:"",n=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",s=e.residual?"if (index == 0u) { residual[RESIDUAL_OFFSET] = 0.0; }":"",a=Ie(Math.max(e.vertexCount,1),e.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(e.output)}u;
const OVERFLOW_OFFSET: u32 = ${u(e.overflow)}u;
${r}
${i}
${ye(o)}

@compute @workgroup_size(${R})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,R)}
  if (index < VERTEX_COUNT) {
    let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${n};
    let uniformScore = 1.0 / f32(max(VERTEX_COUNT, 1u));
    output[OUTPUT_OFFSET + index] = select(uniformScore, 0.0, hasOverflow);
  }
  ${s}
}`;Ce(t,{id:`${e.id}-initialize`,source:d,bindings:o,dispatchLayout:a})}function kr(t,e){const o=[];let r=e.vertexCount;do r=Math.ceil(r/R),o.push(H(t,`${e.id}-reduction-level-${o.length}`,"float32",r));while(r>1);return o}function Dr(t,e){const{state:o,workspace:r}=e,i={output:{view:o.output,usage:"storage-read"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},workspace:{view:r,usage:"storage-write"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},n=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",s=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",a=Ie(o.vertexCount,o.maxComputeWorkgroupsPerDimension),d=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${u(o.forwardOffsets)}u;
const WORKSPACE_OFFSET: u32 = ${u(r)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
${n}
${ye(i)}

@compute @workgroup_size(${R})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(a,R)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${s};
  var contribution = 0.0;
  if (!hasOverflow) {
    let degree =
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index + 1u] -
      forwardOffsets[FORWARD_OFFSETS_OFFSET + index];
    if (degree == 0u) { contribution = output[OUTPUT_OFFSET + index]; }
  }
  workspace[WORKSPACE_OFFSET + index] = contribution;
}`;Ce(t,{id:`${o.id}-iteration-${e.iteration}-gather-dangling`,source:d,bindings:i,dispatchLayout:a})}function Mr(t,e){const{state:o,workspace:r,danglingMass:i}=e,n={output:{view:o.output,usage:"storage-read"},workspace:{view:r,usage:"storage-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},...o.reverseOverflow?{incomingOffsets:{view:o.incomingOffsets,usage:"storage-read"}}:{},incomingNeighbors:{view:o.incomingNeighbors,usage:"storage-read"},danglingMass:{view:i,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},s=o.reverseOverflow?`const INCOMING_OFFSETS_OFFSET: u32 = ${u(o.incomingOffsets)}u;`:"",a=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",d=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",c=o.reverseOverflow?"incomingOffsets":"forwardOffsets",g=o.reverseOverflow?"INCOMING_OFFSETS_OFFSET":"FORWARD_OFFSETS_OFFSET",v=Ie(o.vertexCount,o.maxComputeWorkgroupsPerDimension),h=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${o.incomingNeighbors.length}u;
const DAMPING: f32 = ${o.damping};
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
const WORKSPACE_OFFSET: u32 = ${u(r)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${u(o.forwardOffsets)}u;
const INCOMING_NEIGHBORS_OFFSET: u32 = ${u(o.incomingNeighbors)}u;
const DANGLING_MASS_OFFSET: u32 = ${u(i)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
${s}
${a}
${ye(n)}

@compute @workgroup_size(${R})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(v,R)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${d};
  if (hasOverflow) {
    workspace[WORKSPACE_OFFSET + index] = 0.0;
    return;
  }
  let first = min(${c}[${g} + index], CAPACITY);
  let last = min(${c}[${g} + index + 1u], CAPACITY);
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
}`;Ce(t,{id:`${o.id}-iteration-${e.iteration}-pull`,source:h,bindings:n,dispatchLayout:v})}function Gr(t,e){const{state:o,workspace:r,rankSum:i}=e,n={output:{view:o.output,usage:"storage-read-write"},workspace:{view:r,usage:e.collectResidual?"storage-read-write":"storage-read"},rankSum:{view:i,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},s=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",a=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",d=e.collectResidual?"workspace[WORKSPACE_OFFSET + index] = difference;":"",c=Ie(o.vertexCount,o.maxComputeWorkgroupsPerDimension),g=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const OUTPUT_OFFSET: u32 = ${u(o.output)}u;
const WORKSPACE_OFFSET: u32 = ${u(r)}u;
const RANK_SUM_OFFSET: u32 = ${u(i)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
${s}
${ye(n)}

@compute @workgroup_size(${R})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(c,R)}
  if (index >= VERTEX_COUNT) { return; }
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${a};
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
}`;Ce(t,{id:`${o.id}-iteration-${e.iteration}-normalize`,source:g,bindings:n,dispatchLayout:c})}function ot(t,e){let o=e.input;for(const[r,i]of e.levels.entries()){const s=r===e.levels.length-1&&e.output?e.output:i;Wr(t,{id:`${e.id}-level-${r}`,input:o,output:s,maxComputeWorkgroupsPerDimension:e.state.maxComputeWorkgroupsPerDimension}),o=s}return o}function Wr(t,e){const o={inputValues:{view:e.input,usage:"storage-read"},outputValues:{view:e.output,usage:"storage-write"}},r=Ie(e.input.length,e.maxComputeWorkgroupsPerDimension),i=No(t.device)==="subgroups",n=i?`let subgroupTotal = subgroupAdd(value);
  if (subgroupInvocationId == 0u) {
    reductionValues[subgroupId] = subgroupTotal;
  }
  workgroupBarrier();
  let subgroupCount = ${R}u / subgroupSize;
  if (subgroupCount > 1u) {
    for (var stride = subgroupCount / 2u; stride > 0u; stride /= 2u) {
      if (localInvocationIndex < stride) {
        reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
      }
      workgroupBarrier();
    }
  }`:`reductionValues[localInvocationIndex] = value;
  workgroupBarrier();

  for (var stride = ${R/2}u; stride > 0u; stride /= 2u) {
    if (localInvocationIndex < stride) {
      reductionValues[localInvocationIndex] += reductionValues[localInvocationIndex + stride];
    }
    workgroupBarrier();
  }`,s=`
${i?`enable subgroups;
requires subgroup_id;`:""}
const INPUT_COUNT: u32 = ${e.input.length}u;
const OUTPUT_COUNT: u32 = ${e.output.length}u;
const INPUT_OFFSET: u32 = ${u(e.input)}u;
const OUTPUT_OFFSET: u32 = ${u(e.output)}u;
${ye(o)}
var<workgroup> reductionValues: array<f32, ${R}>;

@compute @workgroup_size(${R})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  ${i?`@builtin(subgroup_invocation_id) subgroupInvocationId: u32,
  @builtin(subgroup_size) subgroupSize: u32,
  @builtin(subgroup_id) subgroupId: u32,`:""}
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(r,R)}
  if (workgroupIndex >= OUTPUT_COUNT) { return; }
  var value = 0.0;
  if (index < INPUT_COUNT) { value = inputValues[INPUT_OFFSET + index]; }
  ${n}
  if (localInvocationIndex == 0u) {
    outputValues[OUTPUT_OFFSET + workgroupIndex] = reductionValues[0];
  }
}`;Ce(t,{id:e.id,source:s,bindings:o,dispatchLayout:r})}function ye(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.view.format==="float32"?"f32":"u32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function Ce(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function Ie(t,e){return K("GPUGraphAlgorithmsPageRank",t,R,e)}const Br=.85,zr=40,Xr=1024,me=4;class Yr{id;topology;output;damping;iterations;residual;constructor(e){if(this.id=e.id??"gpu-graph-page-rank",this.topology=e.topology,this.output=e.output,this.damping=e.damping??Br,this.iterations=e.iterations??zr,this.residual=e.residual,this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed PageRank requires reverse adjacency`);if(!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw new Error(`${this.id} damping must be a finite number between zero and one`);if(!Number.isSafeInteger(this.iterations)||this.iterations<1||this.iterations>Xr)throw new Error(`${this.id} iterations must be a safe integer between one and 1024`);Kt(this.output,this.topology.graph.vertexCount,`${this.id} output`),this.residual&&Kt(this.residual,1,`${this.id} residual`),Hr(this)}addToGraph(e){Lr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Kt(t,e,o){if(t.data.length!==1||t.format!=="float32"||t.stride!==1||t.byteStride!==me||t.rowByteLength!==me||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${o} must contain exactly one packed float32 chunk`);if(t.length!==e)throw new Error(`${o} must contain exactly ${e} float32 rows`);const r=t.data[0];if(r.format!=="float32"||r.length!==e||r.stride!==1||r.byteStride!==me||r.rowByteLength!==me||r.valueLength!==r.length||!Number.isSafeInteger(r.byteOffset)||r.byteOffset<0||r.byteOffset%me!==0)throw new Error(`${o} must contain one packed, float32-aligned chunk`)}function Hr(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...Zt(e.forward),...e.reverse?Zt(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const n of o)for(const s of n.data)r.add(Qt(s));const i=[{name:"output",vector:t.output},...t.residual?[{name:"residual",vector:t.residual}]:[]];for(const{name:n,vector:s}of i){const a=Qt(s.data[0]);if(r.has(a))throw new Error(`${t.id} ${n} must use a distinct physical buffer allocation`);r.add(a)}}function Zt(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Qt(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const U=256,qr=1e-4;function jr(t,e,o){if(t.topology.graph.vertexCount===0&&!t.reset)return;const r=t.topology.graph.directed,i=t.topology.reverse,n={id:t.id,vertexCount:t.topology.graph.vertexCount,seed:t.seed,repulsion:t.repulsion,attraction:t.attraction,gravity:t.gravity,damping:t.damping,maxVelocity:t.maxVelocity,timeStep:t.timeStep,positions:e.importGPUVector(`${t.id}-positions`,t.positions).data[0],velocities:e.importGPUVector(`${t.id}-velocities`,t.velocities).data[0],...t.pinned?{pinned:e.importGPUVector(`${t.id}-pinned`,t.pinned).data[0]}:{},...t.reset?{reset:e.importGPUVector(`${t.id}-reset`,t.reset).data[0]}:{},forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,t.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,t.topology.forward.neighbors).data[0],overflow:e.importGPUVector(`${t.id}-forward-overflow`,t.topology.forward.overflow).data[0],...r&&i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},maxComputeWorkgroupsPerDimension:o};if(n.reset&&n.vertexCount>0&&Kr(e,n),n.reset&&Zr(e,n),n.vertexCount!==0)for(let s=0;s<t.iterationsPerFrame;s++)Qr(e,{state:n,iteration:s}),Jr(e,{state:n,iteration:s})}function Kr(t,e){const o=e.reset,r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:o,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(e.reverseOverflow)}u;`:"",n=e.pinned?`const PINNED_OFFSET: u32 = ${u(e.pinned)}u;`:"",s=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",a=e.pinned?"pinned[PINNED_OFFSET + index] != 0u":"false",d=je(e.vertexCount,e.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SEED: u32 = ${e.seed}u;
const POSITIONS_OFFSET: u32 = ${u(e.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(e.velocities)}u;
const RESET_OFFSET: u32 = ${u(o)}u;
const OVERFLOW_OFFSET: u32 = ${u(e.overflow)}u;
${i}
${n}
${He(r)}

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
  ${O(d,U)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${s};
  if (hasOverflow || ${a}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;qe(t,{id:`${e.id}-initialize`,source:c,bindings:r,dispatchLayout:d})}function Zr(t,e){const o=e.reset,r={reset:{view:o,usage:"storage-write"}},i=je(1,e.maxComputeWorkgroupsPerDimension),n=`
const RESET_OFFSET: u32 = ${u(o)}u;
${He(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(i,U)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;qe(t,{id:`${e.id}-clear-reset`,source:n,bindings:r,dispatchLayout:i})}function Qr(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},i=o.reverseOffsets&&o.reverseNeighbors&&o.reverseOverflow?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${u(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${u(o.reverseNeighbors)}u;
const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",n=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",s=o.reverseOffsets&&o.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:"",a=Math.ceil(o.vertexCount/U),d=je(o.vertexCount,o.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const TILE_COUNT: u32 = ${a}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(o.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${u(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${u(o.forwardNeighbors)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
const REPULSION: f32 = ${o.repulsion};
const ATTRACTION: f32 = ${o.attraction};
const GRAVITY: f32 = ${o.gravity};
const DAMPING: f32 = ${o.damping};
const MAX_VELOCITY: f32 = ${o.maxVelocity};
const TIME_STEP: f32 = ${o.timeStep};
const MINIMUM_DISTANCE_SQUARED: f32 = ${qr};
${i}
${He(r)}
var<workgroup> tilePositions: array<vec2<f32>, ${U}>;

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(d,U)}
  if (workgroupIndex >= TILE_COUNT) { return; }
  let isActiveVertex = index < VERTEX_COUNT;
  let hasOverflow = overflow[OVERFLOW_OFFSET] != 0u${n};
  var position = vec2<f32>(0.0);
  if (isActiveVertex) { position = readPosition(index); }
  var force = -GRAVITY * position;

  for (var tile = 0u; tile < TILE_COUNT; tile++) {
    let sourceVertex = tile * ${U}u + localInvocationIndex;
    if (sourceVertex < VERTEX_COUNT) {
      tilePositions[localInvocationIndex] = readPosition(sourceVertex);
    } else {
      tilePositions[localInvocationIndex] = vec2<f32>(0.0);
    }
    workgroupBarrier();

    if (isActiveVertex && !hasOverflow) {
      let firstVertex = tile * ${U}u;
      let count = min(${U}u, VERTEX_COUNT - firstVertex);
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
  ${s}
  let previousVelocity = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previousVelocity + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;qe(t,{id:`${o.id}-iteration-${e.iteration}-forces`,source:c,bindings:r,dispatchLayout:d})}function Jr(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read-write"},velocities:{view:o.velocities,usage:"storage-read-write"},overflow:{view:o.overflow,usage:"storage-read"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{},...o.pinned?{pinned:{view:o.pinned,usage:"storage-read"}}:{}},i=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",n=o.pinned?`const PINNED_OFFSET: u32 = ${u(o.pinned)}u;`:"",s=o.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",a=o.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",d=je(o.vertexCount,o.maxComputeWorkgroupsPerDimension),c=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const TIME_STEP: f32 = ${o.timeStep};
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(o.velocities)}u;
const OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
${i}
${n}
${He(r)}

@compute @workgroup_size(${U})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(d,U)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  let blocked = overflow[OVERFLOW_OFFSET] != 0u${s}${a};
  if (blocked) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;qe(t,{id:`${o.id}-iteration-${e.iteration}-integrate`,source:c,bindings:r,dispatchLayout:d})}function He(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function qe(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function je(t,e){return K("GPUGraphAlgorithmsForceLayout",t,U,e)}const ei=4294967295,ti=1024,Jt=4;class oi{id;topology;positions;velocities;pinned;reset;seed;iterationsPerFrame;repulsion;attraction;gravity;damping;maxVelocity;timeStep;constructor(e){if(this.id=e.id??"gpu-graph-force-layout",this.topology=e.topology,this.positions=e.positions,this.velocities=e.velocities,this.pinned=e.pinned,this.reset=e.reset,this.seed=e.seed??0,this.iterationsPerFrame=e.iterationsPerFrame??4,this.repulsion=e.repulsion??1,this.attraction=e.attraction??.1,this.gravity=e.gravity??.01,this.damping=e.damping??.9,this.maxVelocity=e.maxVelocity??1,this.timeStep=e.timeStep??1,this.topology.graph.directed&&!this.topology.reverse)throw new Error(`${this.id} directed force layout requires reverse adjacency`);if(!Number.isSafeInteger(this.seed)||this.seed<0||this.seed>ei)throw new Error(`${this.id} seed must be an unsigned 32-bit integer`);if(!Number.isSafeInteger(this.iterationsPerFrame)||this.iterationsPerFrame<1||this.iterationsPerFrame>ti)throw new Error(`${this.id} iterationsPerFrame must be an integer between one and 1024`);if(rt(this.repulsion,`${this.id} repulsion`),rt(this.attraction,`${this.id} attraction`),rt(this.gravity,`${this.id} gravity`),!Number.isFinite(this.damping)||this.damping<0||this.damping>1)throw new Error(`${this.id} damping must be a finite number between zero and one`);eo(this.maxVelocity,`${this.id} maxVelocity`),eo(this.timeStep,`${this.id} timeStep`);const o=this.topology.graph.vertexCount;Ue(this.positions,"float32x2",o,`${this.id} positions`),Ue(this.velocities,"float32x2",o,`${this.id} velocities`),this.pinned&&Ue(this.pinned,"uint32",o,`${this.id} pinned`),this.reset&&Ue(this.reset,"uint32",1,`${this.id} reset`);const r=Ne(this.positions.data[0]).usage,i=$.STORAGE|$.VERTEX;if((r&i)!==i)throw new Error(`${this.id} positions require both STORAGE and VERTEX buffer usage`);if((Ne(this.velocities.data[0]).usage&$.STORAGE)===0)throw new Error(`${this.id} velocities require STORAGE buffer usage`);ri(this)}addToGraph(e){jr(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function rt(t,e){if(!Number.isFinite(t)||t<0)throw new Error(`${e} must be a finite non-negative number`)}function eo(t,e){if(!Number.isFinite(t)||t<=0)throw new Error(`${e} must be a finite positive number`)}function Ue(t,e,o,r){const i=e==="float32x2"?2:1,n=i*Jt;if(t.data.length!==1||t.format!==e||t.stride!==i||t.byteStride!==n||t.rowByteLength!==n||t.valueLength!==t.length||t.bufferLayout)throw new Error(`${r} must contain exactly one packed ${e} chunk`);if(t.length!==o)throw new Error(`${r} must contain exactly ${o} ${e} rows`);const s=t.data[0];if(s.format!==e||s.length!==o||s.stride!==i||s.byteStride!==n||s.rowByteLength!==n||s.valueLength!==s.length||!Number.isSafeInteger(s.byteOffset)||s.byteOffset<0||s.byteOffset%Jt!==0)throw new Error(`${r} must contain one packed, uint32-aligned ${e} chunk`)}function ri(t){const e=t.topology,o=[e.graph.sourceVertices,e.graph.targetVertices,...e.graph.edgeWeights?[e.graph.edgeWeights]:[],...e.graph.edgeIds?[e.graph.edgeIds]:[],...to(e.forward),...e.reverse?to(e.reverse):[],e.invalidEdgeCount],r=new Set;for(const n of o)for(const s of n.data)r.add(Ne(s));const i=[{name:"positions",vector:t.positions},{name:"velocities",vector:t.velocities},...t.pinned?[{name:"pinned",vector:t.pinned}]:[],...t.reset?[{name:"reset",vector:t.reset}]:[]];for(const{name:n,vector:s}of i){const a=Ne(s.data[0]);if(r.has(a))throw new Error(`${t.id} ${n} must use a distinct physical buffer allocation`);r.add(a)}}function to(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function Ne(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const P=256,ii=1e-4;function ni(t,e,o){const r=t.layout,i=r.topology.reverse,n={id:t.id,vertexCount:r.topology.graph.vertexCount,cellCount:t.cellCount,gridSize:t.gridSize,bounds:t.bounds,theta:t.theta,nearCellRadius:t.nearCellRadius,seed:r.seed,repulsion:r.repulsion,attraction:r.attraction,gravity:r.gravity,damping:r.damping,maxVelocity:r.maxVelocity,timeStep:r.timeStep,positions:e.importGPUVector(`${t.id}-positions`,r.positions).data[0],velocities:e.importGPUVector(`${t.id}-velocities`,r.velocities).data[0],...r.pinned?{pinned:e.importGPUVector(`${t.id}-pinned`,r.pinned).data[0]}:{},...r.reset?{reset:e.importGPUVector(`${t.id}-reset`,r.reset).data[0]}:{},forwardOffsets:e.importGPUVector(`${t.id}-forward-offsets`,r.topology.forward.offsets).data[0],forwardNeighbors:e.importGPUVector(`${t.id}-forward-neighbors`,r.topology.forward.neighbors).data[0],forwardOverflow:e.importGPUVector(`${t.id}-forward-overflow`,r.topology.forward.overflow).data[0],...r.topology.graph.directed&&i?{reverseOffsets:e.importGPUVector(`${t.id}-reverse-offsets`,i.offsets).data[0],reverseNeighbors:e.importGPUVector(`${t.id}-reverse-neighbors`,i.neighbors).data[0],reverseOverflow:e.importGPUVector(`${t.id}-reverse-overflow`,i.overflow).data[0]}:{},cellOffsets:e.importGPUVector(`${t.id}-cell-offsets`,t.cellOffsets).data[0],vertexIds:e.importGPUVector(`${t.id}-vertex-ids`,t.vertexIds).data[0],cellCenters:e.importGPUVector(`${t.id}-cell-centers`,t.cellCenters).data[0],count:e.importGPUVector(`${t.id}-index-count`,t.count).data[0],overflow:e.importGPUVector(`${t.id}-index-overflow`,t.overflow).data[0],validity:H(e,`${t.id}-validity`,"uint32",1),maxComputeWorkgroupsPerDimension:o};n.reset&&n.vertexCount>0&&si(e,n),n.reset&&ai(e,n);const s=n.vertexCount===0?1:r.iterationsPerFrame;for(let a=0;a<s;a++){const d=new Ao({id:`${n.id}-iteration-${a}-index`,positions:n.positions,gridSize:n.gridSize,bounds:n.bounds,cellOffsets:n.cellOffsets,objectIds:n.vertexIds,count:n.count,overflow:n.overflow});Eo(e,Uo(d,e,n.maxComputeWorkgroupsPerDimension)),ui(e,{state:n,iteration:a}),di(e,{state:n,iteration:a}),n.vertexCount>0&&(ci(e,{state:n,iteration:a}),li(e,{state:n,iteration:a}),fi(e,{state:n,iteration:a}))}}function si(t,e){const o=e.reset,r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:o,usage:"storage-read"},forwardOverflow:{view:e.forwardOverflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(e.reverseOverflow)}u;`:"",n=e.pinned?`const PINNED_OFFSET: u32 = ${u(e.pinned)}u;`:"",s=e.reverseOverflow?" || reverseOverflow[REVERSE_OVERFLOW_OFFSET] != 0u":"",a=e.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",d=se(e,e.vertexCount),c=`
const VERTEX_COUNT: u32 = ${e.vertexCount}u;
const SEED: u32 = ${e.seed}u;
const POSITIONS_OFFSET: u32 = ${u(e.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(e.velocities)}u;
const RESET_OFFSET: u32 = ${u(o)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${u(e.forwardOverflow)}u;
${i}
${n}
${ie(r)}

fn hash(value: u32) -> u32 {
  var result = value;
  result ^= result >> 16u;
  result *= 0x7feb352du;
  result ^= result >> 15u;
  result *= 0x846ca68bu;
  result ^= result >> 16u;
  return result;
}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(d,P)}
  if (index >= VERTEX_COUNT || reset[RESET_OFFSET] == 0u) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  velocities[velocityOffset] = 0.0;
  velocities[velocityOffset + 1u] = 0.0;
  if (forwardOverflow[FORWARD_OVERFLOW_OFFSET] != 0u${s}${a}) { return; }
  let first = hash(SEED ^ (index * 2u));
  let second = hash(SEED ^ (index * 2u + 1u));
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] = f32(first & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
  positions[positionOffset + 1u] = f32(second & 0x00ffffffu) / 16777216.0 * 2.0 - 1.0;
}`;ne(t,{id:`${e.id}-initialize`,source:c,bindings:r,dispatchLayout:d})}function ai(t,e){const o=e.reset,r={reset:{view:o,usage:"storage-write"}},i=se(e,1),n=`
const RESET_OFFSET: u32 = ${u(o)}u;
${ie(r)}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(i,P)}
  if (index == 0u) { reset[RESET_OFFSET] = 0u; }
}`;ne(t,{id:`${e.id}-clear-reset`,source:n,bindings:r,dispatchLayout:i})}function ui(t,e){const{state:o}=e,r={count:{view:o.count,usage:"storage-read"},indexOverflow:{view:o.overflow,usage:"storage-read"},forwardOverflow:{view:o.forwardOverflow,usage:"storage-read"},validity:{view:o.validity,usage:"storage-write"},...o.reverseOverflow?{reverseOverflow:{view:o.reverseOverflow,usage:"storage-read"}}:{}},i=o.reverseOverflow?`const REVERSE_OVERFLOW_OFFSET: u32 = ${u(o.reverseOverflow)}u;`:"",n=o.reverseOverflow?" && reverseOverflow[REVERSE_OVERFLOW_OFFSET] == 0u":"",s=se(o,1),a=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const COUNT_OFFSET: u32 = ${u(o.count)}u;
const INDEX_OVERFLOW_OFFSET: u32 = ${u(o.overflow)}u;
const FORWARD_OVERFLOW_OFFSET: u32 = ${u(o.forwardOverflow)}u;
const VALIDITY_OFFSET: u32 = ${u(o.validity)}u;
${i}
${ie(r)}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(s,P)}
  if (index != 0u) { return; }
  let isValid =
    count[COUNT_OFFSET] == VERTEX_COUNT &&
    indexOverflow[INDEX_OVERFLOW_OFFSET] == 0u &&
    forwardOverflow[FORWARD_OVERFLOW_OFFSET] == 0u${n};
  validity[VALIDITY_OFFSET] = select(0u, 1u, isValid);
}`;ne(t,{id:`${o.id}-iteration-${e.iteration}-validate`,source:a,bindings:r,dispatchLayout:s})}function di(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},cellOffsets:{view:o.cellOffsets,usage:"storage-read"},vertexIds:{view:o.vertexIds,usage:"storage-read"},cellCenters:{view:o.cellCenters,usage:"storage-write"},validity:{view:o.validity,usage:"storage-read"}},i=se(o,o.cellCount),n=`
const CELL_COUNT: u32 = ${o.cellCount}u;
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CAPACITY: u32 = ${o.vertexIds.length}u;
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const CELL_OFFSETS_OFFSET: u32 = ${u(o.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${u(o.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${u(o.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${u(o.validity)}u;
${ie(r)}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(i,P)}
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
}`;ne(t,{id:`${o.id}-iteration-${e.iteration}-cell-centers`,source:n,bindings:r,dispatchLayout:i})}function ci(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},cellOffsets:{view:o.cellOffsets,usage:"storage-read"},vertexIds:{view:o.vertexIds,usage:"storage-read"},cellCenters:{view:o.cellCenters,usage:"storage-read"},validity:{view:o.validity,usage:"storage-read"}},i=se(o,o.vertexCount),n=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const CELL_COUNT: u32 = ${o.cellCount}u;
const WIDTH: u32 = ${o.gridSize[0]}u;
const HEIGHT: u32 = ${o.gridSize[1]}u;
const CAPACITY: u32 = ${o.vertexIds.length}u;
const NEAR_CELL_RADIUS: u32 = ${o.nearCellRadius}u;
const MINIMUM_X: f32 = ${L(o.bounds[0])};
const MINIMUM_Y: f32 = ${L(o.bounds[1])};
const MAXIMUM_X: f32 = ${L(o.bounds[2])};
const MAXIMUM_Y: f32 = ${L(o.bounds[3])};
const THETA: f32 = ${L(o.theta)};
const REPULSION: f32 = ${L(o.repulsion)};
const GRAVITY: f32 = ${L(o.gravity)};
const TIME_STEP: f32 = ${L(o.timeStep)};
const MINIMUM_DISTANCE_SQUARED: f32 = ${ii};
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(o.velocities)}u;
const CELL_OFFSETS_OFFSET: u32 = ${u(o.cellOffsets)}u;
const VERTEX_IDS_OFFSET: u32 = ${u(o.vertexIds)}u;
const CELL_CENTERS_OFFSET: u32 = ${u(o.cellCenters)}u;
const VALIDITY_OFFSET: u32 = ${u(o.validity)}u;
${ie(r)}

${Lo}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(i,P)}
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
}`;ne(t,{id:`${o.id}-iteration-${e.iteration}-repulsion`,source:n,bindings:r,dispatchLayout:i})}function li(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read"},velocities:{view:o.velocities,usage:"storage-read-write"},forwardOffsets:{view:o.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:o.forwardNeighbors,usage:"storage-read"},validity:{view:o.validity,usage:"storage-read"},...o.reverseOffsets&&o.reverseNeighbors?{reverseOffsets:{view:o.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:o.reverseNeighbors,usage:"storage-read"}}:{}},i=o.reverseOffsets&&o.reverseNeighbors?`const REVERSE_CAPACITY: u32 = ${o.reverseNeighbors.length}u;
const REVERSE_OFFSETS_OFFSET: u32 = ${u(o.reverseOffsets)}u;
const REVERSE_NEIGHBORS_OFFSET: u32 = ${u(o.reverseNeighbors)}u;`:"",n=o.reverseOffsets&&o.reverseNeighbors?`let reverseFirst = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index], REVERSE_CAPACITY);
  let reverseLast = min(reverseOffsets[REVERSE_OFFSETS_OFFSET + index + 1u], REVERSE_CAPACITY);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let neighbor = reverseNeighbors[REVERSE_NEIGHBORS_OFFSET + slot];
    if (neighbor < VERTEX_COUNT) {
      force += ATTRACTION * (readPosition(neighbor) - position);
    }
  }`:"",s=se(o,o.vertexCount),a=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const FORWARD_CAPACITY: u32 = ${o.forwardNeighbors.length}u;
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(o.velocities)}u;
const FORWARD_OFFSETS_OFFSET: u32 = ${u(o.forwardOffsets)}u;
const FORWARD_NEIGHBORS_OFFSET: u32 = ${u(o.forwardNeighbors)}u;
const VALIDITY_OFFSET: u32 = ${u(o.validity)}u;
const ATTRACTION: f32 = ${L(o.attraction)};
const DAMPING: f32 = ${L(o.damping)};
const MAX_VELOCITY: f32 = ${L(o.maxVelocity)};
const TIME_STEP: f32 = ${L(o.timeStep)};
${i}
${ie(r)}

fn readPosition(vertex: u32) -> vec2<f32> {
  let positionOffset = POSITIONS_OFFSET + vertex * 2u;
  return vec2<f32>(positions[positionOffset], positions[positionOffset + 1u]);
}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(s,P)}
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
  ${n}
  let previous = vec2<f32>(velocities[velocityOffset], velocities[velocityOffset + 1u]);
  var velocity = (previous + force * TIME_STEP) * DAMPING;
  let speed = length(velocity);
  if (speed > MAX_VELOCITY) { velocity *= MAX_VELOCITY / speed; }
  velocities[velocityOffset] = velocity.x;
  velocities[velocityOffset + 1u] = velocity.y;
}`;ne(t,{id:`${o.id}-iteration-${e.iteration}-attraction`,source:a,bindings:r,dispatchLayout:s})}function fi(t,e){const{state:o}=e,r={positions:{view:o.positions,usage:"storage-read-write"},velocities:{view:o.velocities,usage:"storage-read-write"},validity:{view:o.validity,usage:"storage-read"},...o.pinned?{pinned:{view:o.pinned,usage:"storage-read"}}:{}},i=o.pinned?`const PINNED_OFFSET: u32 = ${u(o.pinned)}u;`:"",n=o.pinned?" || pinned[PINNED_OFFSET + index] != 0u":"",s=se(o,o.vertexCount),a=`
const VERTEX_COUNT: u32 = ${o.vertexCount}u;
const POSITIONS_OFFSET: u32 = ${u(o.positions)}u;
const VELOCITIES_OFFSET: u32 = ${u(o.velocities)}u;
const VALIDITY_OFFSET: u32 = ${u(o.validity)}u;
const TIME_STEP: f32 = ${L(o.timeStep)};
${i}
${ie(r)}

@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${O(s,P)}
  if (index >= VERTEX_COUNT) { return; }
  let velocityOffset = VELOCITIES_OFFSET + index * 2u;
  if (validity[VALIDITY_OFFSET] == 0u${n}) {
    velocities[velocityOffset] = 0.0;
    velocities[velocityOffset + 1u] = 0.0;
    return;
  }
  let positionOffset = POSITIONS_OFFSET + index * 2u;
  positions[positionOffset] += velocities[velocityOffset] * TIME_STEP;
  positions[positionOffset + 1u] += velocities[velocityOffset + 1u] * TIME_STEP;
}`;ne(t,{id:`${o.id}-iteration-${e.iteration}-integrate`,source:a,bindings:r,dispatchLayout:s})}function ie(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function ne(t,e){t.addComputePass({id:e.id,resources:Object.values(e.bindings).map(({view:o,usage:r})=>({buffer:o,usage:r})),compile:({device:o})=>{const r=new q(o,{id:e.id,source:e.source,shaderLayout:{bindings:Object.keys(e.bindings).map((i,n)=>({name:i,type:"storage",group:0,location:n}))}});return{encode:({computePass:i,getBuffer:n})=>{const s={};for(const[d,c]of Object.entries(e.bindings))s[d]=Z(c.view,n);const a=s;r.dispatch(i,{bindings:a,x:e.dispatchLayout.x,y:e.dispatchLayout.y,z:e.dispatchLayout.z})},destroy:()=>r.destroy()}}})}function L(t){const e=`${Math.fround(t)}`;return e.includes(".")||e.includes("e")?e:`${e}.0`}function se(t,e){return gi(e,t.maxComputeWorkgroupsPerDimension)}function gi(t,e){return K("GPUGraphAlgorithmsSpatialForceLayout",t,P,e)}const dt=4294967295,oo=4;class vi{id;layout;gridSize;bounds;theta;nearCellRadius;cellCount;cellOffsets;vertexIds;cellCenters;count;overflow;constructor(e){if(this.id=e.id??"gpu-graph-spatial-force-layout",this.layout=e.layout,this.gridSize=e.gridSize,this.bounds=e.bounds,this.theta=e.theta??.6,this.nearCellRadius=e.nearCellRadius??1,this.cellOffsets=e.cellOffsets,this.vertexIds=e.vertexIds,this.cellCenters=e.cellCenters,this.count=e.count,this.overflow=e.overflow,this.gridSize.length!==2||this.gridSize.some(r=>!Number.isSafeInteger(r)||r<1))throw new Error(`${this.id} gridSize requires two positive integer dimensions`);const o=this.gridSize[0]*this.gridSize[1];if(!Number.isSafeInteger(o)||o>=dt)throw new Error(`${this.id} grid cell count and trailing offset must fit in uint32`);if(this.cellCount=o,this.bounds.length!==4||!this.bounds.every(Number.isFinite)||this.bounds[0]>=this.bounds[2]||this.bounds[1]>=this.bounds[3])throw new Error(`${this.id} bounds require finite, strictly increasing x and y extents`);if(!Number.isFinite(this.theta)||this.theta<0)throw new Error(`${this.id} theta must be a finite non-negative number`);if(!Number.isSafeInteger(this.nearCellRadius)||this.nearCellRadius<0||this.nearCellRadius>dt)throw new Error(`${this.id} nearCellRadius must be a non-negative uint32`);Te(this.cellOffsets,"uint32",`${this.id} cellOffsets`,o+1),Te(this.vertexIds,"uint32",`${this.id} vertexIds`),Te(this.cellCenters,"float32x2",`${this.id} cellCenters`,o),Te(this.count,"uint32",`${this.id} count`,1),Te(this.overflow,"uint32",`${this.id} overflow`,1),hi(this)}addToGraph(e){ni(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function Te(t,e,o,r){const i=e==="float32x2"?2:1,n=i*oo;if(t.data.length!==1||t.format!==e||t.stride!==i||t.byteStride!==n||t.rowByteLength!==n||t.valueLength!==t.length||t.bufferLayout||!Number.isSafeInteger(t.length)||t.length<0||t.length>dt)throw new Error(`${o} must contain exactly one packed ${e} chunk`);if(r!==void 0&&t.length!==r)throw new Error(`${o} must contain exactly ${r} ${e} rows`);const s=t.data[0];if(s.format!==e||s.length!==t.length||s.stride!==i||s.byteStride!==n||s.rowByteLength!==n||s.valueLength!==s.length||!Number.isSafeInteger(s.byteOffset)||s.byteOffset<0||s.byteOffset%oo!==0)throw new Error(`${o} must contain one packed, uint32-aligned ${e} chunk`)}function hi(t){const e=t.layout,o=e.topology,r=[o.graph.sourceVertices,o.graph.targetVertices,...o.graph.edgeWeights?[o.graph.edgeWeights]:[],...o.graph.edgeIds?[o.graph.edgeIds]:[],...ro(o.forward),...o.reverse?ro(o.reverse):[],o.invalidEdgeCount,e.positions,e.velocities,...e.pinned?[e.pinned]:[],...e.reset?[e.reset]:[]],i=new Set;for(const s of r)for(const a of s.data)i.add(io(a));const n=[{name:"cellOffsets",vector:t.cellOffsets},{name:"vertexIds",vector:t.vertexIds},{name:"cellCenters",vector:t.cellCenters},{name:"count",vector:t.count},{name:"overflow",vector:t.overflow}];for(const{name:s,vector:a}of n){const d=io(a.data[0]);if(i.has(d))throw new Error(`${t.id} ${s} must use a distinct physical buffer allocation`);i.add(d)}}function ro(t){return[t.offsets,t.neighbors,t.edgeIds,...t.edgeWeights?[t.edgeWeights]:[],t.count,t.overflow]}function io(t){return t.buffer instanceof j?t.buffer.buffer:t.buffer}const xe=4,no=8,so=2,Ei=512,pi=16384,Oi=65536,wi=65536,it=[-2,-2,2,2],ao=.1;class Si{id="gpu-graph-deck-effect";props={};useInPicking=!1;device;dataset;graph;topology;degree;pageRank;components;communities;search;layout;spatialLayout;activeLayoutMode;renderMode;renderedVertexCount;renderedEdgeCount;analysisGraph;searchGraph;frameGraph;layoutPaused=!1;buffers=[];vectors=[];seeds;seedCount;activeDepth;pinned;reset;pinnedVertices=new Set;onStats;analysisStages;selectedVertex=0;neighborhoodDepth=so;completedAnalysisStages=0;searchPending=!0;frameCount=0;previousFrameTime=0;analysisEncodeMilliseconds=0;smoothedFramesPerSecond=0;destroyed=!1;constructor(e,o,r={}){if(e.type!=="webgpu")throw new Error("GraphExplorerEffect requires WebGPU");this.device=e,this.dataset=o,this.onStats=r.onStats;const i=o.sourceChunks.reduce((v,h)=>v+h.length,0),n=Math.max(o.vertexCount*8,i*xe);if(n>e.limits.maxStorageBufferBindingSize||n>e.limits.maxBufferSize)throw new Error("Graph population exceeds the current WebGPU adapter buffer limits");const s=o.vertexCount>=pi;if(this.activeLayoutMode=r.layoutMode==="sampled"||s?"sampled":r.layoutMode==="spatial"||o.vertexCount>Ei?"spatial":"exact",this.activeLayoutMode==="sampled"&&!r.addSampledLayoutToGraph)throw new Error("Sampled graph layout requires a caller-provided GPU contributor");this.renderMode=r.pointMode??o.vertexCount>=Oi?"points":"circles",this.renderedVertexCount=o.vertexCount;const a=Math.max(0,Math.floor(r.maxVisibleEdges??wi));if(this.graph=new Xo({vertexCount:o.vertexCount,directed:!0,sourceVertices:this.createChunkedVector("source-vertices",o.sourceChunks),targetVertices:this.createChunkedVector("target-vertices",o.targetChunks)}),this.renderedEdgeCount=Math.min(this.graph.edgeCount,a),this.topology=new Jo({id:"gpu-graph-deck-topology",graph:this.graph,forward:this.createAdjacency("forward",o.vertexCount,this.graph.edgeCount),reverse:this.createAdjacency("reverse",o.vertexCount,this.graph.edgeCount),invalidEdgeCount:this.createScalarVector("invalid-edges","uint32",1)}),this.degree=new ir({id:"gpu-graph-deck-degree",topology:this.topology,output:this.createScalarVector("degrees","uint32",o.vertexCount)}),this.pageRank=new Yr({id:"gpu-graph-deck-page-rank",topology:this.topology,output:this.createScalarVector("importance","float32",o.vertexCount),iterations:s?2:12}),this.components=new xr({id:"gpu-graph-deck-components",topology:this.topology,output:this.createScalarVector("components","uint32",o.vertexCount),iterations:s?2:16}),this.communities=new Ar({id:"gpu-graph-deck-communities",topology:this.topology,output:this.createScalarVector("communities","uint32",o.vertexCount),iterations:s?2:8}),this.seeds=this.createScalarVector("seeds","uint32",1,Uint32Array.of(0)),this.seedCount=this.createScalarVector("seed-count","uint32",1,Uint32Array.of(1)),this.activeDepth=this.createScalarVector("active-depth","uint32",1,Uint32Array.of(so)),this.search=new lr({id:"gpu-graph-deck-neighborhood",topology:this.topology,seeds:this.seeds,seedCount:this.seedCount,distances:this.createScalarVector("distances","uint32",o.vertexCount),predecessors:this.createScalarVector("predecessors","uint32",o.vertexCount),mask:this.createScalarVector("selection-mask","uint32",o.vertexCount),maxDepth:no,activeDepth:this.activeDepth,direction:"both"}),this.pinned=this.createScalarVector("pinned","uint32",o.vertexCount),this.reset=this.createScalarVector("reset","uint32",1,Uint32Array.of(0)),this.layout=new oi({id:"gpu-graph-deck-force-layout",topology:this.topology,positions:this.createCoordinateVector("positions",o.positions,$.VERTEX),velocities:this.createCoordinateVector("velocities",o.velocities),pinned:this.pinned,reset:this.reset,seed:439041101,iterationsPerFrame:this.activeLayoutMode==="exact"?2:1,repulsion:this.activeLayoutMode==="sampled"?.0015:.005*Math.min(1,128/o.vertexCount),attraction:this.activeLayoutMode==="sampled"?.04:.045,gravity:this.activeLayoutMode==="sampled"?.005:.025,damping:this.activeLayoutMode==="sampled"?.9:.85,maxVelocity:this.activeLayoutMode==="sampled"?.02:this.activeLayoutMode==="spatial"?.025:.045}),this.activeLayoutMode==="spatial"){const v=mi(o.vertexCount),h=v[0]*v[1];this.spatialLayout=new vi({id:"gpu-graph-deck-spatial-layout",layout:this.layout,gridSize:v,bounds:it,theta:.65,nearCellRadius:1,cellOffsets:this.createScalarVector("spatial-cell-offsets","uint32",h+1),vertexIds:this.createScalarVector("spatial-vertex-ids","uint32",o.vertexCount),cellCenters:this.createCoordinateVector("spatial-cell-centers",new Float32Array(h*2)),count:this.createScalarVector("spatial-count","uint32",1),overflow:this.createScalarVector("spatial-overflow","uint32",1)})}const d=new Re(e,{id:"gpu-graph-deck-analysis"});if(this.topology.addToGraph(d),this.degree.addToGraph(d),s||(this.components.addToGraph(d),this.communities.addToGraph(d),this.pageRank.addToGraph(d)),this.analysisGraph=d.compile(),this.analysisStages=[this.analysisGraph],s)for(const[v,h]of[["components",this.components],["communities",this.communities],["page-rank",this.pageRank]]){const I=new Re(e,{id:`gpu-graph-deck-${v}-analysis`});h.addToGraph(I),this.analysisStages.push(I.compile())}const c=new Re(e,{id:"gpu-graph-deck-frame"}),g=new Re(e,{id:"gpu-graph-deck-selection"});this.search.addToGraph(g),this.searchGraph=g.compile(),this.activeLayoutMode==="sampled"?r.addSampledLayoutToGraph(c,this.layout):this.spatialLayout?this.spatialLayout.addToGraph(c):this.layout.addToGraph(c),this.frameGraph=c.compile()}get positions(){return this.getVectorBuffer(this.layout.positions)}get importance(){return this.getVectorBuffer(this.pageRank.output)}get componentLabels(){return this.getVectorBuffer(this.components.output)}get communityLabels(){return this.getVectorBuffer(this.communities.output)}get degreeValues(){return this.getVectorBuffer(this.degree.output)}get distances(){return this.getVectorBuffer(this.search.distances)}get selectionMask(){return this.getVectorBuffer(this.search.mask)}get currentSelection(){return this.selectedVertex}get currentNeighborhoodDepth(){return this.neighborhoodDepth}setup(e){}preRender(e){if(this.destroyed||!e.viewports[0])return;let o=!1;if(this.completedAnalysisStages<this.analysisStages.length){const s=this.analysisStages[this.completedAnalysisStages].encode(this.device.commandEncoder,{parameters:void 0});this.analysisEncodeMilliseconds+=s.stats.cpuEncodeTimeMilliseconds,this.completedAnalysisStages++,o=!0}if(this.searchGraph&&this.searchPending&&this.completedAnalysisStages>0&&(this.searchGraph.encode(this.device.commandEncoder,{parameters:void 0}),this.searchPending=!1),this.layoutPaused){o&&this.publishStats(0);return}const r=this.frameGraph.encode(this.device.commandEncoder,{parameters:void 0});this.frameCount++;const i=performance.now();if(this.previousFrameTime>0&&i>this.previousFrameTime){const n=1e3/(i-this.previousFrameTime);this.smoothedFramesPerSecond=this.smoothedFramesPerSecond===0?n:this.smoothedFramesPerSecond*.85+n*.15}this.previousFrameTime=i,(this.frameCount===1||o||this.frameCount%10===0)&&this.publishStats(r.stats.cpuEncodeTimeMilliseconds)}setSelectedVertex(e){e!==null&&!this.isValidVertex(e)||(this.selectedVertex=e,e===null?this.getVectorBuffer(this.seedCount).write(Uint32Array.of(0)):(this.getVectorBuffer(this.seeds).write(Uint32Array.of(e)),this.getVectorBuffer(this.seedCount).write(Uint32Array.of(1))),this.searchPending=!0)}setNeighborhoodDepth(e){this.neighborhoodDepth=Math.max(0,Math.min(no,Math.round(e))),this.getVectorBuffer(this.activeDepth).write(Uint32Array.of(this.neighborhoodDepth)),this.searchPending=!0}setPinnedVertex(e,o){this.isValidVertex(e)&&(this.getVectorBuffer(this.pinned).write(Uint32Array.of(o?1:0),e*xe),o?this.pinnedVertices.add(e):this.pinnedVertices.delete(e))}isVertexPinned(e){return this.pinnedVertices.has(e)}setVertexPosition(e,o){if(!this.isValidVertex(e)||!o.every(Number.isFinite))return;const r=this.spatialLayout?o.map((i,n)=>Math.min(it[n+2]-ao,Math.max(it[n]+ao,i))):o;this.positions.write(Float32Array.from(r),e*2*xe),this.getVectorBuffer(this.layout.velocities).write(Float32Array.of(0,0),e*2*xe)}clearPins(){this.getVectorBuffer(this.pinned).write(new Uint32Array(this.graph.vertexCount)),this.pinnedVertices.clear()}requestReset(){this.getVectorBuffer(this.reset).write(Uint32Array.of(1))}cleanup(e){if(!this.destroyed){this.destroyed=!0;for(const o of this.analysisStages)o.destroy();this.searchGraph?.destroy(),this.frameGraph.destroy();for(const o of this.vectors.reverse())o.destroy();for(const o of this.buffers.reverse())o.destroy()}}isValidVertex(e){return Number.isSafeInteger(e)&&e>=0&&e<this.graph.vertexCount}publishStats(e){if(!this.onStats)return;const o=this.spatialLayout,r=o?[o.cellOffsets,o.vertexIds,o.cellCenters,o.count,o.overflow].reduce((i,n)=>i+this.getVectorBuffer(n).byteLength,0):0;this.onStats({vertexCount:this.graph.vertexCount,edgeCount:this.graph.edgeCount,renderedVertexCount:this.renderedVertexCount,renderedEdgeCount:this.renderedEdgeCount,frameCount:this.frameCount,layoutMode:this.activeLayoutMode,renderMode:this.renderMode,gridCellCount:o?.cellCount??0,residentBufferBytes:this.buffers.reduce((i,n)=>i+n.byteLength,0),transientBufferBytes:this.analysisStages.reduce((i,n)=>i+n.stats.physicalTransientBytes,0)+(this.searchGraph?.stats.physicalTransientBytes??0)+this.frameGraph.stats.physicalTransientBytes,spatialIndexBytes:r,analysisNodeCount:this.analysisStages.reduce((i,n)=>i+n.stats.nodeOrder.length,0),frameNodeCount:this.frameGraph.stats.nodeOrder.length,analysisEncodeMilliseconds:this.analysisEncodeMilliseconds,frameEncodeMilliseconds:e,framesPerSecond:this.smoothedFramesPerSecond,completedAnalysisStages:this.completedAnalysisStages,totalAnalysisStages:this.analysisStages.length,pageRankIterations:this.pageRank.iterations,componentIterations:this.components.iterations,communityIterations:this.communities.iterations})}createChunkedVector(e,o){const r=o.map((n,s)=>{const a=this.device.createBuffer({id:`gpu-graph-deck-${e}-${s}`,data:n.length===0?new Uint32Array(1):n,usage:$.STORAGE|$.COPY_DST});return this.buffers.push(a),new Fo({buffer:a,format:"uint32",length:n.length,ownsBuffer:!1})}),i=new Qe({type:"data",name:e,format:"uint32",data:r,ownsData:!1});return this.vectors.push(i),i}createScalarVector(e,o,r,i){const n=this.device.createBuffer({id:`gpu-graph-deck-${e}`,byteLength:Math.max(r,1)*xe,usage:$.STORAGE|$.COPY_SRC|$.COPY_DST});i?.length&&n.write(i),this.buffers.push(n);const s=new Qe({type:"buffer",name:e,format:o,buffer:n,length:r,ownsBuffer:!1});return this.vectors.push(s),s}createCoordinateVector(e,o,r=0){const i=this.device.createBuffer({id:`gpu-graph-deck-${e}`,data:o,usage:$.STORAGE|$.COPY_DST|$.COPY_SRC|r});this.buffers.push(i);const n=new Qe({type:"buffer",name:e,format:"float32x2",buffer:i,length:o.length/2,ownsBuffer:!1});return this.vectors.push(n),n}createAdjacency(e,o,r){return{offsets:this.createScalarVector(`${e}-offsets`,"uint32",o+1),neighbors:this.createScalarVector(`${e}-neighbors`,"uint32",r),edgeIds:this.createScalarVector(`${e}-edge-ids`,"uint32",r),count:this.createScalarVector(`${e}-count`,"uint32",1),overflow:this.createScalarVector(`${e}-overflow`,"uint32",1)}}getVectorBuffer(e){return e.data[0].buffer}}function mi(t){const e=Math.max(4,Math.min(32,Math.ceil(Math.sqrt(3)*t**.25)));return[e,e]}const G=4,Ti=128,W=[128,256,512,1024,2048,4096,8192,16384,32768,65536,131072,262144,524288,1048576],ct=1024,xi=512,be=16384,_i=65536,uo=48;function co(t=Ti){if(!Number.isSafeInteger(t)||t<G*2)throw new Error("Graph explorer requires at least eight graph vertices");const e=new Float32Array(t*2),o=new Float32Array(t*2);let r=1;for(let d=0;d<G;d++){const c=Math.floor(d*t/G),v=Math.floor((d+1)*t/G)-c-+(d===G-1);v>=2&&(r+=v*(v>3?2:1),r+=Math.min(uo,Math.floor((v-1)/4)))}const i=new Uint32Array(r),n=new Uint32Array(r);let s=0;for(let d=0;d<G;d++){const c=Math.floor(d*t/G),g=Math.floor((d+1)*t/G),v=d===G-1?g-1:g,h=v-c,I=d%2===0?-.52:.52,V=d<2?-.43:.43;for(let m=c;m<g;m++){const S=m-c,x=S*2.399963229728653,N=t>=be?Math.sqrt((S+.5)/Math.max(h,1))*.38:.11+S%7*.016;e[m*2]=I+Math.cos(x)*N,e[m*2+1]=V+Math.sin(x)*N,!(m>=v||h<2)&&(i[s]=m,n[s]=c+(S+1)%h,s++,h>3&&(i[s]=m,n[s]=c+(S+3)%h,s++),S>0&&S%4===0&&S<=uo*4&&(i[s]=m,n[s]=c,s++))}}i[s]=0,n[s]=Math.floor(t/G);const a=Math.ceil(r/2);return{vertexCount:t,sourceChunks:[i.subarray(0,a),i.subarray(a,a),i.subarray(a)],targetChunks:[n.subarray(0,a),n.subarray(a,a),n.subarray(a)],positions:e,velocities:o}}const le=256,bi=4;function Fi(t,e){const o=e.topology.graph,r=o.directed?e.topology.reverse:void 0,i={layout:e,vertexCount:o.vertexCount,positions:t.importGPUVector(`${e.id}-sampled-positions`,e.positions).data[0],velocities:t.importGPUVector(`${e.id}-sampled-velocities`,e.velocities).data[0],forwardOffsets:t.importGPUVector(`${e.id}-sampled-forward-offsets`,e.topology.forward.offsets).data[0],forwardNeighbors:t.importGPUVector(`${e.id}-sampled-forward-neighbors`,e.topology.forward.neighbors).data[0],overflow:t.importGPUVector(`${e.id}-sampled-forward-overflow`,e.topology.forward.overflow).data[0],...r?{reverseOffsets:t.importGPUVector(`${e.id}-sampled-reverse-offsets`,r.offsets).data[0],reverseNeighbors:t.importGPUVector(`${e.id}-sampled-reverse-neighbors`,r.neighbors).data[0],reverseOverflow:t.importGPUVector(`${e.id}-sampled-reverse-overflow`,r.overflow).data[0]}:{},...e.pinned?{pinned:t.importGPUVector(`${e.id}-sampled-pinned`,e.pinned).data[0]}:{},...e.reset?{reset:t.importGPUVector(`${e.id}-sampled-reset`,e.reset).data[0]}:{}};if(i.reset&&(i.vertexCount>0&&$i(t,i),yi(t,i)),i.vertexCount!==0)for(let n=0;n<e.iterationsPerFrame;n++)Ci(t,i,n),Ii(t,i,n)}function $i(t,e){const o={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-write"},reset:{view:e.reset,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOverflow?{reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},r=e.reverseOverflow?` || reverseOverflow[${F(e.reverseOverflow)}u] != 0u`:"",i=e.pinned?` || pinned[${F(e.pinned)}u + index] != 0u`:"",n=`
${Ze(o)}
${ht(t,e.vertexCount)}
${mo(e.vertexCount,e.layout.seed)}
@compute @workgroup_size(${le})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u || reset[${F(e.reset)}u] == 0u) { return; }
  let velocityIndex = ${F(e.velocities)}u + index * 2u;
  velocities[velocityIndex] = 0.0;
  velocities[velocityIndex + 1u] = 0.0;
  if (overflow[${F(e.overflow)}u] != 0u${r}${i}) { return; }
  let positionIndex = ${F(e.positions)}u + index * 2u;
  let anchor = getCommunityAnchor(index);
  positions[positionIndex] = anchor.x;
  positions[positionIndex + 1u] = anchor.y;
}`;Ke(t,`${e.layout.id}-sampled-initialize`,n,o,e.vertexCount)}function yi(t,e){const o={reset:{view:e.reset,usage:"storage-write"}},r=`
${Ze(o)}
@compute @workgroup_size(${le})
fn main(@builtin(global_invocation_id) globalId: vec3<u32>) {
  if (globalId.x == 0u) { reset[${F(e.reset)}u] = 0u; }
}`;Ke(t,`${e.layout.id}-sampled-clear-reset`,r,o,1)}function Ci(t,e,o){const r={positions:{view:e.positions,usage:"storage-read"},velocities:{view:e.velocities,usage:"storage-read-write"},forwardOffsets:{view:e.forwardOffsets,usage:"storage-read"},forwardNeighbors:{view:e.forwardNeighbors,usage:"storage-read"},overflow:{view:e.overflow,usage:"storage-read"},...e.reverseOffsets&&e.reverseNeighbors&&e.reverseOverflow?{reverseOffsets:{view:e.reverseOffsets,usage:"storage-read"},reverseNeighbors:{view:e.reverseNeighbors,usage:"storage-read"},reverseOverflow:{view:e.reverseOverflow,usage:"storage-read"}}:{}},i=e.reverseOverflow?` || reverseOverflow[${F(e.reverseOverflow)}u] != 0u`:"",n=e.reverseOffsets&&e.reverseNeighbors?`
  let reverseFirst = min(reverseOffsets[${F(e.reverseOffsets)}u + index],
    ${e.reverseNeighbors.length}u);
  let reverseLast = min(reverseOffsets[${F(e.reverseOffsets)}u + index + 1u],
    ${e.reverseNeighbors.length}u);
  for (var slot = reverseFirst; slot < reverseLast; slot++) {
    let otherVertex = reverseNeighbors[${F(e.reverseNeighbors)}u + slot];
    if (otherVertex < ${e.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }`:"",s=`
${Ze(r)}
${ht(t,e.vertexCount)}
${mo(e.vertexCount,e.layout.seed)}
fn readPosition(vertex: u32) -> vec2<f32> {
  let offset = ${F(e.positions)}u + vertex * 2u;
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
@compute @workgroup_size(${le})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u) { return; }
  let velocityIndex = ${F(e.velocities)}u + index * 2u;
  if (overflow[${F(e.overflow)}u] != 0u${i}) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }
  let position = readPosition(index);
  let anchor = getCommunityAnchor(index);
  var force = (anchor - position) * 0.12 - ${z(e.layout.gravity)} * position;
  for (var sampleIndex = 0u; sampleIndex < ${bi}u; sampleIndex++) {
    let otherVertex = hash(index ^ (${e.layout.seed}u + sampleIndex * 0x9e3779b9u)) %
      ${e.vertexCount}u;
    if (otherVertex != index) {
      let difference = position - readPosition(otherVertex);
      force += ${z(e.layout.repulsion)} * difference /
        max(dot(difference, difference), 0.0001);
    }
  }
  let first = min(forwardOffsets[${F(e.forwardOffsets)}u + index],
    ${e.forwardNeighbors.length}u);
  let last = min(forwardOffsets[${F(e.forwardOffsets)}u + index + 1u],
    ${e.forwardNeighbors.length}u);
  var neighborDisplacement = vec2<f32>(0.0);
  var neighborCount = 0u;
  for (var slot = first; slot < last; slot++) {
    let otherVertex = forwardNeighbors[${F(e.forwardNeighbors)}u + slot];
    if (otherVertex < ${e.vertexCount}u) {
      neighborDisplacement += readPosition(otherVertex) - position;
      neighborCount++;
    }
  }
  ${n}
  force += ${z(e.layout.attraction)} * neighborDisplacement /
    max(f32(neighborCount), 1.0);
  var velocity =
    (vec2<f32>(velocities[velocityIndex], velocities[velocityIndex + 1u]) +
      force * ${z(e.layout.timeStep)}) * ${z(e.layout.damping)};
  let speed = length(velocity);
  if (speed > ${z(e.layout.maxVelocity)}) {
    velocity *= ${z(e.layout.maxVelocity)} / speed;
  }
  velocities[velocityIndex] = velocity.x;
  velocities[velocityIndex + 1u] = velocity.y;
}`;Ke(t,`${e.layout.id}-sampled-force-${o}`,s,r,e.vertexCount)}function Ii(t,e,o){const r={positions:{view:e.positions,usage:"storage-read-write"},velocities:{view:e.velocities,usage:"storage-read-write"},...e.pinned?{pinned:{view:e.pinned,usage:"storage-read"}}:{}},i=e.pinned?`
  if (pinned[${F(e.pinned)}u + index] != 0u) {
    velocities[velocityIndex] = 0.0;
    velocities[velocityIndex + 1u] = 0.0;
    return;
  }`:"",n=`
${Ze(r)}
${ht(t,e.vertexCount)}
@compute @workgroup_size(${le})
fn main(@builtin(workgroup_id) workgroupId: vec3<u32>,
        @builtin(local_invocation_index) localInvocationIndex: u32) {
  let index = getInvocationIndex(workgroupId, localInvocationIndex);
  if (index >= ${e.vertexCount}u) { return; }
  let velocityIndex = ${F(e.velocities)}u + index * 2u;
  ${i}
  let positionIndex = ${F(e.positions)}u + index * 2u;
  positions[positionIndex] += velocities[velocityIndex] * ${z(e.layout.timeStep)};
  positions[positionIndex + 1u] += velocities[velocityIndex + 1u] *
    ${z(e.layout.timeStep)};
}`;Ke(t,`${e.layout.id}-sampled-integrate-${o}`,n,r,e.vertexCount)}function Ke(t,e,o,r,i){const n=To(t,i);t.addComputePass({id:e,resources:Object.values(r).map(({view:s,usage:a})=>({buffer:s,usage:a})),compile:({device:s})=>{const a=new $o(s,{id:e,source:o,shaderLayout:{bindings:Object.keys(r).map((d,c)=>({name:d,type:"storage",group:0,location:c}))}});return{encode:({computePass:d,getBuffer:c})=>{const g={};for(const[v,h]of Object.entries(r))g[v]=c(h.view);a.setBindings(g),a.dispatch(d,n[0],n[1],n[2])},destroy:()=>a.destroy()}}})}function Ze(t){return Object.entries(t).map(([e,o],r)=>{const i=o.usage==="storage-read"?"read":"read_write",n=o.view.format==="uint32"?"u32":"f32";return`@group(0) @binding(${r}) var<storage, ${i}> ${e}: array<${n}>;`}).join(`
`)}function ht(t,e){const o=To(t,e);return`
fn getInvocationIndex(workgroupId: vec3<u32>, localInvocationIndex: u32) -> u32 {
  return ((workgroupId.z * ${o[1]}u + workgroupId.y) * ${o[0]}u +
    workgroupId.x) * ${le}u + localInvocationIndex;
}`}function mo(t,e){return`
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
}`}function To(t,e){const o=Math.max(1,Math.ceil(e/le)),r=t.device.limits.maxComputeWorkgroupsPerDimension,i=Math.min(o,r),n=Math.min(Math.ceil(o/i),r),s=Math.ceil(o/(i*n));if(s>r)throw new Error("Graph explorer sampled layout exceeds bounded GPU dispatch");return[i,n,s]}function F(t){return t.byteOffset/Uint32Array.BYTES_PER_ELEMENT}function z(t){return Number.isInteger(t)?`${t}.0`:`${t}`}const lt=2;function Vi(t,e){const o=document.createElement("section");o.setAttribute("aria-label","GPU graph explorer controls and live diagnostics"),o.setAttribute("data-gpu-graph-inspector",""),Object.assign(o.style,{position:"absolute",left:"18px",top:"76px",zIndex:"2",width:"min(324px, calc(100% - 36px))",maxHeight:"calc(100% - 94px)",overflowY:"auto",boxSizing:"border-box",padding:"16px",borderRadius:"16px",background:"linear-gradient(160deg, rgba(11, 18, 38, 0.96), rgba(8, 13, 27, 0.92))",border:"1px solid rgba(113, 161, 242, 0.24)",boxShadow:"0 18px 55px rgba(0, 0, 0, 0.34)",backdropFilter:"blur(16px)",pointerEvents:"auto",touchAction:"auto",color:"#edf4ff",font:"12px/1.48 system-ui, sans-serif"});const r=Math.max(0,W.indexOf(ct));o.innerHTML=`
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
        max="${W.length-1}" step="1"
        value="${r}" style="width:100%;margin:8px 0 0;accent-color:#76bbff" />
      <span style="display:flex;justify-content:space-between;color:#8798b2;font-size:10px">
        <span>128</span>
        <span>${W[W.length-1].toLocaleString()} vertices</span>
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
        type="range" min="0" max="8" value="${lt}"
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
    <p style="margin:4px 0 0;color:#8293ad;font-size:11px">Click a node · drag to pin · scroll to zoom</p>`,t.appendChild(o);for(const f of o.querySelectorAll("select, button"))Object.assign(f.style,{border:"1px solid rgba(136, 170, 222, 0.26)",borderRadius:"7px",background:"#121d32",color:"#e6efff",padding:"5px 7px",font:"11px system-ui, sans-serif"});const i=o.querySelector("[data-gpu-graph-size]"),n=o.querySelector("[data-gpu-graph-size-value]"),s=o.querySelector("[data-gpu-graph-size-decrease]"),a=o.querySelector("[data-gpu-graph-size-increase]"),d=o.querySelector("[data-gpu-graph-layout]"),c=o.querySelector("[data-gpu-graph-color]"),g=o.querySelector("[data-gpu-graph-node-size]"),v=o.querySelector("[data-gpu-graph-edges]"),h=o.querySelector("[data-gpu-graph-depth]"),I=o.querySelector("[data-gpu-graph-edge-count]"),V=o.querySelector("[data-gpu-graph-pause]"),m=o.querySelector("[data-gpu-graph-reset]"),S=o.querySelector("[data-gpu-graph-release]"),x=o.querySelector("[data-gpu-graph-status]"),N=o.querySelector("[data-gpu-graph-fps]"),k=o.querySelector("[data-gpu-graph-encode]"),E=o.querySelector("[data-gpu-graph-memory]"),T=o.querySelector("[data-gpu-graph-index]"),w=o.querySelector("[data-gpu-graph-pipeline]"),y=o.querySelector("[data-gpu-graph-iterations]"),Q=["pointerdown","pointermove","pointerup","mousedown","mouseup","touchstart","touchmove","touchend","keydown","keyup"],J=f=>{f.stopPropagation()};for(const f of Q)o.addEventListener(f,J);let A=null,B=null,ee=null,l=!1;const b=()=>{const f=e.getEffect();if(!f||!x)return;const p=e.getStats(),fe=f.currentSelection===null?"none":`${f.currentSelection}`,ge=f.graph.vertexCount,Ft=W.findIndex(_o=>_o===ge),ve=e.getPendingVertexCount();s&&(s.disabled=ve!==null),a&&(a.disabled=ve!==null),B===null&&ve===null?(i&&Ft>=0&&(i.value=`${Ft}`),n&&(n.textContent=ge.toLocaleString())):n&&ve!==null&&(n.textContent=ve.toLocaleString());const $t=d?.querySelector('option[value="exact"]');$t&&($t.disabled=ge>xi);const yt=d?.querySelector('option[value="spatial"]');yt&&(yt.disabled=ge>=be),v&&(v.checked=e.getEdgesVisible());const Ct=e.getEdgesVisible()?f.renderedEdgeCount:0;I&&(I.textContent=`${Ct.toLocaleString()} / ${f.graph.edgeCount.toLocaleString()}`);const xo=f.activeLayoutMode==="sampled"&&f.graph.vertexCount>=be?" · bounded analytics; convergence not sampled":"";x.textContent=e.getLoadingStatus()??`${ge.toLocaleString()} resident vertices · ${Ct.toLocaleString()} / ${f.graph.edgeCount.toLocaleString()} original edges drawn · ${f.activeLayoutMode} GPU layout · ${f.renderMode} · selected ${fe}${xo}`,N&&(N.textContent=p?.framesPerSecond?`${Math.round(p.framesPerSecond)} fps`:"warming up"),k&&(k.textContent=p?`${p.frameEncodeMilliseconds.toFixed(2)} ms`:"pending"),E&&(E.textContent=p?lo(p.residentBufferBytes+p.transientBufferBytes):"pending"),T&&(T.textContent=p?.gridCellCount?`${p.gridCellCount} cells · ${lo(p.spatialIndexBytes)}`:f.activeLayoutMode==="sampled"?"4 samples / vertex":"exact"),w&&(w.textContent=p?`${p.completedAnalysisStages}/${p.totalAnalysisStages} init · ${p.frameNodeCount} frame`:"compiling"),y&&(y.textContent=p?`P${p.pageRankIterations} · W${p.componentIterations} · L${p.communityIterations}`:"pending")},D=()=>W[Number(i?.value??r)]??ct,_=()=>{A!==null&&(clearTimeout(A),A=null);const f=B??D();B=null,(e.getPendingVertexCount()!==null||e.getEffect()?.graph.vertexCount!==f)&&e.resize(f)},C=()=>{B=D(),n&&(n.textContent=B.toLocaleString()),A!==null&&clearTimeout(A),A=setTimeout(_,140)},ae=f=>{if(!i||i.disabled)return;const p=Math.max(0,Math.min(W.length-1,Number(i.value)+f));i.value=`${p}`,C(),_()},M=f=>{if(!i||i.disabled)return;let p=Number(i.value);switch(f.key){case"ArrowRight":case"ArrowUp":p++;break;case"ArrowLeft":case"ArrowDown":p--;break;case"Home":p=0;break;case"End":p=W.length-1;break;default:return}f.preventDefault(),f.stopPropagation();const fe=Math.max(0,Math.min(W.length-1,p));i.value=`${fe}`,C(),_()},ue=f=>{if(!i||i.disabled)return;const p=i.getBoundingClientRect();if(p.width<=0)return;const fe=Math.max(0,Math.min(1,(f.clientX-p.left)/p.width));i.value=`${Math.round(fe*(W.length-1))}`,C(),A!==null&&(clearTimeout(A),A=null)},de=f=>{!i||i.disabled||f.button!==0||(f.preventDefault(),f.stopPropagation(),ee=f.pointerId,i.focus(),i.setPointerCapture(f.pointerId),ue(f))},ce=f=>{f.pointerId===ee&&(f.stopPropagation(),ue(f))},Ve=f=>{!i||f.pointerId!==ee||(f.stopPropagation(),ue(f),ee=null,i.hasPointerCapture(f.pointerId)&&i.releasePointerCapture(f.pointerId),_())},Et=()=>ae(-1),pt=()=>ae(1),Ot=()=>{const f=d?.value;(f==="auto"||f==="exact"||f==="spatial"||f==="sampled")&&e.setLayoutMode(f)},wt=()=>{const f=c?.value;(f==="community"||f==="component"||f==="degree"||f==="pagerank"||f==="distance")&&e.setColorMode(f)},St=()=>{const f=g?.value;(f==="pagerank"||f==="degree"||f==="uniform")&&e.setNodeSizeMode(f)},mt=()=>{e.setEdgesVisible(v?.checked??!0)},Tt=()=>{l=!l,V&&(V.textContent=l?"Resume":"Pause",V.setAttribute("aria-label",l?"Resume progressive GPU layout":"Pause progressive GPU layout")),e.setPaused(l)},xt=()=>{e.getEffect()?.setNeighborhoodDepth(Number(h?.value??lt)),e.redraw("GPU Graph deck neighborhood depth changed")},_t=()=>{e.getEffect()?.requestReset(),e.redraw("GPU Graph deck deterministic layout reset")},bt=()=>{e.getEffect()?.clearPins(),b(),e.redraw("GPU Graph deck pins released")};return i?.addEventListener("input",C),i?.addEventListener("change",_),i?.addEventListener("keydown",M),i?.addEventListener("pointerdown",de),i?.addEventListener("pointermove",ce),i?.addEventListener("pointerup",Ve),i?.addEventListener("pointercancel",Ve),s?.addEventListener("click",Et),a?.addEventListener("click",pt),d?.addEventListener("change",Ot),c?.addEventListener("change",wt),g?.addEventListener("change",St),v?.addEventListener("change",mt),h?.addEventListener("input",xt),V?.addEventListener("click",Tt),m?.addEventListener("click",_t),S?.addEventListener("click",bt),{update:b,destroy:()=>{A!==null&&clearTimeout(A);for(const f of Q)o.removeEventListener(f,J);i?.removeEventListener("input",C),i?.removeEventListener("change",_),i?.removeEventListener("keydown",M),i?.removeEventListener("pointerdown",de),i?.removeEventListener("pointermove",ce),i?.removeEventListener("pointerup",Ve),i?.removeEventListener("pointercancel",Ve),s?.removeEventListener("click",Et),a?.removeEventListener("click",pt),d?.removeEventListener("change",Ot),c?.removeEventListener("change",wt),g?.removeEventListener("change",St),v?.removeEventListener("change",mt),h?.removeEventListener("input",xt),V?.removeEventListener("click",Tt),m?.removeEventListener("click",_t),S?.removeEventListener("click",bt),o.remove()}}}function lo(t){return t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(2)} MB`}function Ri(){document.body.style.margin="0";const t=document.createElement("div");return Object.assign(t.style,{position:"fixed",inset:"0",overflow:"hidden",background:"#070d18"}),document.body.appendChild(t),t}function Pi(t,e={}){const{dataset:o,layoutMode:r="auto",pointMode:i,maxVisibleEdges:n=_i,...s}=e,a=o??co(ct),d=Ri();getComputedStyle(d).position==="static"&&(d.style.position="relative");let c=null,g=null,v=null,h=r,I="community",V="pagerank",m=a.vertexCount<be,S=null,x=null,N=0,k=null,E=null,T=!1,w;const y=Vi(d,{getEffect:()=>c,getStats:()=>v,getPendingVertexCount:()=>S,getLoadingStatus:()=>x,getEdgesVisible:()=>m,resize:l=>Q(l),setLayoutMode:l=>{h=l,c&&Q(c.graph.vertexCount)},setColorMode:l=>{I=l,B("GPU Graph GPU visual color encoding changed")},setNodeSizeMode:l=>{V=l,B("GPU Graph GPU node sizing changed")},setEdgesVisible:l=>{m=l,B("GPU Graph source-chunk edge visibility changed")},setPaused:l=>{T=l,c&&(c.layoutPaused=l),w?.setProps({_animate:!l}),l||w?.redraw("GPU Graph progressive GPU layout resumed")},redraw:l=>w?.redraw(l)});return w=new yo({parent:d,...Co({...s,deviceType:"webgpu"}),views:new Io({id:"gpu-graph-orthographic"}),initialViewState:{target:[0,0,0],zoom:6.8,minZoom:4,maxZoom:12},controller:{dragPan:!0,scrollZoom:{smooth:!0,speed:.02},doubleClickZoom:!0,touchZoom:!0},_animate:!0,pickAsync:"auto",layers:[],effects:[],getTooltip:l=>Ai(l,c),onClick:l=>{c?.setSelectedVertex(l.picked&&l.index>=0?l.index:null),y.update(),w.redraw("GPU Graph deck selection changed")},onDragStart:(l,b)=>{!c||!l.picked||l.index<0||(E=l.index,c.setSelectedVertex(E),c.setPinnedVertex(E,!0),fo(c,E,l),y.update(),b.stopPropagation(),w.redraw("GPU Graph vertex drag started"))},onDrag:(l,b)=>{!c||E===null||(fo(c,E,l),b.stopPropagation(),w.redraw("GPU Graph vertex dragged"))},onDragEnd:(l,b)=>{E!==null&&(E=null,y.update(),b.stopPropagation(),w.redraw("GPU Graph vertex pinned"))},onLoad:({deck:l,device:b})=>{if(b.type!=="webgpu")throw new Error("GPU Graph deck explorer requires WebGPU");g=b,A(a,l)},onFinalize:()=>{g=null,N++,k!==null&&cancelAnimationFrame(k),E=null,y.destroy(),d.remove()}}),w;function Q(l){const b=++N;S=l,x=`Preparing ${l.toLocaleString()} resident vertices…`,y.update(),J(b,()=>{let D;try{D=co(l)}catch(_){x=_ instanceof Error?_.message:"Graph generation failed",S=null,y.update();return}x=`Uploading ${l.toLocaleString()} vertices and ${D.sourceChunks.reduce((_,C)=>_+C.length,0).toLocaleString()} original edges…`,y.update(),J(b,()=>{try{A(D),x=null,S=null,y.update()}catch(_){x=_ instanceof Error?_.message:"The current adapter cannot hold this graph",S=null,y.update()}})})}function J(l,b){k!==null&&cancelAnimationFrame(k),k=requestAnimationFrame(()=>{l!==N||!g||(k=requestAnimationFrame(()=>{k=null,l===N&&g&&b()}))})}function A(l,b=w){if(!g)return;const D=c?.currentNeighborhoodDepth??lt,_=c?c.currentSelection:0;v=null,E=null,l.vertexCount>=be&&(m=!1);const C=new Si(g,l,{layoutMode:h,pointMode:i,maxVisibleEdges:n,addSampledLayoutToGraph:Fi,onStats:ae=>{v=ae,y.update()}});C.layoutPaused=T,C.setNeighborhoodDepth(D),C.setSelectedVertex(_!==null&&_<l.vertexCount?_:null),c=C,b.setProps({effects:[C],layers:ee(C)}),y.update()}function B(l){!c||!w||(w.setProps({layers:ee(c)}),y.update(),w.redraw(l))}function ee(l){const b=l.graph.sourceVertices.data.filter(M=>M.length>0).length;let D=l.renderedEdgeCount,_=b;const C=m?l.graph.sourceVertices.data.flatMap((M,ue)=>{if(M.length===0)return[];const de=l.graph.targetVertices.data[ue],ce=Math.min(M.length,Math.ceil(D/Math.max(_,1)));return D-=ce,_--,ce===0?[]:[new nt({id:`gpu-graph-edges-${ue}`,data:[],pickable:!1,positions:l.positions,sourceVertices:M.buffer instanceof $?M.buffer:M.buffer.buffer,targetVertices:de.buffer instanceof $?de.buffer:de.buffer.buffer,distances:l.distances,edgeCount:ce,opacity:l.graph.vertexCount>1024?.22:.55})]}):[],ae=new st({id:"gpu-graph-nodes",data:[],pickable:!0,autoHighlight:!0,positions:l.positions,importance:l.importance,degrees:l.degreeValues,components:l.componentLabels,communities:l.communityLabels,distances:l.distances,selectionMask:l.selectionMask,colorMode:I,sizeMode:V,pointMode:l.renderMode==="points",vertexCount:l.graph.vertexCount,opacity:1});return[...C,ae]}}function fo(t,e,o){const r=o.coordinate;!r||r.length<2||t.setVertexPosition(e,[r[0],r[1]])}function Ai(t,e){if(!t.picked||t.index<0||!e)return null;const o=e.isVertexPinned(t.index)?"pinned":"movable";return`Vertex ${t.index} · ${o}
GPU communities · PageRank · neighborhood`}Pi();
