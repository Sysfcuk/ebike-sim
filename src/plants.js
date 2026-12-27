// Trees, bushes and grass. Trees and bushes stand where the laser scan found them, with their real height and width.
// Near ones are built of leaves (trees.js); farther off they melt, dot by dot, into photographs of themselves, and far away
// into the coarse land, whose woods are raised.
import { THREE, U, mat, rng, clamp } from './gl.js';
import { LAND, TILE } from './land.js';
import { nursery, kindOf } from './trees.js';
const V = THREE.Vector3;

export class Plants {
  constructor(land, scene, phone, renderer, bounds) {
    this.bounds = bounds;
    this.land = land; this.scene = scene; this.phone = phone; const nt = phone ? 60 : 90, nb = phone ? 26 : 40; U.uTree.value = phone ? 560 : 760; U.uBush.value = phone ? 190 : 320; const T = U.uTree.value, B = U.uBush.value; this.r = { nt, nb, T, B };
    const N = this.N = nursery(renderer, { near: [nt - 22, nt, 0, 0], bushNear: [nb - 12, nb, 0, 0], tree: [nt - 22, nt, T - 170, T], bush: [nb - 12, nb, B - 110, B] }, !phone);
    this.close = N.shapes.map((g, k) => this.inst(g, N.near[k], k < 4 ? 700 : 1200)); for (const m of this.close) { m.frustumCulled = false; m.layers.enable(2); scene.add(m); }
    this.sets = new Map(); this.last = [1e9, 1e9]; land.on.push(t => this.add(t)); land.off.push(t => this.drop(t));
  }
  inst(g, m, n, p, s) { const G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const k in g.attributes) G.setAttribute(k, g.attributes[k]); G.setAttribute('iP', new THREE.InstancedBufferAttribute(p || new Float32Array(n * 3), 3)); G.setAttribute('iS', new THREE.InstancedBufferAttribute(s || new Float32Array(n * 3), 3)); G.instanceCount = p ? n : 0; return new THREE.Mesh(G, m); }
  add(t) {
    const make = (a, kinds) => { const n = a.length / 6; if (!n) return []; const p = new Float32Array(n * 3), s = new Float32Array(n * 3); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const q = i * 6; p[i * 3] = t.x + a[q] / 200; p[i * 3 + 2] = t.z + a[q + 1] / 200; const y = p[i * 3 + 1] = a[q + 2] / 100 - .1; s[i * 3] = a[q + 3] / 100 + .15; s[i * 3 + 1] = a[q + 4] / 1000; s[i * 3 + 2] = a[q + 5] / 65536; lo = Math.min(lo, y); hi = Math.max(hi, y + s[i * 3]); }
      const c = new V(t.x + 128, (lo + hi) / 2, t.z + 128), sp = new THREE.Sphere(c, Math.hypot(136, 136, (hi - lo) / 2)); return kinds.map(([g, m, a, b]) => { const M = this.inst(g, m, n, p, s); M.geometry.boundingSphere = sp; M.r = [a, b]; M.visible = false; M.layers.enable(2); this.scene.add(M); return M; }); }, N = this.N;
    const ms = [...make(t.trees, [[N.card, N.tree, 'nt', 'T']]), ...make(t.bushes, [[N.card, N.bush, 'nb', 'B']])]; this.sets.set(t.k, { t, ms }); this.last = [1e9, 1e9];
  }
  /** how far each kind of detail reaches, in metres */
  tune({ nt, nb, T, B }) { this.r = { nt, nb, T, B }; U.uTree.value = T; U.uBush.value = B; const N = this.N; N.near.forEach((m, k) => m.uniforms.uBand.value.set(...(k < 4 ? [nt - 22, nt] : [nb - 12, nb]), 0, 0)); N.tree.uniforms.uBand.value.set(nt - 22, nt, T - 170, T); N.bush.uniforms.uBand.value.set(nb - 12, nb, B - 110, B); this.last = [1e9, 1e9]; }
  drop(t) { const s = this.sets.get(t.k); if (!s) return; for (const m of s.ms) { this.scene.remove(m); m.geometry.dispose(); } this.sets.delete(t.k); }
  update(x, z) {
    for (const { t, ms } of this.sets.values()) { const dx = Math.max(0, t.x - x, x - t.x - TILE), dz = Math.max(0, t.z - z, z - t.z - TILE), lo = Math.hypot(dx, dz), hi = Math.hypot(Math.max(Math.abs(x - t.x), Math.abs(t.x + TILE - x)), Math.max(Math.abs(z - t.z), Math.abs(t.z + TILE - z))); for (const m of ms) m.visible = hi > this.r[m.r[0]] - 22 && lo < this.r[m.r[1]]; }
    // the detailed ones are gathered again every few metres, well before anything new is close enough to show
    if (Math.hypot(x - this.last[0], z - this.last[1]) < 5) return; this.last = [x, z]; const { nt, nb } = this.r, cnt = [0, 0, 0, 0, 0, 0];
    for (const { t } of this.sets.values()) { if (x < t.x - nt - 6 || x > t.x + TILE + nt + 6 || z < t.z - nt - 6 || z > t.z + TILE + nt + 6) continue;
      const each = (a, r, f) => { const X = (x - t.x) * 200, Z = (z - t.z) * 200, q = ((r + 6) * 200) ** 2; for (let i = 0; i < a.length; i += 6) if ((a[i] - X) ** 2 + (a[i + 1] - Z) ** 2 < q) f(i); }, set = (m, i, a, q) => { const p = m.geometry.attributes.iP.array, s = m.geometry.attributes.iS.array; if (i * 3 >= p.length) return i; p[i * 3] = t.x + a[q] / 200; p[i * 3 + 1] = a[q + 2] / 100 - .1; p[i * 3 + 2] = t.z + a[q + 1] / 200; s[i * 3] = a[q + 3] / 100 + .15; s[i * 3 + 1] = a[q + 4] / 1000; s[i * 3 + 2] = a[q + 5] / 65536; return i + 1; };
      each(t.trees, nt, q => { const a = t.trees, k = kindOf(a[q + 3] / 100 + .15, a[q + 4] / 1000, a[q + 5]); cnt[k] = set(this.close[k], cnt[k], a, q); }); each(t.bushes, nb, q => { cnt[4] = set(this.close[4], cnt[4], t.bushes, q); }); }
    { const m = this.close[5], p = m.geometry.attributes.iP.array, s = m.geometry.attributes.iS.array; this.bounds.leaves(x, z, nb + 6, (X, Y, Z, h, r, turn) => { const i = cnt[5]; if (i * 3 >= p.length) return; p[i * 3] = X; p[i * 3 + 1] = Y; p[i * 3 + 2] = Z; s[i * 3] = h; s[i * 3 + 1] = r; s[i * 3 + 2] = turn; cnt[5]++; }); }
    this.close.forEach((m, k) => { m.geometry.instanceCount = cnt[k]; for (const a of ['iP', 'iS']) { const A = m.geometry.attributes[a]; A.clearUpdateRanges(); A.addUpdateRange(0, cnt[k] * 3); A.needsUpdate = true; } }); this.count = cnt;
  }
  /** trunks and hedges near a point: [x, z, radius, is a trunk] */
  near(x, z, r, out = []) { out.length = 0; this.bounds.things(x, z, r, out); for (const { t } of this.sets.values()) { if (x < t.x - r || x > t.x + TILE + r || z < t.z - r || z > t.z + TILE + r) continue; for (const [a, k] of [[t.trees, 1], [t.bushes, 0]]) for (let i = 0; i < a.length; i += 6) { const X = t.x + a[i] / 200, Z = t.z + a[i + 1] / 200; if (Math.abs(X - x) < r && Math.abs(Z - z) < r) out.push([X, Z, k ? a[i + 3] / 100 * .017 + .05 : a[i + 4] / 1000 * .75, k]); } } return out; }
}

/** real blades around the rider. They stand still in the world; the patch they are drawn from moves along. */
export function grass(n) {
  const S = 46, g = new THREE.InstancedBufferGeometry(), R = rng(9), p = [], q = [], id = []; for (let b = 0; b < 9; b++) { const a = R() * 6.283, x = (R() - .5) * .26, z = (R() - .5) * .26, w = .008 + R() * .006, h = .55 + R() * .55, l = .05 + R() * .22, k = p.length / 3; for (const [s, y] of [[-1, 0], [1, 0], [-.7, .5], [.7, .5], [0, 1]]) { p.push(x + Math.cos(a) * w * s + Math.sin(a) * l * y * y * h, y * h, z + Math.sin(a) * w * s - Math.cos(a) * l * y * y * h); q.push(y); } id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(id); const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = R() * S; o[i * 4 + 1] = R() * S; o[i * 4 + 2] = R(); o[i * 4 + 3] = R(); } g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = mat({ side: THREE.DoubleSide, uniforms: { uPatch: { value: new THREE.Vector2() } }, vertexShader: LAND + `attribute vec4 iO;attribute float tip;uniform vec2 uPatch;varying vec3 vW,vC;varying float vT,vS;
    void main(){vec2 b=iO.xy+${S}.*floor((uPatch-iO.xy)/${S}.+.5);float d=distance(b,uPatch)/${S / 2}.;vec4 e=edge(b),c=texture2D(uC,wrap(b));float r=min(e.r,e.g-.05),k=1.-smoothstep(.62,.98,d);
      k*=smoothstep(.0,.35,r+iO.z*.25)*smoothstep(.06,.25,c.a);float verge=1.-smoothstep(1.2,3.4,e.r);float h=(.10+c.a*.24*(.6+iO.z)+verge*.17*iO.z)*k*mix(.65,1.,e.a);
      if(h<.02){gl_Position=vec4(0.,0.,-9.,1.);vW=vC=vec3(0.);vT=vS=0.;return;}
      float a=iO.w*6.283,s=sin(a),q=cos(a);vec3 p=position;p.xz=mat2(q,s,-s,q)*p.xz;p.y*=h;float wind=sin(uTime*1.9+b.x*.35+b.y*.22)*.5+sin(uTime*3.7+iO.w*20.)*.25;p.xz+=vec2(.8,.5)*wind*tip*tip*h*.28;vW=vec3(b.x,hgt(b)-.02,b.y)+p;
      vec4 n2=texture2D(uNoise,b*.047);vec3 g=lin(c.rgb);g=mix(vec3(dot(g,vec3(.3,.6,.1))),g,.80)*vec3(.97,.93,.92)*(.9+.35*n2.g+.35*(iO.z-.5));vC=mix(g*.62,g*1.32+vec3(.02,.025,0.),tip);float f=step(.955,iO.z)*step(.75,tip)*verge*step(.5,n2.r);vC=mix(vC,vec3(.85,.85,.78),f);vT=tip;vS=dapple(b,sunlit(vec3(b.x,vW.y-p.y+.12,b.y),e.b),e.a);vC*=1.;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying vec3 vW,vC;varying float vT,vS;void main(){float back=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.);vec3 l=light(vec3(0.,1.,0.),vS*(.75+.35*vT),.55+.45*vT)+uSunC*vec3(.50,.65,.20)*back*vS*vT*.5;gl_FragColor=show(haze(vC*l,vW));}` });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 3; return M;
}
