// What every material shares: light, haze, noise and the soft way things appear.
import * as THREE from 'three';
export { THREE };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** tileable noise: four unrelated smooth fields in R, G, B, A */
function noiseTex() {
  const s = 256, d = new Uint8Array(s * s * 4);
  for (let c = 0; c < 4; c++) {
    const r = rng(31 + c * 7), f = new Float32Array(s * s); let amp = 1;
    for (let g = 8; g <= 128; g *= 2) { const v = Float32Array.from({ length: g * g }, r), k = s / g; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / k, w = y / k, i = u | 0, j = w | 0, a = sstep(0, 1, u - i), b = sstep(0, 1, w - j), q = (m, n) => v[(n % g) * g + m % g]; f[y * s + x] += amp * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); } amp *= .62; }
    let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < f.length; i++) d[i * 4 + c] = 255 * (f[i] - lo) / (hi - lo);
  }
  const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** a surface as numbers: tilt in red and green, height in blue, a tint in alpha. `make` gives height and tint, both 0..1, and must tile */
function relief(s, strength, make) {
  const h = new Float32Array(s * s), d = new Uint8Array(s * s * 4); make(h, s, d); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const q = (a, b) => h[(b + s) % s * s + (a + s) % s], i = (y * s + x) * 4, c = v => clamp(128 + 127 * v * strength, 0, 255); d[i] = c(q(x - 1, y) - q(x + 1, y)); d[i + 1] = c(q(x, y - 1) - q(x, y + 1)); d[i + 2] = 255 * clamp(q(x, y)); }
  const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** chippings of two sizes pressed into tar */
const tar = () => relief(512, 2.2, (h, s, d) => { const R = rng(3); for (let i = 0; i < s * s; i++) { h[i] = .12 + R() * .05; d[i * 4 + 3] = 60 + R() * 40; } for (const [n, r0, r1] of [[2600, 4, 7], [1500, 7, 13]]) for (let k = 0; k < n; k++) { const x = R() * s, y = R() * s, r = r0 + R() * (r1 - r0), e = .7 + R() * .6, a = R() * 3.14, c = Math.cos(a), q = Math.sin(a), top = .45 + R() * .55, tint = 70 + R() * 185, m = Math.ceil(r * 1.3); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const u = (i * c + j * q) / r * e, v = (-i * q + j * c) / r / e, z = 1 - (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6); if (z <= 0) continue; const w = ((y | 0) + j + s) % s * s + ((x | 0) + i + s) % s, H = top * Math.min(1, z * 1.6) ** .5; if (H > h[w]) { h[w] = H; d[w * 4 + 3] = tint; } } } });
/** crumbly earth and matted grass, also used for the faces of stones */
const soil = () => relief(512, 3.2, (h, s, d) => { let amp = 1, sum = 0; const R = rng(8); for (let g = 8; g <= 256; g *= 2) { const v = Float32Array.from({ length: g * g }, R), k = s / g; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / k, w = y / k, i = u | 0, j = w | 0, a = sstep(0, 1, u - i), b = sstep(0, 1, w - j), q = (m, n) => v[n % g * g + m % g]; h[y * s + x] += amp * Math.abs(2 * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b) - 1); } sum += amp; amp *= .68; } for (let i = 0; i < h.length; i++) { h[i] = clamp(1 - h[i] / sum * 1.7); d[i * 4 + 3] = 255 * h[i]; } });
/** uniforms shared by all materials */
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-.62, .6, .5).normalize() }, uNoise: { value: noiseTex() }, uTar: { value: tar() }, uSoil: { value: soil() },
  uHome: { value: new THREE.Vector3() },       // the rider: distances for loading and fading count from here
  uHdr: { value: 1 },                          // 1: colours leave the shaders as light, picture.js makes the picture
  uCast: { value: null }, uCastM: { value: new THREE.Matrix4() }, uCastOn: { value: 0 }, uCastPx: { value: 1 / 1024 }, uCastTaps: { value: 4 }, // live shadows
  // the mood (moods.js): sun, light from below and above, the sky, haze and mist, clouds, how wet, how dark
  uSunC: { value: new THREE.Vector3(1.6, 1.38, 1.02) }, uAmbL: { value: new THREE.Vector3(0.2, 0.21, 0.13) }, uAmbH: { value: new THREE.Vector3(0.4, 0.52, 0.66) }, uZen: { value: new THREE.Vector3(0.2, 0.44, 0.78) }, uHor: { value: new THREE.Vector3(0.8, 0.86, 0.88) }, uGlo: { value: new THREE.Vector3(1.05, 0.9, 0.68) },
  uFog: { value: new THREE.Vector4(.00021, 0, 30, 0) }, uCloud: { value: new THREE.Vector2(.54, .72) }, uCloudL: { value: new THREE.Vector3(1.12, 1.07, 1) }, uCloudD: { value: new THREE.Vector3(0.74, 0.79, 0.86) }, uWet: { value: 0 }, uNight: { value: 0 },
  uTree: { value: 760 }, uBush: { value: 330 }, // how far trees and bushes are drawn
};
export const COMMON = `
uniform float uTime,uTree,uBush,uHdr,uCastOn,uCastPx,uCastTaps;uniform mat4 uCastM;uniform highp sampler2DShadow uCast;uniform vec3 uSun,uHome,uSunC,uAmbL,uAmbH,uZen,uHor,uGlo;uniform vec4 uFog;uniform float uWet,uNight;uniform sampler2D uNoise,uTar,uSoil;
float ign(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
vec3 skyc(vec3 d){float y=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.4));c=mix(c,uGlo,pow(s,5.)*.42*(1.-y*.6));return c+uGlo*pow(s,90.)*.35;}
// distance turns everything towards the colour of the sky behind it
vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);v/=d;float lo=min(w.y,cameraPosition.y),hi=max(w.y,cameraPosition.y),k=(hi-lo)/uFog.z,m=uFog.y*exp(-max(lo-40.,0.)/uFog.z)*(k>.01?(1.-exp(-k))/k:1.),f=1.-exp(-pow(d*uFog.x,1.1)-d*m);return mix(c,skyc(normalize(vec3(v.x,abs(v.y)*.4+.02,v.z)))*.96,f*.93);}
vec3 light(vec3 n,float sun,float open){float l=max(dot(n,uSun),0.);return uSunC*l*sun+mix(uAmbL,uAmbH,n.y*.5+.5)*open;}
// shine: the glint of the sun and the sky mirrored, r = roughness 0..1, f0 = how much it mirrors head-on
vec3 shine(vec3 n,vec3 v,float r,float f0,float sun,float open){vec3 h=normalize(v+uSun);float a=max(r*r,.004),nh=max(dot(n,h),0.),nl=max(dot(n,uSun),0.),nv=max(dot(n,v),.03),d=nh*nh*(a*a-1.)+1.,k=(r+1.)*(r+1.)*.125,g=a*a/(3.1416*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));
  float fh=f0+(1.-f0)*pow(1.-max(dot(v,h),0.),5.),fv=f0+(max(1.-r,f0)-f0)*pow(1.-nv,5.);vec3 q=reflect(-v,n);q.y=abs(q.y)*.9+.05;return uSunC*3.*min(g,14.)*fh*sun+skyc(normalize(q))*fv*open;}
// sunlight at a place: from the live shadow map near the rider, else b, the baked value
float sunlit(vec3 w,float b){
#ifdef CAST
  return b;
#else
  if(uCastOn<.5)return b;vec3 q=(uCastM*vec4(w,1.)).xyz*.5+.5;vec2 e=abs(q.xy*2.-1.);float k=1.-smoothstep(.80,.97,max(e.x,e.y));if(k<=0.)return b;float o=uCastPx*1.5,s=texture(uCast,vec3(q.xy+vec2(-.4,-1.)*o,q.z)),n=1.;
  if(uCastTaps>1.5){s+=texture(uCast,vec3(q.xy+vec2(.4,1.)*o,q.z));n=2.;}if(uCastTaps>3.5){s+=texture(uCast,vec3(q.xy+vec2(1.,-.4)*o,q.z))+texture(uCast,vec3(q.xy+vec2(-1.,.4)*o,q.z));n=4.;}return mix(b,s/n,k);
#endif
}
float veil(float a){return uHdr>.5?1.-pow(1.-a,2.2):a;}   // how dark a dark layer has to be, in light, to look as dark as a
// a surface height h (metres) bends the light
vec3 bump(vec3 n,vec3 w,float h){vec3 dx=dFdx(w),dy=dFdy(w),a=cross(dy,n),b=cross(n,dx);float t=dot(dx,a);vec3 g=sign(t)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(t)*n-g+n*1e-7);}
vec4 show(vec3 c){
#ifdef CAST
  return vec4(1.);
#endif
  if(uHdr>.5)return vec4(clamp(c,0.,40.),1.);c=c*(1.+c*.12)/(1.+c*.42);c*=1.18;return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
`;
export function mat(o) { return new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: COMMON.replace(/\/\/ a surface height[\s\S]*?\n.*\n/, '') + o.vertexShader, fragmentShader: COMMON + o.fragmentShader }); }

export function sky() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat({ depthTest: false, depthWrite: false, uniforms: { uInv: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 uInv;varying vec3 vD;void main(){vec4 a=uInv*vec4(position.xy,1.,1.);vD=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec3 vD;uniform vec2 uCloud;uniform vec3 uCloudL,uCloudD;float sh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
    void main(){vec3 d=normalize(vD),c=skyc(d);float k=0.;
      if(d.y>.012){vec2 p=d.xz/(d.y+.09)*.055+uTime*.00035;float a=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.38,b=texture2D(uNoise,p+uSun.xz*.012).r*.62+texture2D(uNoise,(p+uSun.xz*.012)*2.7+.3).g*.38;
        k=smoothstep(uCloud.x,uCloud.y,a);vec3 w=mix(uCloudD,uCloudL,clamp(.62+(a-b)*4.,0.,1.));c=mix(c,w,k*.82*smoothstep(.012,.16,d.y));}
      float disc=smoothstep(.9988,.9998,dot(d,uSun))*(1.-k*.9*step(.012,d.y));
      if(uFog.w>.01&&d.y>.01){vec3 g=d*170.,i=floor(g),q=fract(g)-.5;float r=sh(i),tw=.7+.3*sin(uTime*(2.+r*5.)+r*90.),o=max(0.,1.-length(q-(vec3(sh(i+3.),sh(i+7.),sh(i+11.))-.5)*.5)*4.5);c+=vec3(.85,.92,1.1)*step(.965,r)*o*o*tw*uFog.w*(1.-k)*smoothstep(.01,.25,d.y)*(.3+1.6*sh(i+5.));}if(uHdr>.5)gl_FragColor=vec4(pow(max(c,0.),vec3(1.96))*1.12+uSunC*(disc*13.+pow(max(dot(d,uSun),0.),700.)*1.2*(1.-k)),1.);else gl_FragColor=vec4(pow(clamp(c+vec3(1.,.9,.7)*disc*.9,0.,1.),vec3(1./1.12)),1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = (r, s, cam) => { m.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.material.uniformsNeedUpdate = true; }; return m;
}
