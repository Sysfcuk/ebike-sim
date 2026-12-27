// Trees, bushes and grass. Trees and bushes stand where the laser scan found them, with their real height and width.
// Three levels of detail melt into each other dot by dot; far away they melt into the coarse land, whose woods are raised.
import { THREE, U, mat, rng, clamp } from './gl.js';
import { LAND, NEAR, FAR, TILE } from './land.js';
const V = THREE.Vector3;

/** one ball of leaves or a few, as numbers: position, normal, part (0 trunk, 1 crown, 2 loose leaf), inner shade */
class Shape {
  p = []; n = []; q = []; id = [];
  ball(cx, cy, cz, r, ry, det, cut, R, rough = .16, mid = [0, .55, 0]) {
    const g = new THREE.IcosahedronGeometry(1, det), a = g.attributes.position, map = new Map(), v = new V(), k0 = this.p.length / 3; let id = [];
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = v.toArray().map(x => Math.round(x * 500)).join(); if (!map.has(k)) { map.set(k, this.p.length / 3); const f = 1 + (R() - .5) * 2 * rough, y = Math.max(v.y, cut); this.p.push(cx + v.x * r * f, cy + y * ry * f, cz + v.z * r * f); const m = new V(cx + v.x * r - mid[0], (cy + y * ry - mid[1]) * 1.3, cz + v.z * r - mid[2]).normalize().multiplyScalar(.55).addScaledVector(v, .6).normalize(); this.n.push(m.x, m.y, m.z); this.q.push(1, clamp(.5 + .5 * (v.y * .55 + (cy - mid[1]) * 1.2 + .35))); } id.push(map.get(k)); }
    for (let i = 0; i < id.length; i += 3) { const [a, b, c] = [id[i], id[i + 1], id[i + 2]], y = x => this.p[x * 3 + 1]; if (y(a) + y(b) + y(c) < 3 * (cy + cut * ry) + .002) continue; this.id.push(a, b, c); } return k0;
  }
  leaves(n, cx, cy, cz, r, ry, size, R, mid = [0, .55, 0]) {
    for (let i = 0; i < n; i++) { const u = R() * 1.45 - .45, a = R() * 6.283, s = Math.sqrt(1 - u * u), d = new V(Math.cos(a) * s, u, Math.sin(a) * s), c = new V(cx + d.x * r * 1.03, cy + d.y * ry * 1.03, cz + d.z * r * 1.03), t = new V(R() - .5, R() - .5, R() - .5).normalize(), b = new V().crossVectors(d, t).normalize(), e = new V().crossVectors(b, d).multiplyScalar(.75).addScaledVector(d, .55), z = size * (.6 + R() * .8), k = this.p.length / 3;
      for (const [x, y] of [[-1, -.6], [1, -.6], [0, 1.1]]) { this.p.push(c.x + (b.x * x + e.x * y) * z, c.y + (b.y * x + e.y * y) * z, c.z + (b.z * x + e.z * y) * z); this.n.push(...d.clone().multiplyScalar(.7).add(new V(c.x - mid[0], c.y - mid[1], c.z - mid[2]).normalize().multiplyScalar(.5)).normalize().toArray()); this.q.push(2, clamp(.5 + .5 * (d.y * .55 + (cy - mid[1]) * 1.2 + .35)) * (.82 + R() * .4)); } this.id.push(k, k + 1, k + 2); }
  }
  trunk(sides, top, lean = 0) { const k = this.p.length / 3, rows = [[0, 1.7], [.05, 1.05], [top, .55]]; for (const [y, w] of rows) for (let i = 0; i <= sides; i++) { const a = i / sides * 6.2832; this.p.push(Math.cos(a) * w + lean * y, y, Math.sin(a) * w); this.n.push(Math.cos(a), 0, Math.sin(a)); this.q.push(0, y); } const s = sides + 1; for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const a = k + j * s + i; this.id.push(a, a + s, a + 1, a + 1, a + s, a + s + 1); } }
  geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.q, 2)); g.setIndex(this.id); return g; }
}
function shapes() {
  const out = { near: [], bushNear: null }, R = rng(5);
  for (let k = 0; k < 3; k++) { const s = new Shape(); s.trunk(7, .5); const top = [[0, .74, 0, .62, .25], [.42, .56, .1, .52, .22], [-.36, .52, .3, .55, .22], [-.05, .5, -.44, .54, .23], [.12, .38, .42, .46, .15], [-.42, .60, -.2, .42, .19]]; for (const [x, y, z, r, h] of top) { const a = k * 2.1, c = Math.cos(a), d = Math.sin(a), X = x * c - z * d + (R() - .5) * .12, Z = x * d + z * c + (R() - .5) * .12, Y = y + (R() - .5) * .07; s.ball(X, Y, Z, r, h, 1, -.8, R, .10); s.leaves(130, X, Y, Z, r, h, .052, R); } out.near.push(s.geo()); }
  let s = new Shape(); s.trunk(4, .4); s.ball(0, .60, 0, .98, .40, 1, -.85, R, .13); out.mid = s.geo();
  s = new Shape(); s.ball(0, .56, 0, 1.0, .46, 0, -.7, R, .08); out.far = s.geo();
  s = new Shape(); s.ball(0, .42, 0, .92, .58, 1, -.72, R, .16, [0, .3, 0]); s.leaves(230, 0, .42, 0, .92, .58, .095, R, [0, .3, 0]); out.bushNear = s.geo();
  s = new Shape(); s.ball(0, .42, 0, 1, .6, 1, -.35, R, .14, [0, .3, 0]); out.bush = s.geo(); return out;
}
const LEAF = `
attribute vec3 iP;attribute vec3 iS;attribute vec2 part;uniform vec4 uBand;uniform float uLow;varying vec3 vW,vN,vC;varying vec2 vQ;varying vec2 vK;varying float vB;
float h1(float x){return fract(sin(x*91.345)*47453.5);}
void main(){vec3 o=iP;float h=iS.x,r=iS.y*(uLow>.5?1.:1.12),sd=iS.z,d=distance(o.xz,uHome.xz),dc=distance(o.xz,cameraPosition.xz);
  vK=vec2(smoothstep(uBand.x,uBand.y,d),1.-smoothstep(uBand.z,uBand.w,d));
  if(vK.x<=0.||vK.y<=0.){gl_Position=vec4(0.,0.,-9.,1.);vW=vN=vC=vec3(0.);vQ=vec2(0.);vB=0.;return;}
  float a=sd*6.283,c=cos(a),s=sin(a);mat2 m=mat2(c,s,-s,c);vec3 p=position;float slim=smoothstep(4.2,6.5,h/max(iS.y,.4))*(1.-uLow);
  p.xz*=part.x<.5?h*.017+.05:r*(1.-slim*.25)*(1.-slim*.75*smoothstep(.35,1.05,p.y));p.xz=m*p.xz;p.y*=h;
  float sway=sin(uTime*1.3+o.x*.13+o.z*.1)*.012+sin(uTime*2.9+sd*40.)*.005;p.xz+=vec2(1.,.6)*sway*p.y*step(.5,part.x);if(part.x>1.5)p+=normal*sin(uTime*5.+position.x*50.+sd*9.)*.02;
  vW=o+p;vec2 q=m*normal.xz;vN=normalize(vec3(q.x,normal.y,q.y));vQ=part;
  float t=h1(sd),u=h1(sd+.37);vec3 g=mix(vec3(.30,.43,.13),vec3(.44,.55,.17),t);g=mix(g,vec3(.52,.52,.16),step(.86,u)*.7);g=mix(g,vec3(.42,.22,.17),step(.975,u)*(1.-uLow)*.8);g=mix(g,vec3(.17,.30,.15),slim*.85);
  if(uLow>.5){g=mix(vec3(.30,.42,.15),vec3(.42,.50,.19),t);}
  vC=lin(part.x<.5?vec3(.40,.34,.27):g)*(.82+.3*h1(sd+.7));vB=mix(texture2D(uFC,(o.xz-uFarO)/(uFar.xy*uFar.z)).a,1.,.45);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const LEAFF = `
varying vec3 vW,vN,vC;varying vec2 vQ;varying vec2 vK;varying float vB;uniform float uLow;
void main(){float k=ign(gl_FragCoord.xy),d=distance(vW,cameraPosition);
  if(k>=vK.x||1.-k>=vK.y+.0001)discard;
  // never through the lens: what comes too near dissolves
  if(k<1.-smoothstep(.9,2.6,d))discard;
  vec3 n=normalize(vN);float leaf=step(.5,vQ.x);vec4 t=texture2D(uNoise,vec2(vW.x+vW.z*.6,vW.y+vW.z*.5)*.31),t2=texture2D(uNoise,vec2(vW.x-vW.z*.7,vW.y*.8+vW.x*.3)*1.3);float f=exp(-d*.02);
  vec3 c=vC*(1.+leaf*((t.r-.5)*.75+(t2.g-.5)*.8*f));float deep=mix(1.,.34+.78*vQ.y,leaf);n=normalize(n+leaf*(vec3(t.g,t.b,t2.r)-.5)*.75);
  vec3 v=normalize(cameraPosition-vW);float back=pow(max(dot(-v,uSun),0.),3.)*leaf;vec3 l=light(n,mix(.75,1.,vB)*mix(.45,1.,deep),deep);l+=vec3(1.1,1.15,.35)*back*.5*deep;
  gl_FragColor=show(haze(c*l,vW));}`;

export class Plants {
  constructor(land, scene, phone) {
    this.land = land; this.scene = scene; this.S = shapes(); this.phone = phone; const nt = phone ? 60 : 85, nb = phone ? 30 : 42, mid = phone ? 150 : 270; U.uTree.value = phone ? 560 : 760; U.uBush.value = phone ? 190 : 320;
    const T = U.uTree.value, B = U.uBush.value, M = (band, low) => mat({ vertexShader: LAND + LEAF, fragmentShader: LEAFF, side: THREE.DoubleSide, uniforms: { uBand: { value: new THREE.Vector4(...band) }, uLow: { value: low } } });
    this.M = { near: M([-2, -1, nt - 22, nt], 0), mid: M([nt - 22, nt, mid - 50, mid], 0), far: M([mid - 50, mid, T - 170, T], 0), bushNear: M([-2, -1, nb - 14, nb], 1), bush: M([nb - 14, nb, B - 110, B], 1) }; this.r = { nt, nb, mid, T, B };
    const max = [500, 900]; this.close = this.S.near.map(g => this.inst(g, this.M.near, max[0])); this.closeBush = this.inst(this.S.bushNear, this.M.bushNear, max[1]); for (const m of [...this.close, this.closeBush]) { m.frustumCulled = false; scene.add(m); }
    this.sets = new Map(); this.last = [1e9, 1e9]; land.on.push(t => this.add(t)); land.off.push(t => this.drop(t));
  }
  inst(g, m, n, p, s) { const G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const k of ['position', 'normal', 'part']) G.setAttribute(k, g.attributes[k]); G.setAttribute('iP', new THREE.InstancedBufferAttribute(p || new Float32Array(n * 3), 3)); G.setAttribute('iS', new THREE.InstancedBufferAttribute(s || new Float32Array(n * 3), 3)); G.instanceCount = p ? n : 0; return new THREE.Mesh(G, m); }
  add(t) {
    const make = (a, kinds) => { const n = a.length / 6; if (!n) return []; const p = new Float32Array(n * 3), s = new Float32Array(n * 3); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const q = i * 6; p[i * 3] = t.x + a[q] / 200; p[i * 3 + 2] = t.z + a[q + 1] / 200; const y = p[i * 3 + 1] = a[q + 2] / 100 - .15; s[i * 3] = a[q + 3] / 100 + .15; s[i * 3 + 1] = a[q + 4] / 1000; s[i * 3 + 2] = a[q + 5] / 65536; lo = Math.min(lo, y); hi = Math.max(hi, y + s[i * 3]); }
      const c = new V(t.x + 128, (lo + hi) / 2, t.z + 128), sp = new THREE.Sphere(c, Math.hypot(136, 136, (hi - lo) / 2)); return kinds.map(([g, m, a, b]) => { const M = this.inst(g, m, n, p, s); M.geometry.boundingSphere = sp; M.r = [a, b]; M.visible = false; this.scene.add(M); return M; }); }, r = this.r, S = this.S;
    t.list = {}; const ms = [...make(t.trees, [[S.mid, this.M.mid, r.nt - 22, r.mid], [S.far, this.M.far, r.mid - 50, r.T]]), ...make(t.bushes, [[S.bush, this.M.bush, r.nb - 14, r.B]])]; this.sets.set(t.k, { t, ms }); this.last = [1e9, 1e9];
  }
  drop(t) { const s = this.sets.get(t.k); if (!s) return; for (const m of s.ms) { this.scene.remove(m); m.geometry.dispose(); } this.sets.delete(t.k); }
  update(x, z) {
    for (const { t, ms } of this.sets.values()) { const dx = Math.max(0, t.x - x, x - t.x - TILE), dz = Math.max(0, t.z - z, z - t.z - TILE), lo = Math.hypot(dx, dz), hi = Math.hypot(Math.max(Math.abs(x - t.x), Math.abs(t.x + TILE - x)), Math.max(Math.abs(z - t.z), Math.abs(t.z + TILE - z))); for (const m of ms) m.visible = hi > m.r[0] && lo < m.r[1]; }
    // the detailed ones are gathered again every few metres, well before anything new is close enough to show
    if (Math.hypot(x - this.last[0], z - this.last[1]) < 5) return; this.last = [x, z]; const { nt, nb } = this.r, cnt = [0, 0, 0]; let b = 0;
    for (const { t } of this.sets.values()) { if (x < t.x - nt - 6 || x > t.x + TILE + nt + 6 || z < t.z - nt - 6 || z > t.z + TILE + nt + 6) continue;
      const each = (a, r, f) => { const X = (x - t.x) * 200, Z = (z - t.z) * 200, q = ((r + 6) * 200) ** 2; for (let i = 0; i < a.length; i += 6) if ((a[i] - X) ** 2 + (a[i + 1] - Z) ** 2 < q) f(i); }, set = (m, i, a, q) => { const p = m.geometry.attributes.iP.array, s = m.geometry.attributes.iS.array; if (i * 3 >= p.length) return i; p[i * 3] = t.x + a[q] / 200; p[i * 3 + 1] = a[q + 2] / 100 - .15; p[i * 3 + 2] = t.z + a[q + 1] / 200; s[i * 3] = a[q + 3] / 100 + .15; s[i * 3 + 1] = a[q + 4] / 1000; s[i * 3 + 2] = a[q + 5] / 65536; return i + 1; };
      each(t.trees, nt, q => { const k = t.trees[q + 5] % 3; cnt[k] = set(this.close[k], cnt[k], t.trees, q); }); each(t.bushes, nb, q => { b = set(this.closeBush, b, t.bushes, q); }); }
    this.close.forEach((m, k) => { m.geometry.instanceCount = cnt[k]; for (const a of ['iP', 'iS']) { const A = m.geometry.attributes[a]; A.clearUpdateRanges(); A.addUpdateRange(0, cnt[k] * 3); A.needsUpdate = true; } }); const G = this.closeBush.geometry; G.instanceCount = b; for (const a of ['iP', 'iS']) { G.attributes[a].clearUpdateRanges(); G.attributes[a].addUpdateRange(0, b * 3); G.attributes[a].needsUpdate = true; } this.count = [...cnt, b];
  }
  /** trunks and hedges near a point: [x, z, radius, is a trunk] */
  near(x, z, r, out = []) { out.length = 0; for (const { t } of this.sets.values()) { if (x < t.x - r || x > t.x + TILE + r || z < t.z - r || z > t.z + TILE + r) continue; for (const [a, k] of [[t.trees, 1], [t.bushes, 0]]) for (let i = 0; i < a.length; i += 6) { const X = t.x + a[i] / 200, Z = t.z + a[i + 1] / 200; if (Math.abs(X - x) < r && Math.abs(Z - z) < r) out.push([X, Z, k ? a[i + 3] / 100 * .017 + .05 : a[i + 4] / 1000 * .75, k]); } } return out; }
}

/** real blades around the rider. They stand still in the world; the patch they are drawn from moves along. */
export function grass(n) {
  const S = 46, g = new THREE.InstancedBufferGeometry(), R = rng(9), p = [], q = [], id = []; for (let b = 0; b < 9; b++) { const a = R() * 6.283, x = (R() - .5) * .26, z = (R() - .5) * .26, w = .008 + R() * .006, h = .55 + R() * .55, l = .05 + R() * .22, k = p.length / 3; for (const [s, y] of [[-1, 0], [1, 0], [-.7, .5], [.7, .5], [0, 1]]) { p.push(x + Math.cos(a) * w * s + Math.sin(a) * l * y * y * h, y * h, z + Math.sin(a) * w * s - Math.cos(a) * l * y * y * h); q.push(y); } id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(id); const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = R() * S; o[i * 4 + 1] = R() * S; o[i * 4 + 2] = R(); o[i * 4 + 3] = R(); } g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = mat({ side: THREE.DoubleSide, uniforms: { uPatch: { value: new THREE.Vector2() } }, vertexShader: LAND + `attribute vec4 iO;attribute float tip;uniform vec2 uPatch;varying vec3 vW,vC;varying float vT,vS;
    void main(){vec2 b=iO.xy+${S}.*floor((uPatch-iO.xy)/${S}.+.5);float d=distance(b,uPatch)/${S / 2}.;vec4 e=edge(b),c=texture2D(uC,wrap(b));float r=min(e.r,e.g+.2),k=1.-smoothstep(.62,.98,d);
      k*=smoothstep(.0,.35,r+iO.z*.25)*smoothstep(.06,.25,c.a);float verge=1.-smoothstep(1.2,3.4,e.r);float h=(.10+c.a*.24*(.6+iO.z)+verge*.17*iO.z)*k*mix(.65,1.,e.a);
      if(h<.02){gl_Position=vec4(0.,0.,-9.,1.);vW=vC=vec3(0.);vT=vS=0.;return;}
      float a=iO.w*6.283,s=sin(a),q=cos(a);vec3 p=position;p.xz=mat2(q,s,-s,q)*p.xz;p.y*=h;float wind=sin(uTime*1.9+b.x*.35+b.y*.22)*.5+sin(uTime*3.7+iO.w*20.)*.25;p.xz+=vec2(.8,.5)*wind*tip*tip*h*.28;vW=vec3(b.x,hgt(b)-.02,b.y)+p;
      vec4 n2=texture2D(uNoise,b*.047);vec3 g=lin(c.rgb)*(.9+.35*n2.g+.35*(iO.z-.5));vC=mix(g*.62,g*1.32+vec3(.02,.025,0.),tip);float f=step(.955,iO.z)*step(.75,tip)*verge*step(.5,n2.r);vC=mix(vC,vec3(.85,.85,.78),f);vT=tip;vS=e.b;vC*=1.;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying vec3 vW,vC;varying float vT,vS;void main(){float back=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.);vec3 l=light(vec3(0.,1.,0.),vS*(.75+.35*vT),.55+.45*vT)+vec3(.8,.9,.2)*back*vS*vT*.5;gl_FragColor=show(haze(vC*l,vW));}` });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 3; return M;
}
