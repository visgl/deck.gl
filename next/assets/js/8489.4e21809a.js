"use strict";(self.webpackChunkproject_website=self.webpackChunkproject_website||[]).push([["8489"],{28453(t,i,o){o.d(i,{R:()=>a,x:()=>c});var n=o(96540);let e={},r=n.createContext(e);function a(t){let i=n.useContext(r);return n.useMemo(function(){return"function"==typeof t?t(i):{...i,...t}},[i,t])}function c(t){let i;return i=t.disableParentContext?"function"==typeof t.components?t.components(e):t.components||e:a(t.components),n.createElement(r.Provider,{value:i},t.children)}},99844(t,i,o){o.d(i,{R:()=>e});var n=o(71622);let e=(0,o(45414).$6)({createExternalOverlay:t=>new n.A(t),recreateOverlayOnChange:["interleaved"],forwardViews:!0,attach:function(t,i){let o="getMap"in t?t.getMap():t;return o.hasControl(i)||o.addControl(i),()=>{o.hasControl(i)&&o.removeControl(i)}}})},67244(t,i,o){o.d(i,{Nq:()=>l,m1:()=>r,qi:()=>a,sl:()=>s,vd:()=>c});var n=o(74848),e=o(9674);function r(t){return(0,n.jsx)("deckLayer",{layer:t})}function a(t,i){return(0,n.jsx)("deckView",{view:t,children:i})}function c(t){return(0,n.jsx)("deckWidget",{widget:t})}function s(t){return(0,n.jsx)("deckEffect",{effect:(0,e.z)(t)})}function l(t){var i;return(i=function(i){return r(new t(i))}).displayName=t.layerName??t.name,i}},80432(t,i,o){o.d(i,{M:()=>r});var n=o(14090),e=o(67244);function r(t){return(0,e.m1)(new n.A(t))}},72348(t,i,o){o.d(i,{HF:()=>a,i0:()=>c,qO:()=>r,zv:()=>e});var n=o(62026);let e=4;function r(){return{color:[0,0,0],position:[0,0,0],halfAxisX:[0,0,0],halfAxisY:[0,0,0],normal:[0,0,-1],disk:0}}let a={color:"vec3<f32>",position:"vec3<f32>",halfAxisX:"vec3<f32>",halfAxisY:"vec3<f32>",normal:"vec3<f32>",disk:"i32"};function c(t,i=!1){return Array.from({length:e},(o,e)=>{let a=t[e];if(!a)return r();let c=(0,n.sC)(a.color||(i?[255,255,255]:[1,1,1]),i);return{position:a.position,halfAxisX:a.halfAxisX,halfAxisY:a.halfAxisY,normal:a.normal,disk:+("disk"===a.type),color:c.map(t=>t*(a.intensity??1e3))}})}},43329(t,i,o){o.d(i,{x:()=>c});var n=o(72348);let e=`\
precision highp int;

// #if (defined(SHADER_TYPE_FRAGMENT) && defined(LIGHTING_FRAGMENT)) || (defined(SHADER_TYPE_VERTEX) && defined(LIGHTING_VERTEX))
struct AmbientLight {
  vec3 color;
};

struct PointLight {
  vec3 color;
  vec3 position;
  vec3 attenuation; // 2nd order x:Constant-y:Linear-z:Exponential
};

struct SpotLight {
  vec3 color;
  vec3 position;
  vec3 direction;
  vec3 attenuation;
  vec2 coneCos;
};

struct DirectionalLight {
  vec3 color;
  vec3 direction;
};

struct UniformLight {
  vec3 color;
  vec3 position;
  vec3 direction;
  vec3 attenuation;
  vec2 coneCos;
};

struct AreaLightUniform {
  vec3 color; vec3 position; vec3 halfAxisX; vec3 halfAxisY; vec3 normal; int disk;
};

layout(std140) uniform lightingUniforms {
  int enabled;
  int directionalLightCount;
  int pointLightCount;
  int spotLightCount;
  vec3 ambientColor;
  UniformLight lights[5];
  int areaLightCount;
  AreaLightUniform areaLights[4];
} lighting;

PointLight lighting_getPointLight(int index) {
  UniformLight light = lighting.lights[index];
  return PointLight(light.color, light.position, light.attenuation);
}

SpotLight lighting_getSpotLight(int index) {
  UniformLight light = lighting.lights[lighting.pointLightCount + index];
  return SpotLight(light.color, light.position, light.direction, light.attenuation, light.coneCos);
}

DirectionalLight lighting_getDirectionalLight(int index) {
  UniformLight light =
    lighting.lights[lighting.pointLightCount + lighting.spotLightCount + index];
  return DirectionalLight(light.color, light.direction);
}

float getPointLightAttenuation(PointLight pointLight, float distance) {
  return pointLight.attenuation.x
       + pointLight.attenuation.y * distance
       + pointLight.attenuation.z * distance * distance;
}

float getSpotLightAttenuation(SpotLight spotLight, vec3 positionWorldspace) {
  vec3 light_direction = normalize(positionWorldspace - spotLight.position);
  float coneFactor = smoothstep(
    spotLight.coneCos.y,
    spotLight.coneCos.x,
    dot(normalize(spotLight.direction), light_direction)
  );
  float distanceAttenuation = getPointLightAttenuation(
    PointLight(spotLight.color, spotLight.position, spotLight.attenuation),
    distance(spotLight.position, positionWorldspace)
  );
  return distanceAttenuation / max(coneFactor, 0.0001);
}

// #endif
`,r=`\
// #if (defined(SHADER_TYPE_FRAGMENT) && defined(LIGHTING_FRAGMENT)) || (defined(SHADER_TYPE_VERTEX) && defined(LIGHTING_VERTEX))
const MAX_LIGHTS: i32 = 5;

struct AmbientLight {
  color: vec3<f32>,
};

struct PointLight {
  color: vec3<f32>,
  position: vec3<f32>,
  attenuation: vec3<f32>, // 2nd order x:Constant-y:Linear-z:Exponential
};

struct SpotLight {
  color: vec3<f32>,
  position: vec3<f32>,
  direction: vec3<f32>,
  attenuation: vec3<f32>,
  coneCos: vec2<f32>,
};

struct DirectionalLight {
  color: vec3<f32>,
  direction: vec3<f32>,
};

struct UniformLight {
  color: vec3<f32>,
  position: vec3<f32>,
  direction: vec3<f32>,
  attenuation: vec3<f32>,
  coneCos: vec2<f32>,
};

struct AreaLightUniform {
  color: vec3f, position: vec3f, halfAxisX: vec3f, halfAxisY: vec3f, normal: vec3f, disk: i32,
};

struct lightingUniforms {
  enabled: i32,
  directionalLightCount: i32,
  pointLightCount: i32,
  spotLightCount: i32,
  ambientColor: vec3<f32>,
  lights: array<UniformLight, 5>,
  areaLightCount: i32,
  areaLights: array<AreaLightUniform, 4>,
};

@group(2) @binding(auto) var<uniform> lighting : lightingUniforms;

fn lighting_getPointLight(index: i32) -> PointLight {
  let light = lighting.lights[index];
  return PointLight(light.color, light.position, light.attenuation);
}

fn lighting_getSpotLight(index: i32) -> SpotLight {
  let light = lighting.lights[lighting.pointLightCount + index];
  return SpotLight(light.color, light.position, light.direction, light.attenuation, light.coneCos);
}

fn lighting_getDirectionalLight(index: i32) -> DirectionalLight {
  let light = lighting.lights[lighting.pointLightCount + lighting.spotLightCount + index];
  return DirectionalLight(light.color, light.direction);
}

fn getPointLightAttenuation(pointLight: PointLight, distance: f32) -> f32 {
  return pointLight.attenuation.x
       + pointLight.attenuation.y * distance
       + pointLight.attenuation.z * distance * distance;
}

fn getSpotLightAttenuation(spotLight: SpotLight, positionWorldspace: vec3<f32>) -> f32 {
  let lightDirection = normalize(positionWorldspace - spotLight.position);
  let coneFactor = smoothstep(
    spotLight.coneCos.y,
    spotLight.coneCos.x,
    dot(normalize(spotLight.direction), lightDirection)
  );
  let distanceAttenuation = getPointLightAttenuation(
    PointLight(spotLight.color, spotLight.position, spotLight.attenuation),
    distance(spotLight.position, positionWorldspace)
  );
  return distanceAttenuation / max(coneFactor, 0.0001);
}
`;var a=o(62026);let c={props:{},uniforms:{},name:"lighting",defines:{},uniformTypes:{enabled:"i32",directionalLightCount:"i32",pointLightCount:"i32",spotLightCount:"i32",ambientColor:"vec3<f32>",lights:[{color:"vec3<f32>",position:"vec3<f32>",direction:"vec3<f32>",attenuation:"vec3<f32>",coneCos:"vec2<f32>"},5],areaLightCount:"i32",areaLights:[n.HF,n.zv]},defaultUniforms:l(),bindingLayout:[{name:"lighting",group:2}],firstBindingSlot:0,source:r,vs:e,fs:e,getUniforms:function(t,i={}){t=t?{...t}:t;let o=(t?.lights||[]).filter(t=>"rect"===t.type||"disk"===t.type);if(!t)return l();t.lights&&(t={...t,...function(t){let i={pointLights:[],spotLights:[],directionalLights:[]};for(let o of t||[])switch(o.type){case"ambient":i.ambientLight=o;break;case"directional":i.directionalLights?.push(o);break;case"point":i.pointLights?.push(o);break;case"spot":i.spotLights?.push(o)}return i}(t.lights),lights:void 0});let{useByteColors:e,ambientLight:r,pointLights:c,spotLights:h,directionalLights:f}=t||{};if(!(r||c&&c.length>0||h&&h.length>0||f&&f.length>0)&&0===o.length)return{...l(),enabled:0};let u={...l(),...function({useByteColors:t,ambientLight:i,pointLights:o=[],spotLights:n=[],directionalLights:e=[]}){let r=g(),a=0,c=0,l=0,h=0;for(let i of o){if(a>=5)break;r[a]={...r[a],color:s(i,t),position:i.position,attenuation:i.attenuation||[1,0,0]},a++,c++}for(let i of n){var f;if(a>=5)break;r[a]={...r[a],color:s(i,t),position:i.position,direction:i.direction,attenuation:i.attenuation||[1,0,0],coneCos:[Math.cos((f=i).innerConeAngle??0),Math.cos(f.outerConeAngle??Math.PI/4)]},a++,l++}for(let i of e){if(a>=5)break;r[a]={...r[a],color:s(i,t),direction:i.direction},a++,h++}return o.length+n.length+e.length>5&&console.warn("MAX_LIGHTS exceeded, truncating to 5"),{ambientColor:s(i,t),directionalLightCount:h,pointLightCount:c,spotLightCount:l,lights:r}}({useByteColors:e,ambientLight:r,pointLights:c,spotLights:h,directionalLights:f})};return u.areaLightCount=Math.min(o.length,n.zv),u.areaLights=(0,n.i0)(o,(0,a.eS)(t.useByteColors,!0)),void 0!==t.enabled&&(u.enabled=+!!t.enabled),u}};function s(t={},i){let{color:o=[0,0,0],intensity:n=1}=t;return(0,a.sC)(o,(0,a.eS)(i,!0)).map(t=>t*n)}function l(){return{enabled:1,directionalLightCount:0,pointLightCount:0,spotLightCount:0,ambientColor:[.1,.1,.1],lights:g(),areaLightCount:0,areaLights:(0,n.i0)([])}}function g(){return Array.from({length:5},()=>({color:[1,1,1],position:[1,1,2],direction:[1,1,1],attenuation:[1,0,0],coneCos:[1,0]}))}},43102(t,i,o){o.d(i,{K:()=>n});let n={name:"normalTransform",vs:`
vec3 normalTransform_direction(mat3 transform, vec3 normal) {
  mat3 cofactors = mat3(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  vec3 direction = cofactors * normal;
  return dot(transform[0], cofactors[0]) < 0.0 ? -direction : direction;
}
`,source:`
fn normalTransform_direction(transform: mat3x3f, normal: vec3f) -> vec3f {
  let cofactors = mat3x3f(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  let direction = cofactors * normal;
  return select(direction, -direction, dot(transform[0], cofactors[0]) < 0.0);
}
`}},94387(t,i,o){o.d(i,{r:()=>s,v:()=>l});var n=o(65795),e=o(83489),r=o(58486);let a=["longitude","latitude","zoom"],c={curve:1.414,speed:1.2};function s(t,i,o,c){let{startZoom:s,startCenterXY:l,uDelta:h,w0:f,u1:u,S:d,rho:p,rho2:L,r0:m}=g(t,i,c);if(u<.01){let e={longitude:0,latitude:0,zoom:0};for(let r of a){let a=t[r],c=i[r];e[r]=(0,n.Cc)(a,c,o)}return e}let v=o*d,C=Math.cosh(m)/Math.cosh(m+p*v),x=f*((Math.cosh(m)*Math.tanh(m+p*v)-Math.sinh(m))/L)/u,A=s+(0,e.J9)(1/C),b=r.hs([],h,x);r.WQ(b,b,l);let y=(0,e.iV)(b);return{longitude:y[0],latitude:y[1],zoom:A}}function l(t,i,o){let n,e={...c,...o},{screenSpeed:r,speed:a,maxDuration:s}=e,{S:l,rho:h}=g(t,i,e),f=1e3*l;return n=Number.isFinite(r)?f/(r/h):f/a,Number.isFinite(s)&&n>s?0:n}function g(t,i,o){let n=(o=Object.assign({},c,o)).curve,a=t.zoom,s=[t.longitude,t.latitude],l=(0,e.XM)(a),g=i.zoom,h=[i.longitude,i.latitude],f=(0,e.XM)(g-a),u=(0,e.Gw)(s),d=(0,e.Gw)(h),p=r.jb([],d,u),L=Math.max(t.width,t.height),m=L/f,v=r.Bw(p)*l,C=Math.max(v,.01),x=n*n,A=(m*m-L*L+x*x*C*C)/(2*L*x*C),b=(m*m-L*L-x*x*C*C)/(2*m*x*C),y=Math.log(Math.sqrt(A*A+1)-A),M=Math.log(Math.sqrt(b*b+1)-b);return{startZoom:a,startCenterXY:u,uDelta:p,w0:L,u1:v,S:(M-y)/n,rho:n,rho2:x,r0:y,r1:M}}}}]);
//# sourceMappingURL=8489.4e21809a.js.map