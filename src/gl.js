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
/** uniforms shared by all materials */
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-.62, .6, .5).normalize() }, uNoise: { value: noiseTex() },
  uHome: { value: new THREE.Vector3() },       // the rider: distances for loading and fading count from here
  uTree: { value: 760 }, uBush: { value: 330 }, // how far trees and bushes are drawn
};
export const COMMON = `
uniform float uTime,uTree,uBush;uniform vec3 uSun,uHome;uniform sampler2D uNoise;
float ign(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
vec3 skyc(vec3 d){float y=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(vec3(.80,.86,.88),vec3(.20,.44,.78),1.-exp(-y*3.4));c=mix(c,vec3(1.05,.90,.68),pow(s,5.)*.42*(1.-y*.6));return c+vec3(1.,.8,.5)*pow(s,90.)*.35;}
// distance turns everything towards the colour of the sky behind it
vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);v/=d;float f=1.-exp(-pow(d*.00021,1.1));return mix(c,skyc(normalize(vec3(v.x,abs(v.y)*.4+.02,v.z)))*.96,f*.93);}
vec3 light(vec3 n,float sun,float open){float l=max(dot(n,uSun),0.);return vec3(1.60,1.38,1.02)*l*sun+mix(vec3(.20,.21,.13),vec3(.40,.52,.66),n.y*.5+.5)*open;}
vec4 show(vec3 c){c=c*(1.+c*.12)/(1.+c*.42);c*=1.18;return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
`;
export function mat(o) { return new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: COMMON + o.vertexShader, fragmentShader: COMMON + o.fragmentShader }); }

export function sky() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat({ depthTest: false, depthWrite: false, uniforms: { uInv: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 uInv;varying vec3 vD;void main(){vec4 a=uInv*vec4(position.xy,1.,1.);vD=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec3 vD;void main(){vec3 d=normalize(vD),c=skyc(d);
      if(d.y>.012){vec2 p=d.xz/(d.y+.09)*.055+uTime*.00035;float a=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.38,b=texture2D(uNoise,p+uSun.xz*.012).r*.62+texture2D(uNoise,(p+uSun.xz*.012)*2.7+.3).g*.38;
        float k=smoothstep(.54,.72,a);vec3 w=mix(vec3(.74,.79,.86),vec3(1.12,1.07,1.),clamp(.62+(a-b)*4.,0.,1.));c=mix(c,w,k*.82*smoothstep(.012,.16,d.y));}
      c+=vec3(1.,.9,.7)*smoothstep(.9988,.9998,dot(d,uSun))*.9;gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./1.12)),1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = (r, s, cam) => { m.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.material.uniformsNeedUpdate = true; }; return m;
}
