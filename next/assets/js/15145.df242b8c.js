"use strict";(self.webpackChunkproject_website=self.webpackChunkproject_website||[]).push([["15145"],{54869(t,i,e){e.d(i,{aH:()=>c}),"function"==typeof SuppressedError&&SuppressedError;var o,r,n,s,a,h=(s=r?o:(r=1,o=function t(i,e){if(i===e)return!0;if(i&&e&&"object"==typeof i&&"object"==typeof e){if(i.constructor!==e.constructor)return!1;if(Array.isArray(i)){if((o=i.length)!=e.length)return!1;for(r=o;0!=r--;)if(!t(i[r],e[r]))return!1;return!0}if(i.constructor===RegExp)return i.source===e.source&&i.flags===e.flags;if(i.valueOf!==Object.prototype.valueOf)return i.valueOf()===e.valueOf();if(i.toString!==Object.prototype.toString)return i.toString()===e.toString();if((o=(n=Object.keys(i)).length)!==Object.keys(e).length)return!1;for(r=o;0!=r--;)if(!Object.prototype.hasOwnProperty.call(e,n[r]))return!1;for(r=o;0!=r--;){var o,r,n,s=n[r];if(!t(i[s],e[s]))return!1}return!0}return i!=i&&e!=e}))&&s.__esModule&&Object.prototype.hasOwnProperty.call(s,"default")?s.default:s;let l="__googleMapsScriptId";(a=n||(n={}))[a.INITIALIZED=0]="INITIALIZED",a[a.LOADING=1]="LOADING",a[a.SUCCESS=2]="SUCCESS",a[a.FAILURE=3]="FAILURE";class c{constructor({apiKey:t,authReferrerPolicy:i,channel:e,client:o,id:r=l,language:n,libraries:s=[],mapIds:a,nonce:g,region:u,retries:f=3,url:d="https://maps.googleapis.com/maps/api/js",version:p}){if(this.callbacks=[],this.done=!1,this.loading=!1,this.errors=[],this.apiKey=t,this.authReferrerPolicy=i,this.channel=e,this.client=o,this.id=r||l,this.language=n,this.libraries=s,this.mapIds=a,this.nonce=g,this.region=u,this.retries=f,this.url=d,this.version=p,c.instance){if(!h(this.options,c.instance.options))throw Error(`Loader must not be called again with different options. ${JSON.stringify(this.options)} !== ${JSON.stringify(c.instance.options)}`);return c.instance}c.instance=this}get options(){return{version:this.version,apiKey:this.apiKey,channel:this.channel,client:this.client,id:this.id,libraries:this.libraries,language:this.language,region:this.region,mapIds:this.mapIds,nonce:this.nonce,url:this.url,authReferrerPolicy:this.authReferrerPolicy}}get status(){return this.errors.length?n.FAILURE:this.done?n.SUCCESS:this.loading?n.LOADING:n.INITIALIZED}get failed(){return this.done&&!this.loading&&this.errors.length>=this.retries+1}createUrl(){let t=this.url;return t+="?callback=__googleMapsCallback&loading=async",this.apiKey&&(t+=`&key=${this.apiKey}`),this.channel&&(t+=`&channel=${this.channel}`),this.client&&(t+=`&client=${this.client}`),this.libraries.length>0&&(t+=`&libraries=${this.libraries.join(",")}`),this.language&&(t+=`&language=${this.language}`),this.region&&(t+=`&region=${this.region}`),this.version&&(t+=`&v=${this.version}`),this.mapIds&&(t+=`&map_ids=${this.mapIds.join(",")}`),this.authReferrerPolicy&&(t+=`&auth_referrer_policy=${this.authReferrerPolicy}`),t}deleteScript(){let t=document.getElementById(this.id);t&&t.remove()}load(){return this.loadPromise()}loadPromise(){return new Promise((t,i)=>{this.loadCallback(e=>{e?i(e.error):t(window.google)})})}importLibrary(t){return this.execute(),google.maps.importLibrary(t)}loadCallback(t){this.callbacks.push(t),this.execute()}setScript(){var t,i;let e,o,r,n,s,a,h,l,c,g,u;if(document.getElementById(this.id))return void this.callback();let f={key:this.apiKey,channel:this.channel,client:this.client,libraries:this.libraries.length&&this.libraries,v:this.version,mapIds:this.mapIds,language:this.language,region:this.region,authReferrerPolicy:this.authReferrerPolicy};Object.keys(f).forEach(t=>!f[t]&&delete f[t]),(null==(i=null==(t=null==window?void 0:window.google)?void 0:t.maps)?void 0:i.importLibrary)||(n="google",s="importLibrary",a=document,l=(h=(h=window)[n]||(h[n]={})).maps||(h.maps={}),c=new Set,g=new URLSearchParams,u=()=>e||(e=new Promise((t,i)=>{var s,h,u,d;return s=this,h=void 0,u=void 0,d=function*(){var s;for(r in yield o=a.createElement("script"),o.id=this.id,g.set("libraries",[...c]+""),f)g.set(r.replace(/[A-Z]/g,t=>"_"+t[0].toLowerCase()),f[r]);g.set("callback",n+".maps.__ib__"),o.src=this.url+"?"+g,l.__ib__=t,o.onerror=()=>e=i(Error("The Google Maps JavaScript API could not load.")),o.nonce=this.nonce||(null==(s=a.querySelector("script[nonce]"))?void 0:s.nonce)||"",a.head.append(o)},new(u||(u=Promise))(function(t,i){function e(t){try{r(d.next(t))}catch(t){i(t)}}function o(t){try{r(d.throw(t))}catch(t){i(t)}}function r(i){var r;i.done?t(i.value):((r=i.value)instanceof u?r:new u(function(t){t(r)})).then(e,o)}r((d=d.apply(s,h||[])).next())})})),l[s]?console.warn("The Google Maps JavaScript API only loads once. Ignoring:",f):l[s]=(t,...i)=>c.add(t)&&u().then(()=>l[s](t,...i)));let d=this.libraries.map(t=>this.importLibrary(t));d.length||d.push(this.importLibrary("core")),Promise.all(d).then(()=>this.callback(),t=>{let i=new ErrorEvent("error",{error:t});this.loadErrorCallback(i)})}reset(){this.deleteScript(),this.done=!1,this.loading=!1,this.errors=[],this.onerrorEvent=null}resetIfRetryingFailed(){this.failed&&this.reset()}loadErrorCallback(t){if(this.errors.push(t),this.errors.length<=this.retries){let t=this.errors.length*Math.pow(2,this.errors.length);console.error(`Failed to load Google Maps script, retrying in ${t} ms.`),setTimeout(()=>{this.deleteScript(),this.setScript()},t)}else this.onerrorEvent=t,this.callback()}callback(){this.done=!0,this.loading=!1,this.callbacks.forEach(t=>{t(this.onerrorEvent)}),this.callbacks=[]}execute(){if(this.resetIfRetryingFailed(),!this.loading)if(this.done)this.callback();else{if(window.google&&window.google.maps&&window.google.maps.version){console.warn("Google Maps already loaded outside @googlemaps/js-api-loader. This may result in undesirable behavior as options and script parameters may not match."),this.callback();return}this.loading=!0,this.setScript()}}}},28453(t,i,e){e.d(i,{R:()=>s,x:()=>a});var o=e(96540);let r={},n=o.createContext(r);function s(t){let i=o.useContext(n);return o.useMemo(function(){return"function"==typeof t?t(i):{...i,...t}},[i,t])}function a(t){let i;return i=t.disableParentContext?"function"==typeof t.components?t.components(r):t.components||r:s(t.components),o.createElement(n.Provider,{value:i},t.children)}},72348(t,i,e){e.d(i,{HF:()=>s,i0:()=>a,qO:()=>n,zv:()=>r});var o=e(62026);let r=4;function n(){return{color:[0,0,0],position:[0,0,0],halfAxisX:[0,0,0],halfAxisY:[0,0,0],normal:[0,0,-1],disk:0}}let s={color:"vec3<f32>",position:"vec3<f32>",halfAxisX:"vec3<f32>",halfAxisY:"vec3<f32>",normal:"vec3<f32>",disk:"i32"};function a(t,i=!1){return Array.from({length:r},(e,r)=>{let s=t[r];if(!s)return n();let a=(0,o.sC)(s.color||(i?[255,255,255]:[1,1,1]),i);return{position:s.position,halfAxisX:s.halfAxisX,halfAxisY:s.halfAxisY,normal:s.normal,disk:+("disk"===s.type),color:a.map(t=>t*(s.intensity??1e3))}})}},43329(t,i,e){e.d(i,{x:()=>a});var o=e(72348);let r=`\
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
`,n=`\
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
`;var s=e(62026);let a={props:{},uniforms:{},name:"lighting",defines:{},uniformTypes:{enabled:"i32",directionalLightCount:"i32",pointLightCount:"i32",spotLightCount:"i32",ambientColor:"vec3<f32>",lights:[{color:"vec3<f32>",position:"vec3<f32>",direction:"vec3<f32>",attenuation:"vec3<f32>",coneCos:"vec2<f32>"},5],areaLightCount:"i32",areaLights:[o.HF,o.zv]},defaultUniforms:l(),bindingLayout:[{name:"lighting",group:2}],firstBindingSlot:0,source:n,vs:r,fs:r,getUniforms:function(t,i={}){t=t?{...t}:t;let e=(t?.lights||[]).filter(t=>"rect"===t.type||"disk"===t.type);if(!t)return l();t.lights&&(t={...t,...function(t){let i={pointLights:[],spotLights:[],directionalLights:[]};for(let e of t||[])switch(e.type){case"ambient":i.ambientLight=e;break;case"directional":i.directionalLights?.push(e);break;case"point":i.pointLights?.push(e);break;case"spot":i.spotLights?.push(e)}return i}(t.lights),lights:void 0});let{useByteColors:r,ambientLight:n,pointLights:a,spotLights:g,directionalLights:u}=t||{};if(!(n||a&&a.length>0||g&&g.length>0||u&&u.length>0)&&0===e.length)return{...l(),enabled:0};let f={...l(),...function({useByteColors:t,ambientLight:i,pointLights:e=[],spotLights:o=[],directionalLights:r=[]}){let n=c(),s=0,a=0,l=0,g=0;for(let i of e){if(s>=5)break;n[s]={...n[s],color:h(i,t),position:i.position,attenuation:i.attenuation||[1,0,0]},s++,a++}for(let i of o){var u;if(s>=5)break;n[s]={...n[s],color:h(i,t),position:i.position,direction:i.direction,attenuation:i.attenuation||[1,0,0],coneCos:[Math.cos((u=i).innerConeAngle??0),Math.cos(u.outerConeAngle??Math.PI/4)]},s++,l++}for(let i of r){if(s>=5)break;n[s]={...n[s],color:h(i,t),direction:i.direction},s++,g++}return e.length+o.length+r.length>5&&console.warn("MAX_LIGHTS exceeded, truncating to 5"),{ambientColor:h(i,t),directionalLightCount:g,pointLightCount:a,spotLightCount:l,lights:n}}({useByteColors:r,ambientLight:n,pointLights:a,spotLights:g,directionalLights:u})};return f.areaLightCount=Math.min(e.length,o.zv),f.areaLights=(0,o.i0)(e,(0,s.eS)(t.useByteColors,!0)),void 0!==t.enabled&&(f.enabled=+!!t.enabled),f}};function h(t={},i){let{color:e=[0,0,0],intensity:o=1}=t;return(0,s.sC)(e,(0,s.eS)(i,!0)).map(t=>t*o)}function l(){return{enabled:1,directionalLightCount:0,pointLightCount:0,spotLightCount:0,ambientColor:[.1,.1,.1],lights:c(),areaLightCount:0,areaLights:(0,o.i0)([])}}function c(){return Array.from({length:5},()=>({color:[1,1,1],position:[1,1,2],direction:[1,1,1],attenuation:[1,0,0],coneCos:[1,0]}))}},43102(t,i,e){e.d(i,{K:()=>o});let o={name:"normalTransform",vs:`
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
`}},23908(t,i,e){e.d(i,{I:()=>h});var o=e(54806),r=e(70319),n=e(63045),s=e(58486),a=e(80715);class h extends o.M{constructor(t=0,i=0){super(2),(0,r.cy)(t)&&1==arguments.length?this.copy(t):(r.$W.debug&&((0,n.ws)(t),(0,n.ws)(i)),this[0]=t,this[1]=i)}set(t,i){return this[0]=t,this[1]=i,this.check()}copy(t){return this[0]=t[0],this[1]=t[1],this.check()}fromObject(t){return r.$W.debug&&((0,n.ws)(t.x),(0,n.ws)(t.y)),this[0]=t.x,this[1]=t.y,this.check()}toObject(t){return t.x=this[0],t.y=this[1],t}get ELEMENTS(){return 2}horizontalAngle(){return Math.atan2(this.y,this.x)}verticalAngle(){return Math.atan2(this.x,this.y)}transform(t){return this.transformAsPoint(t)}transformAsPoint(t){return(0,s.Z0)(this,this,t),this.check()}transformAsVector(t){return(0,a.B$)(this,this,t),this.check()}transformByMatrix3(t){return(0,s.ei)(this,this,t),this.check()}transformByMatrix2x3(t){return(0,s.l0)(this,this,t),this.check()}transformByMatrix2(t){return(0,s.ZF)(this,this,t),this.check()}}},33058(t,i,e){e.d(i,{Gf:()=>l,I3:()=>u,N4:()=>n,cJ:()=>h,nv:()=>c,tR:()=>g,wi:()=>a,zX:()=>o,zx:()=>s});var o=6371008.8,r={centimeters:0x25f96350,centimetres:0x25f96350,cm:0x25f96350,degrees:360/(2*Math.PI),deg:360/(2*Math.PI),feet:20902260.511392,ft:20902260.511392,inches:250826616.45599997,in:250826616.45599997,kilometers:6371.0088,kilometres:6371.0088,km:6371.0088,meters:6371008.8,metres:6371008.8,m:6371008.8,miles:3958.761333810546,mi:3958.761333810546,millimeters:0x17bbde120,millimetres:0x17bbde120,mm:0x17bbde120,nauticalmiles:6371008.8/1852,nmi:6371008.8/1852,radians:1,rad:1,yards:6967335.223679999,yd:6967335.223679999};function n(t,i,e={}){let o={type:"Feature"};return(0===e.id||e.id)&&(o.id=e.id),e.bbox&&(o.bbox=e.bbox),o.properties=i||{},o.geometry=t,o}function s(t,i,e={}){if(!t)throw Error("coordinates is required");if(!Array.isArray(t))throw Error("coordinates must be an Array");if(t.length<2)throw Error("coordinates must be at least 2 numbers long");if(!f(t[0])||!f(t[1]))throw Error("coordinates must contain numbers");return n({type:"Point",coordinates:t},i,e)}function a(t,i,e={}){if(t.length<2)throw Error("coordinates must be an array of two or more positions");return n({type:"LineString",coordinates:t},i,e)}function h(t,i="kilometers"){let e=r[i];if(!e)throw Error(i+" units is invalid");return t*e}function l(t,i="kilometers"){let e=r[i];if(!e)throw Error(i+" units is invalid");return t/e}function c(t){return t%(2*Math.PI)*180/Math.PI}function g(t){return t%360*Math.PI/180}function u(t,i="kilometers",e="kilometers"){if(!(t>=0))throw Error("length must be a positive number");return h(l(t,i),e)}function f(t){return!isNaN(t)&&null!==t&&!Array.isArray(t)}},52745(t,i,e){function o(t){if(!t)throw Error("coord is required");if(!Array.isArray(t)){if("Feature"===t.type&&null!==t.geometry&&"Point"===t.geometry.type)return[...t.geometry.coordinates];if("Point"===t.type)return[...t.coordinates]}if(Array.isArray(t)&&t.length>=2&&!Array.isArray(t[0])&&!Array.isArray(t[1]))return[...t];throw Error("coord must be GeoJSON Point or an Array of numbers")}function r(t){if(Array.isArray(t))return t;if("Feature"===t.type){if(null!==t.geometry)return t.geometry.coordinates}else if(t.coordinates)return t.coordinates;throw Error("coords must be GeoJSON Feature, Geometry Object or an Array")}function n(t){return"Feature"===t.type?t.geometry:t}function s(t,i){return"FeatureCollection"===t.type?"FeatureCollection":"GeometryCollection"===t.type?"GeometryCollection":"Feature"===t.type&&null!==t.geometry?t.geometry.type:t.type}e.d(i,{$R:()=>r,Pw:()=>s,bg:()=>n,uG:()=>o})},58586(t,i,e){e.d(i,{A:()=>a,F:()=>n});var o=e(33058),r=e(52745);function n(t,i,e={}){let o;return(o=e.final?s((0,r.uG)(i),(0,r.uG)(t)):s((0,r.uG)(t),(0,r.uG)(i)))>180?-(360-o):o}function s(t,i){let e=(0,o.tR)(t[1]),r=(0,o.tR)(i[1]),n=(0,o.tR)(i[0]-t[0]);n>Math.PI&&(n-=2*Math.PI),n<-Math.PI&&(n+=2*Math.PI);let s=Math.atan2(n,Math.log(Math.tan(r/2+Math.PI/4)/Math.tan(e/2+Math.PI/4)));return((0,o.nv)(s)+360)%360}var a=n},63(t,i,e){e.d(i,{A:()=>n});var o=e(33058),r=e(52745),n=function(t,i,e={}){var n,s,a;let h,l,c,g,u,f,d,p=(0,r.uG)(t),m=(0,r.uG)(i);m[0]+=m[0]-p[0]>180?-360:360*(p[0]-m[0]>180);let L=(n=p,s=m,h=a=void 0===a?o.zX:Number(a),l=n[1]*Math.PI/180,g=(c=s[1]*Math.PI/180)-l,(u=Math.abs(s[0]-n[0])*Math.PI/180)>Math.PI&&(u-=2*Math.PI),d=Math.abs(f=Math.log(Math.tan(c/2+Math.PI/4)/Math.tan(l/2+Math.PI/4)))>1e-11?g/f:Math.cos(l),Math.sqrt(g*g+d*d*u*u)*h);return(0,o.I3)(L,"meters",e.units)}}}]);
//# sourceMappingURL=15145.df242b8c.js.map