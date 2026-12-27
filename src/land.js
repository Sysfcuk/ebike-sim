// The land. Tiles of 256 m arrive as the rider moves and are copied into textures that wrap around ("torus"),
// so nothing is ever rebuilt. One set of nested grids is drawn from those textures. Beyond about 700 m a coarse
// map of the whole region takes over, blended slowly so that no edge or arrival can be seen.
import { clear } from './sites.js';
import { THREE, U, mat, clamp, lerp } from './gl.js';
export const TILE = 256, NEAR = 640, FAR = 790;   // metres: the blend from fine to coarse
const SIDE = 8;                                   // tiles across the textures
const key = (i, j) => i * 4096 + j;
async function unzip(url) { const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
const tex = (d, w, h, f, t, filter) => { const x = new THREE.DataTexture(d, w, h, f, t); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = x.minFilter = filter; x.generateMipmaps = false; x.needsUpdate = true; return x; };

export const LAND = `
uniform highp sampler2D uH,uFH;uniform sampler2D uC,uN,uE,uFC,uFN;uniform vec4 uFar;uniform vec2 uFarO;
float nearW(vec2 p){return 1.-smoothstep(${NEAR}.,${FAR}.,distance(p,uHome.xz));}
float hn(vec2 p){p*=.5;ivec2 i=ivec2(floor(p));vec2 f=p-floor(p);
  #define T(a,b) texelFetch(uH,(i+ivec2(a,b))&1023,0).r
  return mix(mix(T(0,0),T(1,0),f.x),mix(T(0,1),T(1,1),f.x),f.y);}
float hf(vec2 p){p=clamp((p-uFarO)/uFar.z-.5,vec2(0.),uFar.xy-1.001);ivec2 i=ivec2(floor(p));vec2 f=p-floor(p);ivec2 m=ivec2(uFar.xy)-1;
  #define F(a,b) texelFetch(uFH,min(i+ivec2(a,b),m),0).r
  return mix(mix(F(0,0),F(1,0),f.x),mix(F(0,1),F(1,1),f.x),f.y);}
float hgt(vec2 p){float w=nearW(p);return w>=1.?hn(p):w<=0.?hf(p):mix(hf(p),hn(p),w);}
vec2 wrap(vec2 p){return (p+1.)/2048.;}
// sun through leaves: soft edges of shade break up into flecks, and some reach the floor of a wood
float dapple(vec2 p,float s,float o){float n=texture2D(uNoise,p*.17+sin(uTime*.7+p.x*.2)*.0012).r*.6+texture2D(uNoise,p*.47+.3).g*.4;s=clamp(s+(n-.5)*7.*s*(1.-s),0.,1.);return max(s,smoothstep(.60,.70,n)*smoothstep(.15,.42,1.-o)*.75);}
vec4 edge(vec2 p){vec4 e=texture2D(uE,(p+.5)/2048.);e.rg=(e.rg*255.-128.)/127.*7.;return e;}
`;
const GROUND = `
varying vec3 vW;uniform sampler2D uShadow;uniform mat4 uShadowM;
void main(){
  vec2 p=vW.xz;float d=distance(cameraPosition,vW),w=nearW(p);vec2 fu=(p-uFarO)/(uFar.xy*uFar.z);
  vec4 fc=texture2D(uFC,fu);vec3 alb=fc.rgb;vec2 nn=(texture2D(uFN,fu).rg*255.-128.)/127.;float sun=fc.a,open=1.,r=9.,q=9.,len=.4;
  if(w>0.){vec4 c=texture2D(uC,wrap(p)),e=edge(p);alb=mix(alb,c.rgb,w);nn=mix(nn,(texture2D(uN,wrap(p)).rg*255.-128.)/127.,w);sun=mix(sun,e.b,w);open=mix(1.,e.a,w);r=mix(9.,e.r,w);q=mix(9.,e.g,w);len=c.a;}
  alb=lin(alb);
  vec4 n1=texture2D(uNoise,p*.0063),n2=texture2D(uNoise,p*.047),n3=texture2D(uNoise,p*.41);float fine=exp(-d*.012);
  alb*=.80+.26*n1.r+.18*n2.g+(n3.b-.5)*.55*fine;alb=mix(alb,alb*vec3(1.16,1.05,.72),(n1.g-.35)*.5);
  float aa=max(fwidth(r),.03),ab=max(fwidth(q),.03),wob=(n3.r-.5)*.34*fine+(n2.r-.5)*.3;
  // verge: longer, darker grass, then a rim of grit
  float road=1.-smoothstep(-aa,aa,r+wob),path=(1.-smoothstep(-ab-.15,ab+.15,q+wob*1.4))*(1.-road);
  alb=mix(alb,vec3(.23,.19,.115)*(.7+.6*n3.g),(1.-smoothstep(.1,.75,r+wob))*(1.-road)*.75);
  alb=mix(alb,vec3(.40,.325,.215)*(.72+.5*n3.g),path*.88);
  vec4 t1=texture2D(uTar,p*1.45),t2=texture2D(uTar,p.yx*.61+.37),s1=texture2D(uSoil,p*.45),s2=texture2D(uSoil,p.yx*.13+.2);
  float mend=smoothstep(.62,.635,texture2D(uNoise,p*.019+.4).a+n3.r*.03);   // mended places: newer, darker, smoother
  vec3 tar=vec3(.150,.151,.155)*(.80+.34*n2.b)*(.50+.62*mix(t1.a,t2.a,.4)+.35*t1.b)*mix(1.,.68,mend);
  tar=mix(tar,tar*1.28+.008,exp(-pow((r+.95)*2.2,2.))*.6);        // worn pale where wheels run
  tar=mix(tar,vec3(.19,.16,.105),smoothstep(-.55,.05,r+wob)*.55);  // mud and grass creeping in
  float wet=texture2D(uNoise,p*.027+.53).g+.10*n2.a+.13*exp(-pow((r+.55)*1.9,2.)),flat_=smoothstep(.13,.03,length(nn)),damp=max(smoothstep(.70,.84,wet),uWet*.85)*road,pool=smoothstep(.84,.90,wet+uWet*.13+(.5-t1.b)*.05)*flat_*road;
  alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,.80)*vec3(.97,.93,.92)*(1.-uWet*.22*(1.-road));alb*=mix(.72+.50*s1.b,1.,road);alb=mix(alb,tar*mix(1.,.52,damp),road);alb=mix(alb,vec3(.035,.032,.026),pool*.8);
  vec3 n=vec3(nn.x,sqrt(max(.05,1.-dot(nn,nn))),nn.y);vec2 bt=((t1.rg*2.-1.)*.62+(t2.rg*2.-1.)*.4)*mix(1.,.6,mend)*(1.-pool*.985),bs=(s1.rg*2.-1.)*1.05+(s2.rg*2.-1.)*.6+(vec2(n3.r,n3.g)-.5)*.3*fine;
  vec3 n0=n;vec2 bb=mix(bs,bt,road);n=normalize(n+vec3(bb.x,0.,bb.y));sun=sunlit(vW,sun);if(w>0.)sun=mix(sun,dapple(p,sun,open),w);vec3 v=normalize(cameraPosition-vW);
  vec4 s=uShadowM*vec4(vW,1.);vec2 su=s.xy*.5+.5;float sh=0.;if(all(lessThan(abs(s.xy),vec2(.97)))){for(int i=0;i<5;i++){float a=float(i)*2.399;sh+=texture2D(uShadow,su+vec2(cos(a),sin(a))*.006*float(i>0?1:0)).r*.2;}}
  sun*=1.-sh*.92;open*=1.-sh*.25;
  vec3 c=alb*light(n,sun,open);float rough=mix(mix(.80,.66,mend),.36,damp);rough=mix(rough,.045,pool);
  c+=mix(shine(n,v,.72,.03,sun*.5,open*.12),shine(normalize(mix(n0,n,.7)),v,rough,.04,sun*mix(.25,1.,smoothstep(.08,.45,uSun.y)),open*mix(.55,1.,damp)),road);
  gl_FragColor=show(haze(c,vW));if(uHdr>.5)gl_FragColor.a=1.-pool*exp(-d*.025);}`;

export class Land {
  tiles = new Map(); busy = new Set(); queue = []; on = []; off = []; missing = 0;
  async open(renderer) {
    this.R = renderer; const [idx, fb] = await Promise.all([fetch('data/index.json').then(r => r.json()), unzip('data/far.bin.gz')]); this.known = new Set(idx.tiles.map(t => key(...t))); U.uSun.value.fromArray(idx.sun);
    const [w, h, m, ox, oz] = new Float32Array(fb, 0, 5), n = w * h; this.far = { w, h, m, ox, oz, y: new Float32Array(fb, 20, n), c: new Uint8Array(fb, 20 + n * 4, n * 4), n: new Uint8Array(fb, 20 + n * 8, n * 4) };
    const F = this.far, N = 1024, mip = t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t; };
    Object.assign(U, {
      uFH: { value: tex(F.y, w, h, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter) }, uFC: { value: mip(tex(F.c, w, h, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter)) }, uFN: { value: mip(tex(F.n, w, h, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter)) },
      uFar: { value: new THREE.Vector4(w, h, m, 0) }, uFarO: { value: new THREE.Vector2(ox, oz) },
      uH: { value: tex(new Float32Array(N * N), N, N, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter) }, uC: { value: tex(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter) },
      uN: { value: tex(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter) }, uE: { value: tex(new Uint8Array(N * N * 16), N * 2, N * 2, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter) },
      uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() } });
    this.mesh = this.grids(); return this;
  }
  /** nested square grids around the rider, each twice as coarse as the one inside it. Towards its rim every grid
      slides into the shape of the next one, so detail changes without a step. */
  grids() {
    const g = new THREE.Group(), n = 64, levels = 8, material = mat({ uniforms: { uCell: { value: 2 }, uMid: { value: new THREE.Vector2() } },
      vertexShader: LAND + `uniform float uCell;uniform vec2 uMid;varying vec3 vW;void main(){vec2 i=position.xz,p=uMid+i*uCell;float e=max(abs(i.x),abs(i.y))/${n}.,a=clamp((e-.58)/.3,0.,1.);
        vec2 o=mod(i,2.);p-=o*uCell*a*sign(i+.5)*vec2(1.);vW=vec3(p.x,hgt(p),p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: LAND + GROUND });
    const make = hole => { const id = [], S = n * 2 + 1; for (let z = -n; z < n; z++) for (let x = -n; x < n; x++) { if (hole && x >= -hole && x < hole && z >= -hole && z < hole) continue; const a = (z + n) * S + x + n, b = a + 1, c = a + S, d = c + 1; if ((x + z) & 1) id.push(a, c, b, b, c, d); else id.push(a, c, d, a, d, b); } const v = new Float32Array(S * S * 3); for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { v[(z * S + x) * 3] = x - n; v[(z * S + x) * 3 + 2] = z - n; } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(v, 3)); G.setIndex(id); return G; };
    const full = make(0), ring = make(n / 2 - 2);
    this.levels = []; for (let k = 0; k < levels; k++) { const m = new THREE.Mesh(k ? ring : full, material.clone()); for (const u in U) m.material.uniforms[u] = U[u]; m.material.uniforms.uCell = { value: 2 << k }; m.material.uniforms.uMid = { value: new THREE.Vector2() }; m.frustumCulled = false; m.renderOrder = 5 + k; g.add(m); this.levels.push(m); } return g;
  }
  /** nearest tiles first; one is unpacked at a time and one is placed per picture */
  update(x, z, dirx = 0, dirz = 0) {
    for (const m of this.levels) { const c = m.material.uniforms.uCell.value * 2; m.material.uniforms.uMid.value.set(Math.round(x / c) * c, Math.round(z / c) * c); }
    const i0 = Math.floor((x - 1024 + 128) / TILE), j0 = Math.floor((z - 1024 + 128) / TILE); let best = null, bd = 1e9;
    for (let j = j0; j < j0 + SIDE; j++) for (let i = i0; i < i0 + SIDE; i++) { const k = key(i, j); if (this.tiles.has(k) || this.busy.has(k)) continue; const d = Math.hypot((i + .5) * TILE - x - dirx * 60, (j + .5) * TILE - z - dirz * 60); if (d < bd) { bd = d; best = [i, j, k]; } }
    for (const [k, t] of this.tiles) if (t.i < i0 || t.j < j0 || t.i >= i0 + SIDE || t.j >= j0 + SIDE) { this.tiles.delete(k); for (const f of this.off) f(t); }
    if (best && this.busy.size < 3) this.load(...best); const t = this.queue.shift(); if (t) { if (t.i >= i0 && t.j >= j0 && t.i < i0 + SIDE && t.j < j0 + SIDE) this.place(t); this.busy.delete(t.k); }
    return best || this.busy.size ? bd : 1e9;
  }
  async load(i, j, k) {
    this.busy.add(k); let t; try { t = this.known.has(k) ? this.read(await unzip(`data/t/${i}_${j}.bin.gz`)) : this.fill(i, j); } catch (e) { this.missing++; console.warn('tile', i, j, e.message); t = this.fill(i, j); } clear(Object.assign(t, { i, j, k, x: i * TILE, z: j * TILE })); this.queue.push(t);
  }
  read(b) {
    const [nt, nb, nh, nw] = new Uint32Array(b, 0, 4); let o = 16; const F = n => { const a = new Float32Array(b, o, n); o += n * 4; return a; }, S = n => { const a = new Uint16Array(b, o, n); o += n * 2; return a; }, B = n => { const a = new Uint8Array(b, o, n); o += n; return a; };
    const houses = F(nh * 12), walls = F(nw * 6), hu = S(16384), trees = S(nt * 6), bushes = S(nb * 6), c = B(65536), n2 = B(32768), e = B(262144), y = new Float32Array(16384), n = new Uint8Array(65536); for (let q = 0; q < 16384; q++) { y[q] = hu[q] / 100; n[q * 4] = n2[q * 2]; n[q * 4 + 1] = n2[q * 2 + 1]; } return { y, c, n, e, houses, walls, trees, bushes };
  }
  /** outside the tiles that were made: the coarse map, drawn as a tile */
  fill(i, j) {
    const F = this.far, y = new Float32Array(16384), c = new Uint8Array(65536), n = new Uint8Array(65536), e = new Uint8Array(262144); for (let b = 0; b < 128; b++) for (let a = 0; a < 128; a++) { const q = b * 128 + a, x = i * TILE + a * 2, z = j * TILE + b * 2, f = clamp(Math.floor((z - F.oz) / F.m), 0, F.h - 1) * F.w + clamp(Math.floor((x - F.ox) / F.m), 0, F.w - 1); y[q] = this.coarse(x, z); for (let k = 0; k < 4; k++) { c[q * 4 + k] = k < 3 ? F.c[f * 4 + k] : 110; n[q * 4 + k] = F.n[f * 4 + k]; } } e.fill(255); return { y, c, n, e, houses: new Float32Array(0), walls: new Float32Array(0), trees: new Uint16Array(0), bushes: new Uint16Array(0) };
  }
  place(t) {
    const put = (d, s, f, ty, dst, sx, sz) => { const T = new THREE.DataTexture(d, s, s, f, ty); this.R.state.activeTexture(this.R.getContext().TEXTURE0); /* three.js skips this when dst is already bound there, and the tile would land in another texture */ this.R.copyTextureToTexture(T, dst, null, new THREE.Vector2(sx * s, sz * s)); T.dispose(); }, a = t.i & 7, b = t.j & 7;
    put(t.y, 128, THREE.RedFormat, THREE.FloatType, U.uH.value, a, b); put(t.c, 128, THREE.RGBAFormat, THREE.UnsignedByteType, U.uC.value, a, b); put(t.n, 128, THREE.RGBAFormat, THREE.UnsignedByteType, U.uN.value, a, b); put(t.e, 256, THREE.RGBAFormat, THREE.UnsignedByteType, U.uE.value, a, b);
    this.tiles.set(t.k, t); for (const f of this.on) f(t);
  }
  coarse(x, z) { const F = this.far, u = clamp((x - F.ox) / F.m - .5, 0, F.w - 1.001), v = clamp((z - F.oz) / F.m - .5, 0, F.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, y = F.y, q = j * F.w + i; return lerp(lerp(y[q], y[q + 1], a), lerp(y[q + F.w], y[q + F.w + 1], a), b); }
  at(i, j) { const t = this.tiles.get(key(i >> 7, j >> 7)); return t ? t.y[(j & 127) * 128 + (i & 127)] : this.coarse(i * 2, j * 2); }
  height(x, z) { const u = x / 2, v = z / 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return lerp(lerp(this.at(i, j), this.at(i + 1, j), a), lerp(this.at(i, j + 1), this.at(i + 1, j + 1), a), b); }
  /** what is under the wheels: metres outside the road and the path (negative: on it), sunlight 0..1 */
  under(x, z) { const i = Math.floor(x), j = Math.floor(z), t = this.tiles.get(key(i >> 8, j >> 8)); if (!t) return { road: 9, path: 9, sun: 1, open: 1 }; const q = ((j & 255) * 256 + (i & 255)) * 4, e = t.e; return { road: (e[q] - 128) / 127 * 7, path: (e[q + 1] - 128) / 127 * 7, sun: e[q + 2] / 255, open: e[q + 3] / 255 }; }
  ready(x, z, r) { for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++) for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++) if (!this.tiles.has(key(i, j))) return false; return true; }
}
export { unzip };
