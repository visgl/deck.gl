import{C as e,S as t,a as n,f as r,g as i,h as a,i as o,m as s,n as c,o as l,p as u,s as d,t as f,v as p,x as m,y as h}from"./gpu-scan-D3Vxhyn_.js";import{_ as g,b as _,y as v}from"./expression-ByqPCrBS.js";function y(t,n,r,i){if(!Number.isSafeInteger(r)||!Number.isSafeInteger(i)||r<0||i<0||r+i>n.length)throw Error(`Graph range must fit the source`);let a=[],o=n instanceof e?n.chunks:[{offset:0,length:n.length,data:n}],s=0,c=o.length;for(;s<c;){let e=Math.floor((s+c)/2);o[e].offset+o[e].length<=r?s=e+1:c=e}for(let e=s;e<o.length&&o[e].offset<r+i;e++){let{data:n,offset:s}=o[e],c=Math.max(r,s),l=Math.min(r+i,s+n.length);c<l&&a.push(c===s&&l===s+n.length?n:t.createDataView(n.buffer,{format:n.format,length:l-c,byteOffset:n.byteOffset+(c-s)*n.byteStride,byteStride:n.byteStride,rowByteLength:n.rowByteLength}))}return new e({id:`graph-range-${r}-${i}`,name:`graph-range-${r}-${i}`,stride:n instanceof e?n.stride:g(n.format).components*(g(n.format).listSize??1),format:n.format,length:i,valueLength:i*(g(n.format).listSize??1),byteStride:n.byteStride,rowByteLength:n.rowByteLength,data:a})}function b(e,t,n){if([...t,...n].some(e=>e.length>0xffffffff))throw Error(`Logical lengths must fit uint32 addressing`);let r=t.flatMap(d),i=n.flatMap(d);for(let t of[...r,...i])if(t.buffer.graph!==e)throw Error(`Views must belong to the target graph`);let a=new Set(r.map(e=>e.buffer)),o=new Map;for(let e of i){if(a.has(e.buffer))throw Error(`Outputs must use separate buffers from inputs`);if(!e.length)continue;let t=o.get(e.buffer)??[];t.push(e),o.set(e.buffer,t)}for(let e of o.values()){e.sort((e,t)=>e.byteOffset-t.byteOffset);let t=0;for(let n of e){if(n.byteOffset<t)throw Error(`Writable chunks must not overlap`);t=n.byteOffset+(n.length-1)*n.byteStride+n.rowByteLength}}}function x(e,t){let n=[...Object.entries(t.inputs??{}),...Object.entries(t.outputs)];for(let[,t]of n)if(p(t).size>e.device.limits.maxStorageBufferBindingSize)throw Error(`Active chunks must fit a storage binding`);let i=t.dispatch.x*t.dispatch.y*t.dispatch.z;return r({command:`dispatch`,id:t.id,workload:{commandCount:1,maximumWorkgroupCount:i,maximumInvocationCount:i*(t.workgroupSize??256)},source:t.source,workgroups:[t.dispatch.x,t.dispatch.y,t.dispatch.z],bindings:[...Object.entries(t.inputs??{}).map(([e,t])=>({name:e,buffer:t,usage:`storage-read`})),...Object.entries(t.outputs).map(([e,t])=>({name:e,buffer:t,usage:`storage-read-write`}))]})}var S=`fn getCoordinate(value: f32, minimum: f32, maximum: f32, size: u32) -> u32 {
  if (maximum == minimum || value <= minimum) { return 0u; }
  if (value >= maximum) { return size - 1u; }
  if (minimum < 0.0 && maximum > 3.402823466e+38 + minimum) {
    let scale = max(abs(minimum), abs(maximum));
    let scaledValue = value / scale;
    let scaledMinimum = minimum / scale;
    let scaledMaximum = maximum / scale;
    return min(
      u32((scaledValue - scaledMinimum) / (scaledMaximum - scaledMinimum) * f32(size)),
      size - 1u
    );
  }
  return min(u32((value - minimum) / (maximum - minimum) * f32(size)), size - 1u);
}`,C=256,w=Uint32Array.BYTES_PER_ELEMENT,T=class{id;source;indices;output;wordsPerRow;constructor(e){this.id=e.id??`gpu-scatter`,this.source=e.source,this.indices=e.indices,this.output=e.output;for(let e of d(this.source))D(e,`${this.id} source`);for(let e of d(this.indices))m(e,`${this.id} indices`);for(let e of d(this.output))D(e,`${this.id} output`);if(this.source.format!==this.output.format)throw Error(`${this.id} source and output must use the same format`);if(this.source.length<this.indices.length)throw Error(`${this.id} source must contain at least indices.length rows`);let t=new Set([...d(this.source).map(e=>e.buffer),...d(this.indices).map(e=>e.buffer)]);if(d(this.output).some(e=>t.has(e.buffer)))throw Error(`${this.id} output must use a separate buffer`);this.wordsPerRow=this.source.rowByteLength/w}getCommandNodes(e){return E(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}};function E(e,t,n){b(t,[e.source,e.indices],[e.output]);let r=[],a=l(t,[i(t,e.source,e.indices.length),e.indices]);for(let[i,[s,c]]of a.entries()){let l=o(e.id,c.length,C,n),u=0;for(let[n,o]of d(e.output).entries())o.length&&r.push(x(t,{id:a.length===1&&d(e.output).length===1?e.id:`${e.id}-${i}-${n}`,inputs:{sourceWords:s,indices:c},outputs:{outputWords:o},dispatch:l,source:O({source:s,indices:c,output:o,wordsPerRow:e.wordsPerRow,outputStart:u},l)})),u+=o.length}return r}function D(e,t){if(_(e.format)||v(e.format))throw Error(`${t} must use a fixed-width GPU data format`);let n=g(e.format);if(e.byteStride!==n.byteLength||e.rowByteLength!==n.byteLength||e.byteOffset%w!==0||e.rowByteLength%w!==0)throw Error(`${t} must be packed, uint32-aligned GPU data with 32-bit-word rows`)}function O(e,t){return`const INDEX_COUNT: u32 = ${e.indices.length}u;
const OUTPUT_LENGTH: u32 = ${e.output.length}u;
const WORDS_PER_ROW: u32 = ${e.wordsPerRow}u;
const SOURCE_OFFSET: u32 = ${h(e.source)}u;
const INDEX_OFFSET: u32 = ${h(e.indices)}u;
const OUTPUT_OFFSET: u32 = ${h(e.output)}u;
@group(0) @binding(0) var<storage, read> sourceWords: array<u32>;
@group(0) @binding(1) var<storage, read> indices: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputWords: array<u32>;
@compute @workgroup_size(${C})
fn main(
  @builtin(workgroup_id) workgroupId: vec3u,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${n(t,C)}
  if (index >= INDEX_COUNT) { return; }
  let destinationIndex = indices[INDEX_OFFSET + index];
  if (destinationIndex < ${e.outputStart}u || destinationIndex - ${e.outputStart}u >= OUTPUT_LENGTH) { return; }

  let sourceBase = SOURCE_OFFSET + index * WORDS_PER_ROW;
  let outputBase = OUTPUT_OFFSET + (destinationIndex - ${e.outputStart}u) * WORDS_PER_ROW;
  for (var word = 0u; word < WORDS_PER_ROW; word++) {
    outputWords[outputBase + word] = sourceWords[sourceBase + word];
  }
}`}var k=256;function A(e,t,n){b(t,[e.positions,...e.sourceIds?[e.sourceIds]:[]],[e.cellOffsets,e.objectIds,e.count,e.overflow]);let r=[],i=y(t,e.cellOffsets,0,e.cellCount),a=u(t,`${e.id}-counts`,i),o=u(t,`${e.id}-cursors`,i),l=d(e.positions),p=l.map((n,r)=>s(t,`${e.id}-ranks-${r}`,`uint32`,n.length)),m=e.sourceIds?void 0:l.map((n,r)=>s(t,`${e.id}-ids-${r}`,`uint32`,n.length)),g=e.firstSourceIndex;for(let[i,a]of l.entries()){if(a.length){let o=p[i],s=m?.[i],c=M(a.length,n);r.push(x(t,{id:`${e.id}-initialize-ranks-${i}`,outputs:{ranks:o,...s?{ids:s}:{}},dispatch:c,source:`
@group(0) @binding(0) var<storage, read_write> ranks: array<u32>;
${s?`@group(0) @binding(1) var<storage, read_write> ids: array<u32>;`:``}
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${N(c)}
  if (index >= ${a.length}u) { return; }
  ranks[index] = 0xffffffffu;
  ${s?`ids[index] = ${g}u + index;`:``}
}`}))}g+=a.length}let _=0;for(let[i,s]of a.data.entries()){let a=o.data[i],c=M(s.length,n);r.push(x(t,{id:`${e.id}-initialize-${i}`,outputs:{cellCounts:s,cellCursors:a},dispatch:c,source:`
@group(0) @binding(0) var<storage, read_write> cellCounts: array<u32>;
@group(0) @binding(1) var<storage, read_write> cellCursors: array<u32>;
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${N(c)}
  if (index >= ${s.length}u) { return; }
  cellCounts[index] = 0u;
  cellCursors[index] = 0u;
}`}));for(let[a,o]of l.entries()){if(!o.length)continue;let c=M(o.length,n);r.push(x(t,{id:`${e.id}-count-${i}-${a}`,inputs:{positions:o},outputs:{cellCounts:s},dispatch:c,source:j(e,o,c,`@group(0) @binding(1) var<storage, read_write> cellCounts: array<atomic<u32>>;`,`
  if (accepted && cellIndex >= ${_}u && cellIndex - ${_}u < ${s.length}u) {
    atomicAdd(&cellCounts[cellIndex - ${_}u], 1u);
  }`)}))}_+=s.length}r.push(...c(new f({id:`${e.id}-scan`,input:a,output:i}),t,n));let v=a.data[a.data.length-1],S=i.data[i.data.length-1],C=y(t,e.cellOffsets,e.cellCount,1).data[0];r.push(x(t,{id:`${e.id}-finalize`,inputs:{counts:v,offsets:S},outputs:{count:e.count,overflow:e.overflow},dispatch:{x:1,y:1,z:1},workgroupSize:1,source:`
@group(0) @binding(0) var<storage, read> counts: array<u32>;
@group(0) @binding(1) var<storage, read> offsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> count: array<u32>;
@group(0) @binding(3) var<storage, read_write> overflow: array<u32>;
@compute @workgroup_size(1)
fn main() {
  let total = counts[${v.length-1}u] + offsets[${h(S)+S.length-1}u];
  count[${h(e.count)}u] = total;
  overflow[${h(e.overflow)}u] = select(0u, 1u, total > ${e.objectIds.length}u);
}`})),r.push(x(t,{id:`${e.id}-terminal`,inputs:{count:e.count},outputs:{terminal:C},dispatch:{x:1,y:1,z:1},workgroupSize:1,source:`
@group(0) @binding(0) var<storage, read> count: array<u32>;
@group(0) @binding(1) var<storage, read_write> terminal: array<u32>;
@compute @workgroup_size(1)
fn main() {
  terminal[${h(C)}u] = count[${h(e.count)}u];
}`})),_=0;for(let[a,s]of i.data.entries()){let i=o.data[a];for(let[o,c]of l.entries()){if(!c.length||!e.objectIds.length)continue;let l=M(c.length,n);r.push(x(t,{id:`${e.id}-rank-${a}-${o}`,inputs:{positions:c,cellOffsets:s},outputs:{cellCursors:i,ranks:p[o]},dispatch:l,source:j(e,c,l,`
@group(0) @binding(1) var<storage, read> cellOffsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> cellCursors: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> ranks: array<u32>;`,`
  if (accepted && cellIndex >= ${_}u && cellIndex - ${_}u < ${s.length}u) {
    let cell = cellIndex - ${_}u;
    ranks[index] = cellOffsets[${h(s)}u + cell] + atomicAdd(&cellCursors[cell], 1u);
  }`)}))}_+=s.length}let w=0;for(let[i,a]of l.entries())a.length&&e.objectIds.length&&r.push(...E(new T({id:`${e.id}-scatter-${i}`,source:e.sourceIds?y(t,e.sourceIds,w,a.length):m[i],indices:p[i],output:e.objectIds}),t,n)),w+=a.length;return r}function j(e,t,n,r,i){let a=e.gridSize[0],o=e.gridSize[1],s=e.dimension===3?e.gridSize[2]:1,c=e.dimension,l=e.dimension===3?`let z = positions[POSITIONS_OFFSET + index * 3u + 2u];
    let finiteZ = z == z && abs(z) <= 3.402823466e+38;
    let inZ = z >= ${P(e.bounds[2])} && z <= ${P(e.bounds[5])};`:`let finiteZ = true;
    let inZ = true;`,u=e.dimension===3?`let layer = getCoordinate(z, ${P(e.bounds[2])}, ${P(e.bounds[5])}, DEPTH);`:`let layer = 0u;`;return`
const ELEMENT_COUNT: u32 = ${t.length}u;
const POSITIONS_OFFSET: u32 = ${h(t)}u;
const WIDTH: u32 = ${a}u;
const HEIGHT: u32 = ${o}u;
const DEPTH: u32 = ${s}u;
@group(0) @binding(0) var<storage, read> positions: array<f32>;
${r}

${S}

@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${N(n)}
  var accepted = false;
  var cellIndex = 0u;
  if (index < ELEMENT_COUNT) {
    let x = positions[POSITIONS_OFFSET + index * ${e.dimension}u];
    let y = positions[POSITIONS_OFFSET + index * ${e.dimension}u + 1u];
    ${l}
    let finiteXY = x == x && y == y && abs(x) <= 3.402823466e+38 && abs(y) <= 3.402823466e+38;
    let inX = x >= ${P(e.bounds[0])} && x <= ${P(e.bounds[c])};
    let inY = y >= ${P(e.bounds[1])} && y <= ${P(e.bounds[c+1])};
    if (finiteXY && finiteZ && inX && inY && inZ) {
      accepted = true;
      let column = getCoordinate(x, ${P(e.bounds[0])}, ${P(e.bounds[c])}, WIDTH);
      let row = getCoordinate(y, ${P(e.bounds[1])}, ${P(e.bounds[c+1])}, HEIGHT);
      ${u}
      cellIndex = (layer * HEIGHT + row) * WIDTH + column;
    }
  }
  ${i}
}`}function M(e,t){return o(`GPUGridIndex`,e,k,t)}function N(e){return n(e,k)}function P(e){let t=`${Math.fround(e)}`;return t.includes(`.`)||t.includes(`e`)?t:`${t}.0`}var F=0xffffffff,I=class{id;positions;sourceIds;firstSourceIndex;gridSize;bounds;cellOffsets;objectIds;count;overflow;dimension;cellCount;updatePolicy=`rebuild`;constructor(e){this.id=e.id??`gpu-grid-index`,this.positions=e.positions,this.sourceIds=e.sourceIds,this.firstSourceIndex=e.firstSourceIndex??0,this.gridSize=e.gridSize,this.bounds=e.bounds,this.cellOffsets=e.cellOffsets,this.objectIds=e.objectIds,this.count=e.count,this.overflow=e.overflow,this.dimension=this.positions.format===`float32x2`?2:3;let n=this.dimension===2?`float32x2`:`float32x3`;for(let e of z(this.positions))t(e,[n],`${this.id} positions`);if(this.gridSize.length!==this.dimension||this.bounds.length!==this.dimension*2)throw Error(`${this.id} positions, gridSize, and bounds must have matching dimensions`);if(this.gridSize.some(e=>!Number.isSafeInteger(e)||e<=0))throw Error(`${this.id} gridSize must contain positive integers`);if(this.cellCount=this.gridSize.reduce((e,t)=>e*t,1),!Number.isSafeInteger(this.cellCount)||this.cellCount>=F)throw Error(`${this.id} cell count must fit in uint32`);if(!this.bounds.every(Number.isFinite)||Array.from({length:this.dimension},(e,t)=>t).some(e=>this.bounds[e]>this.bounds[e+this.dimension]))throw Error(`${this.id} bounds must contain finite ordered minima and maxima`);for(let e of B(this.cellOffsets))m(e,`${this.id} cellOffsets`);for(let e of B(this.objectIds))m(e,`${this.id} objectIds`);if(m(this.count,`${this.id} count`),m(this.overflow,`${this.id} overflow`),this.cellOffsets.length!==this.cellCount+1)throw Error(`${this.id} cellOffsets.length must equal cellCount + 1`);if(this.count.length<1||this.overflow.length<1)throw Error(`${this.id} count and overflow must each contain one uint32 row`);if(this.positions.length>F)throw Error(`${this.id} position count must fit in uint32`);if(!Number.isSafeInteger(this.firstSourceIndex)||this.firstSourceIndex<0||this.firstSourceIndex+this.positions.length>4294967296)throw Error(`${this.id} generated source IDs must fit in uint32`);if(this.sourceIds&&e.firstSourceIndex!==void 0)throw Error(`${this.id} sourceIds and firstSourceIndex are mutually exclusive`);L(this.id,this.positions,this.sourceIds),R(this.id,this.positions,this.sourceIds,this.objectIds)}getCommandNodes(e){let t=[];return t.push(...A(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)),t}};function L(e,t,n){if(n){for(let t of B(n))m(t,`${e} sourceIds`);if(t.length!==n.length)throw Error(`${e} sourceIds.length must equal positions.length`)}}function R(e,t,n,r){for(let n of z(t))if(B(r).some(e=>a(n,e)))throw Error(`${e} positions and objectIds must not overlap`);for(let t of B(n))if(B(r).some(e=>a(t,e)))throw Error(`${e} sourceIds and objectIds must not overlap`)}function z(t){return t instanceof e?t.data:[t]}function B(t){return t?t instanceof e?t.data:[t]:[]}export{A as n,S as r,I as t};