import{g,G as E,a as Z,l as Y,b as q,c as K,d as B,v,e as $,f as j,h as R,i as L,j as J,k as Q,m as tt,n as W}from"./gpu-scan-D-6hjfiI.js";import{k as y,l as et,m as ot}from"./deck-example-device-DCnBGn16.js";function C(t,e,i,o){if(!Number.isSafeInteger(i)||!Number.isSafeInteger(o)||i<0||o<0||i+o>e.length)throw new Error("Graph range must fit the source");const n=[],u=e instanceof E?e.chunks:[{offset:0,length:e.length,data:e}];let l=0,s=u.length;for(;l<s;){const r=Math.floor((l+s)/2);u[r].offset+u[r].length<=i?l=r+1:s=r}for(let r=l;r<u.length&&u[r].offset<i+o;r++){const{data:a,offset:h}=u[r],d=Math.max(i,h),p=Math.min(i+o,h+a.length);d<p&&n.push(d===h&&p===h+a.length?a:t.createDataView(a.buffer,{format:a.format,length:p-d,byteOffset:a.byteOffset+(d-h)*a.byteStride,byteStride:a.byteStride,rowByteLength:a.rowByteLength}))}return new E({id:`graph-range-${i}-${o}`,name:`graph-range-${i}-${o}`,stride:e instanceof E?e.stride:y(e.format).components*(y(e.format).listSize??1),format:e.format,length:o,valueLength:o*(y(e.format).listSize??1),byteStride:e.byteStride,rowByteLength:e.rowByteLength,data:n})}function M(t,e,i){if([...e,...i].some(s=>s.length>4294967295))throw new Error("Logical lengths must fit uint32 addressing");const o=e.flatMap(g),n=i.flatMap(g);for(const s of[...o,...n])if(s.buffer.graph!==t)throw new Error("Views must belong to the target graph");const u=new Set(o.map(s=>s.buffer)),l=new Map;for(const s of n){if(u.has(s.buffer))throw new Error("Outputs must use separate buffers from inputs");if(!s.length)continue;const r=l.get(s.buffer)??[];r.push(s),l.set(s.buffer,r)}for(const s of l.values()){s.sort((a,h)=>a.byteOffset-h.byteOffset);let r=0;for(const a of s){if(a.byteOffset<r)throw new Error("Writable chunks must not overlap");r=a.byteOffset+(a.length-1)*a.byteStride+a.rowByteLength}}}function S(t,e){const i=[...Object.entries(e.inputs??{}),...Object.entries(e.outputs)];for(const[,n]of i)if(Z(n).size>t.device.limits.maxStorageBufferBindingSize)throw new Error("Active chunks must fit a storage binding");const o=e.dispatch.x*e.dispatch.y*e.dispatch.z;return Y({command:"dispatch",id:e.id,workload:{commandCount:1,maximumWorkgroupCount:o,maximumInvocationCount:o*(e.workgroupSize??256)},source:e.source,workgroups:[e.dispatch.x,e.dispatch.y,e.dispatch.z],bindings:[...Object.entries(e.inputs??{}).map(([n,u])=>({name:n,buffer:u,usage:"storage-read"})),...Object.entries(e.outputs).map(([n,u])=>({name:n,buffer:u,usage:"storage-read-write"}))]})}const it=`fn getCoordinate(value: f32, minimum: f32, maximum: f32, size: u32) -> u32 {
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
}`,P=256,z=Uint32Array.BYTES_PER_ELEMENT;class nt{id;source;indices;output;wordsPerRow;constructor(e){this.id=e.id??"gpu-scatter",this.source=e.source,this.indices=e.indices,this.output=e.output;for(const o of g(this.source))F(o,`${this.id} source`);for(const o of g(this.indices))v(o,`${this.id} indices`);for(const o of g(this.output))F(o,`${this.id} output`);if(this.source.format!==this.output.format)throw new Error(`${this.id} source and output must use the same format`);if(this.source.length<this.indices.length)throw new Error(`${this.id} source must contain at least indices.length rows`);const i=new Set([...g(this.source).map(o=>o.buffer),...g(this.indices).map(o=>o.buffer)]);if(g(this.output).some(o=>i.has(o.buffer)))throw new Error(`${this.id} output must use a separate buffer`);this.wordsPerRow=this.source.rowByteLength/z}getCommandNodes(e){return H(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)}}function H(t,e,i){M(e,[t.source,t.indices],[t.output]);const o=[],n=q(e,[K(e,t.source,t.indices.length),t.indices]);for(const[u,[l,s]]of n.entries()){const r=B(t.id,s.length,P,i);let a=0;for(const[h,d]of g(t.output).entries())d.length&&o.push(S(e,{id:n.length===1&&g(t.output).length===1?t.id:`${t.id}-${u}-${h}`,inputs:{sourceWords:l,indices:s},outputs:{outputWords:d},dispatch:r,source:st({source:l,indices:s,output:d,wordsPerRow:t.wordsPerRow,outputStart:a},r)})),a+=d.length}return o}function F(t,e){if(et(t.format)||ot(t.format))throw new Error(`${e} must use a fixed-width GPU data format`);const i=y(t.format);if(t.byteStride!==i.byteLength||t.rowByteLength!==i.byteLength||t.byteOffset%z!==0||t.rowByteLength%z!==0)throw new Error(`${e} must be packed, uint32-aligned GPU data with 32-bit-word rows`)}function st(t,e){return`const INDEX_COUNT: u32 = ${t.indices.length}u;
const OUTPUT_LENGTH: u32 = ${t.output.length}u;
const WORDS_PER_ROW: u32 = ${t.wordsPerRow}u;
const SOURCE_OFFSET: u32 = ${$(t.source)}u;
const INDEX_OFFSET: u32 = ${$(t.indices)}u;
const OUTPUT_OFFSET: u32 = ${$(t.output)}u;
@group(0) @binding(0) var<storage, read> sourceWords: array<u32>;
@group(0) @binding(1) var<storage, read> indices: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputWords: array<u32>;
@compute @workgroup_size(${P})
fn main(
  @builtin(workgroup_id) workgroupId: vec3u,
  @builtin(local_invocation_index) localInvocationIndex: u32
) {
  ${j(e,P)}
  if (index >= INDEX_COUNT) { return; }
  let destinationIndex = indices[INDEX_OFFSET + index];
  if (destinationIndex < ${t.outputStart}u || destinationIndex - ${t.outputStart}u >= OUTPUT_LENGTH) { return; }

  let sourceBase = SOURCE_OFFSET + index * WORDS_PER_ROW;
  let outputBase = OUTPUT_OFFSET + (destinationIndex - ${t.outputStart}u) * WORDS_PER_ROW;
  for (var word = 0u; word < WORDS_PER_ROW; word++) {
    outputWords[outputBase + word] = sourceWords[sourceBase + word];
  }
}`}const X=256;function rt(t,e,i){M(e,[t.positions,...t.sourceIds?[t.sourceIds]:[]],[t.cellOffsets,t.objectIds,t.count,t.overflow]);const o=[],n=C(e,t.cellOffsets,0,t.cellCount),u=R(e,`${t.id}-counts`,n),l=R(e,`${t.id}-cursors`,n),s=g(t.positions),r=s.map((f,c)=>L(e,`${t.id}-ranks-${c}`,"uint32",f.length)),a=t.sourceIds?void 0:s.map((f,c)=>L(e,`${t.id}-ids-${c}`,"uint32",f.length));let h=t.firstSourceIndex;for(const[f,c]of s.entries()){if(c.length){const k=r[f],w=a?.[f],I=_(c.length,i);o.push(S(e,{id:`${t.id}-initialize-ranks-${f}`,outputs:{ranks:k,...w?{ids:w}:{}},dispatch:I,source:`
@group(0) @binding(0) var<storage, read_write> ranks: array<u32>;
${w?"@group(0) @binding(1) var<storage, read_write> ids: array<u32>;":""}
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${G(I)}
  if (index >= ${c.length}u) { return; }
  ranks[index] = 0xffffffffu;
  ${w?`ids[index] = ${h}u + index;`:""}
}`}))}h+=c.length}let d=0;for(const[f,c]of u.data.entries()){const k=l.data[f],w=_(c.length,i);o.push(S(e,{id:`${t.id}-initialize-${f}`,outputs:{cellCounts:c,cellCursors:k},dispatch:w,source:`
@group(0) @binding(0) var<storage, read_write> cellCounts: array<u32>;
@group(0) @binding(1) var<storage, read_write> cellCursors: array<u32>;
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${G(w)}
  if (index >= ${c.length}u) { return; }
  cellCounts[index] = 0u;
  cellCursors[index] = 0u;
}`}));for(const[I,b]of s.entries()){if(!b.length)continue;const D=_(b.length,i);o.push(S(e,{id:`${t.id}-count-${f}-${I}`,inputs:{positions:b},outputs:{cellCounts:c},dispatch:D,source:V(t,b,D,"@group(0) @binding(1) var<storage, read_write> cellCounts: array<atomic<u32>>;",`
  if (accepted && cellIndex >= ${d}u && cellIndex - ${d}u < ${c.length}u) {
    atomicAdd(&cellCounts[cellIndex - ${d}u], 1u);
  }`)}))}d+=c.length}o.push(...J(new Q({id:`${t.id}-scan`,input:u,output:n}),e,i));const p=u.data[u.data.length-1],x=n.data[n.data.length-1],U=C(e,t.cellOffsets,t.cellCount,1).data[0];o.push(S(e,{id:`${t.id}-finalize`,inputs:{counts:p,offsets:x},outputs:{count:t.count,overflow:t.overflow},dispatch:{x:1,y:1,z:1},workgroupSize:1,source:`
@group(0) @binding(0) var<storage, read> counts: array<u32>;
@group(0) @binding(1) var<storage, read> offsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> count: array<u32>;
@group(0) @binding(3) var<storage, read_write> overflow: array<u32>;
@compute @workgroup_size(1)
fn main() {
  let total = counts[${p.length-1}u] + offsets[${$(x)+x.length-1}u];
  count[${$(t.count)}u] = total;
  overflow[${$(t.overflow)}u] = select(0u, 1u, total > ${t.objectIds.length}u);
}`})),o.push(S(e,{id:`${t.id}-terminal`,inputs:{count:t.count},outputs:{terminal:U},dispatch:{x:1,y:1,z:1},workgroupSize:1,source:`
@group(0) @binding(0) var<storage, read> count: array<u32>;
@group(0) @binding(1) var<storage, read_write> terminal: array<u32>;
@compute @workgroup_size(1)
fn main() {
  terminal[${$(U)}u] = count[${$(t.count)}u];
}`})),d=0;for(const[f,c]of n.data.entries()){const k=l.data[f];for(const[w,I]of s.entries()){if(!I.length||!t.objectIds.length)continue;const b=_(I.length,i);o.push(S(e,{id:`${t.id}-rank-${f}-${w}`,inputs:{positions:I,cellOffsets:c},outputs:{cellCursors:k,ranks:r[w]},dispatch:b,source:V(t,I,b,`
@group(0) @binding(1) var<storage, read> cellOffsets: array<u32>;
@group(0) @binding(2) var<storage, read_write> cellCursors: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> ranks: array<u32>;`,`
  if (accepted && cellIndex >= ${d}u && cellIndex - ${d}u < ${c.length}u) {
    let cell = cellIndex - ${d}u;
    ranks[index] = cellOffsets[${$(c)}u + cell] + atomicAdd(&cellCursors[cell], 1u);
  }`)}))}d+=c.length}let N=0;for(const[f,c]of s.entries())c.length&&t.objectIds.length&&o.push(...H(new nt({id:`${t.id}-scatter-${f}`,source:t.sourceIds?C(e,t.sourceIds,N,c.length):a[f],indices:r[f],output:t.objectIds}),e,i)),N+=c.length;return o}function V(t,e,i,o,n){const u=t.gridSize[0],l=t.gridSize[1],s=t.dimension===3?t.gridSize[2]:1,r=t.dimension,a=t.dimension===3?`let z = positions[POSITIONS_OFFSET + index * 3u + 2u];
    let finiteZ = z == z && abs(z) <= 3.402823466e+38;
    let inZ = z >= ${m(t.bounds[2])} && z <= ${m(t.bounds[5])};`:`let finiteZ = true;
    let inZ = true;`,h=t.dimension===3?`let layer = getCoordinate(z, ${m(t.bounds[2])}, ${m(t.bounds[5])}, DEPTH);`:"let layer = 0u;";return`
const ELEMENT_COUNT: u32 = ${e.length}u;
const POSITIONS_OFFSET: u32 = ${$(e)}u;
const WIDTH: u32 = ${u}u;
const HEIGHT: u32 = ${l}u;
const DEPTH: u32 = ${s}u;
@group(0) @binding(0) var<storage, read> positions: array<f32>;
${o}

${it}

@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${G(i)}
  var accepted = false;
  var cellIndex = 0u;
  if (index < ELEMENT_COUNT) {
    let x = positions[POSITIONS_OFFSET + index * ${t.dimension}u];
    let y = positions[POSITIONS_OFFSET + index * ${t.dimension}u + 1u];
    ${a}
    let finiteXY = x == x && y == y && abs(x) <= 3.402823466e+38 && abs(y) <= 3.402823466e+38;
    let inX = x >= ${m(t.bounds[0])} && x <= ${m(t.bounds[r])};
    let inY = y >= ${m(t.bounds[1])} && y <= ${m(t.bounds[r+1])};
    if (finiteXY && finiteZ && inX && inY && inZ) {
      accepted = true;
      let column = getCoordinate(x, ${m(t.bounds[0])}, ${m(t.bounds[r])}, WIDTH);
      let row = getCoordinate(y, ${m(t.bounds[1])}, ${m(t.bounds[r+1])}, HEIGHT);
      ${h}
      cellIndex = (layer * HEIGHT + row) * WIDTH + column;
    }
  }
  ${n}
}`}function _(t,e){return B("GPUGridIndex",t,X,e)}function G(t){return j(t,X)}function m(t){const e=`${Math.fround(t)}`;return e.includes(".")||e.includes("e")?e:`${e}.0`}const T=4294967295;class ft{id;positions;sourceIds;firstSourceIndex;gridSize;bounds;cellOffsets;objectIds;count;overflow;dimension;cellCount;updatePolicy="rebuild";constructor(e){this.id=e.id??"gpu-grid-index",this.positions=e.positions,this.sourceIds=e.sourceIds,this.firstSourceIndex=e.firstSourceIndex??0,this.gridSize=e.gridSize,this.bounds=e.bounds,this.cellOffsets=e.cellOffsets,this.objectIds=e.objectIds,this.count=e.count,this.overflow=e.overflow,this.dimension=this.positions.format==="float32x2"?2:3;const i=this.dimension===2?"float32x2":"float32x3";for(const o of A(this.positions))tt(o,[i],`${this.id} positions`);if(this.gridSize.length!==this.dimension||this.bounds.length!==this.dimension*2)throw new Error(`${this.id} positions, gridSize, and bounds must have matching dimensions`);if(this.gridSize.some(o=>!Number.isSafeInteger(o)||o<=0))throw new Error(`${this.id} gridSize must contain positive integers`);if(this.cellCount=this.gridSize.reduce((o,n)=>o*n,1),!Number.isSafeInteger(this.cellCount)||this.cellCount>=T)throw new Error(`${this.id} cell count must fit in uint32`);if(!this.bounds.every(Number.isFinite)||Array.from({length:this.dimension},(o,n)=>n).some(o=>this.bounds[o]>this.bounds[o+this.dimension]))throw new Error(`${this.id} bounds must contain finite ordered minima and maxima`);for(const o of O(this.cellOffsets))v(o,`${this.id} cellOffsets`);for(const o of O(this.objectIds))v(o,`${this.id} objectIds`);if(v(this.count,`${this.id} count`),v(this.overflow,`${this.id} overflow`),this.cellOffsets.length!==this.cellCount+1)throw new Error(`${this.id} cellOffsets.length must equal cellCount + 1`);if(this.count.length<1||this.overflow.length<1)throw new Error(`${this.id} count and overflow must each contain one uint32 row`);if(this.positions.length>T)throw new Error(`${this.id} position count must fit in uint32`);if(!Number.isSafeInteger(this.firstSourceIndex)||this.firstSourceIndex<0||this.firstSourceIndex+this.positions.length>T+1)throw new Error(`${this.id} generated source IDs must fit in uint32`);if(this.sourceIds&&e.firstSourceIndex!==void 0)throw new Error(`${this.id} sourceIds and firstSourceIndex are mutually exclusive`);ut(this.id,this.positions,this.sourceIds),at(this.id,this.positions,this.sourceIds,this.objectIds)}getCommandNodes(e){const i=[];return i.push(...rt(this,e,e.device.limits.maxComputeWorkgroupsPerDimension)),i}}function ut(t,e,i){if(i){for(const o of O(i))v(o,`${t} sourceIds`);if(e.length!==i.length)throw new Error(`${t} sourceIds.length must equal positions.length`)}}function at(t,e,i,o){for(const n of A(e))if(O(o).some(u=>W(n,u)))throw new Error(`${t} positions and objectIds must not overlap`);for(const n of O(i))if(O(o).some(u=>W(n,u)))throw new Error(`${t} sourceIds and objectIds must not overlap`)}function A(t){return t instanceof E?t.data:[t]}function O(t){return t?t instanceof E?t.data:[t]:[]}export{it as G,ft as a,rt as g};
