// The street itself: painted lines, pavements with kerbs, crossings, signals, limits and lamps, all from the map (tools/streets.py).
// Everything flat lies on the land by itself: the shader looks up the height, as the land does.
import { THREE, U, mat, clamp, sstep } from './gl.js';
import { LAND } from './land.js';
import { COL } from './places.js';
const SEE = 300, PAVE = .85, WHITE = 10, FLAG = 1, KERB = 2, BUFF = 3, RED = 4;   // metres; half a pavement; kinds of surface

const VS = LAND + `attribute vec2 side;attribute vec3 aux;varying vec3 vW,vA;varying float vK;
void main(){vec2 p=position.xz;float d=distance(p,uHome.xz),g=aux.z>9.5?clamp((d-25.)*.0008,0.,.13):0.;vK=1.;if(g>0.){float w=length(side);vK=w/(w+g);p+=side/max(w,.001)*g;}
  vW=vec3(p.x,hn(p)+position.y+clamp((d-70.)*.0016,0.,.35),p.y);vA=aux;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const FS = LAND + `varying vec3 vW,vA;varying float vK;uniform sampler2D uShadow;uniform mat4 uShadowM;
void main(){float d=distance(cameraPosition,vW),far=distance(vW.xz,uHome.xz),g=ign(gl_FragCoord.xy),K=vA.z;if(g<smoothstep(${SEE - 70}.,${SEE}.,far))discard;
  vec2 p=vW.xz;vec4 e=edge(p),n1=texture2D(uNoise,p*.41),n2=texture2D(uNoise,p*.047),t1=texture2D(uTar,p*1.45),so=texture2D(uSoil,p*.9);float fd=exp(-d*.03),fw=fwidth(vA.y);
  vec3 N=cross(dFdx(vW),dFdy(vW));N=normalize(N);if(N.y<0.)N=-N;if(dot(N,cameraPosition-vW)<0.&&N.y<.3)N=-N;vec3 c;float r=.6,hh=0.;
  if(K>9.5){float worn=n1.b*.55+n2.r*.45+t1.a*.22*fd;if(worn>.80&&d<70.)discard;c=vec3(.80,.80,.76)*(.80+.24*n1.g);c=mix(vec3(.36),c,clamp(vK*1.25,0.,1.)*(1.-.35*smoothstep(.55,.8,worn)));r=.5;}
  else if(K<1.5){float mend=smoothstep(.60,.62,texture2D(uNoise,p*.033+.2).a);c=vec3(.42,.415,.40)*(.74+.34*t1.a+.18*n2.g)*mix(1.,.78,mend);hh=t1.a*.004;}
  else if(K<2.5){float j=abs(fract(vA.y/.915)-.5)*.915;c=vec3(.60,.585,.54)*(.80+.28*so.b);c*=1.-.45*(smoothstep(.445-fw,.4575,j))*fd;hh=so.b*.006;}
  else{vec2 q=fract(vA.xy/.067)-.5,s=abs(fract(vA.xy/.4)-.5);float b=smoothstep(.36,.22,length(q));c=K<3.5?vec3(.70,.55,.34):vec3(.55,.22,.17);c*=.80+.25*so.b;c*=1.-.3*smoothstep(.485,.5,max(s.x,s.y))*fd;c*=mix(1.,.86+.24*b,fd);hh=b*.005*fd;}
  vec3 n=normalize(mix(N,bump(N,vW,hh),fd)),v=normalize(cameraPosition-vW);float open=mix(1.,e.a,.9),sun=sunlit(vW+N*.04,e.b);sun=mix(sun,dapple(p,sun,open),step(.5,N.y));
  vec4 s=uShadowM*vec4(vW,1.);vec2 su=s.xy*.5+.5;float sh=0.;if(all(lessThan(abs(s.xy),vec2(.97)))){for(int i=0;i<5;i++){float a=float(i)*2.399;sh+=texture2D(uShadow,su+vec2(cos(a),sin(a))*.006*float(i>0?1:0)).r*.2;}}sun*=1.-sh*.92;open*=1.-sh*.25;
  gl_FragColor=show(haze(lin(c)*light(n,sun,open)+shine(n,v,r,.04,sun,open*.3),vW));}`;

/** flat shapes for one tile */
class Flat {
  p = []; s = []; a = []; i = [];
  v(x, z, y, sx, sz, u, w, k) { this.p.push(x, y, z); this.s.push(sx, sz); this.a.push(u, w, k); return this.p.length / 3 - 1; }
  /** a strip through points [x, z, left x, left z, metres, lift]: from offset a to offset b, heights ya and yb */
  strip(P, a, b, ya, yb, k) { let q = null; const h = (b - a) / 2; for (const [x, z, lx, lz, s, f = 1] of P) { const n = [this.v(x + lx * a, z + lz * a, ya * f, -lx * h, -lz * h, a, s, k), this.v(x + lx * b, z + lz * b, yb * f, lx * h, lz * h, b, s, k)]; if (q) this.i.push(q[0], n[0], q[1], q[1], n[0], n[1]); q = n; } }
  /** an upright board in the ground plan: l to the left, f forward */
  rect(x, z, h, l0, l1, f0, f1, y, k) { const c = Math.cos(h), s = Math.sin(h), P = []; for (const f of [f0, f1]) P.push([x + s * f, z + c * f, c, -s, f, 1]); this.strip(P, l0, l1, y, y, k); }
  disc(x, z, r, y, k, n = 20) { const c = this.v(x, z, y, 0, 0, 0, 0, k); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, s = Math.sin(a), o = Math.cos(a), q = this.v(x + s * r, z + o * r, y, s * r, o * r, r, a, k); this.i.push(c, q, i === n - 1 ? c + 1 : q + 1); } }
  geo() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('side', F(this.s, 2)); g.setAttribute('aux', F(this.a, 3)); g.setIndex(this.i); return g; }
}
class Line {
  constructor(p) { const n = p.length / 2; this.n = n; this.x = []; this.z = []; this.s = [0]; this.h = []; for (let i = 0; i < n; i++) { this.x.push(p[i * 2] / 100); this.z.push(p[i * 2 + 1] / 100); if (i) this.s.push(this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1])); } for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), l = Math.hypot(this.x[b] - this.x[a], this.z[b] - this.z[a]) || 1; this.h.push([(this.z[b] - this.z[a]) / l, -(this.x[b] - this.x[a]) / l]); } this.L = this.s[n - 1]; }
  at(s) { let i = 1; while (i < this.n - 1 && this.s[i] < s) i++; const t = clamp((s - this.s[i - 1]) / Math.max(.01, this.s[i] - this.s[i - 1])), m = (a, b) => a + (b - a) * t; return [m(this.x[i - 1], this.x[i]), m(this.z[i - 1], this.z[i]), m(this.h[i - 1][0], this.h[i][0]), m(this.h[i - 1][1], this.h[i][1]), s]; }
  cut(a, b, step) { const n = Math.max(1, Math.ceil((b - a) / step)), o = []; for (let i = 0; i <= n; i++) o.push(this.at(a + (b - a) * i / n)); return o; }
}

const LV = LAND + `attribute vec3 cor,tint;attribute vec4 on;varying vec2 vU;varying vec3 vC,vW;varying float vL;
void main(){vec2 p=position.xz;vec3 w=vec3(p.x,hn(p)+position.y,p.y)+cor;vU=on.xy;float d=distance(cameraPosition,w);vL=on.z;if(on.z>2.5){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w+=(r*vU.x+u*vU.y)*.20;vL=1.6;}else if(on.z>1.5){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w+=(r*vU.x+u*vU.y)*.17;vL=step(.45,fract(uTime*.75+on.z*.37));}else{w+=normalize(cameraPosition-w)*.01;}vC=tint;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const LF = `varying vec2 vU;varying vec3 vC,vW;varying float vL;void main(){float r=length(vU);if(r>1.||vL<-.5||ign(gl_FragCoord.xy)<smoothstep(${SEE - 60}.,${SEE}.,distance(vW.xz,uHome.xz)))discard;vec3 c=lin(vC)*mix(.05,3.4,vL)*(1.-.45*r*r)+lin(vC)*.04;gl_FragColor=show(haze(c,vW));}`;

export class Streets {
  /** j: the file, places: where the upright things are put, signals: which lamps are lit */
  constructor(j, places, land, scene, signals) {
    this.scene = scene; this.signals = signals; this.places = places; this.cells = new Map(); this.sets = new Map(); this.land = land;
    const cell = (x, z, f) => { const k = Math.floor(x / 256) * 4096 + Math.floor(z / 256); this.cells.has(k) || this.cells.set(k, []); this.cells.get(k).push(f); };
    const crossings = j.cross.map(([kind, x, z, h, w]) => [x, z, w / 2]), low = (x, z) => { let f = 1; for (const [cx, cz, r] of crossings) { const d = Math.hypot(x - cx, z - cz); if (d < r + 4) f = Math.min(f, .12 + .88 * sstep(r + 1.7, r + 3, d)); } return f; };
    for (const [k, on, off, p] of j.lines) { const l = new Line(p); if (k === 11) { const P = []; for (let i = 0; i < l.n; i++) P.push([l.x[i], l.z[i], l.h[i][0], l.h[i][1], l.s[i]]); cell(l.x[0], l.z[0], F => F.strip(P, -.055, .055, .016, .016, WHITE)); } else if (!on) for (let a = 0; a < l.L; a += 8) { const b = Math.min(l.L, a + 8), m = l.at((a + b) / 2); cell(m[0], m[1], F => F.strip(l.cut(a, b, 2), -.055, .055, .016, .016, k)); } else for (let a = off / 2; a + on < l.L; a += on + off) { const m = l.at(a + on / 2); cell(m[0], m[1], F => F.strip(l.cut(a, a + on, 1.5), -.06, .06, .016, .016, k)); } }
    for (const [sg, p] of j.pave) { const l = new Line(p), e = sg ? -sg : 1; for (let a = 0; a < l.L; a += 8) { const b = Math.min(l.L, a + 8), m = l.at((a + b) / 2); cell(m[0], m[1], F => {
      const P = l.cut(a, b, 1.6); for (const q of P) q.push(Math.min(low(q[0], q[1]), clamp(.1 + Math.min(q[4], l.L - q[4]) / 1.1))); const E = e * PAVE, I = e * (PAVE - .14), O = -e * PAVE, s = (x, y, yx, yy, k) => x < y ? F.strip(P, x, y, yx, yy, k) : F.strip(P, y, x, yy, yx, k);
      if (sg) { s(E, E + e * .012, .105, -.03, KERB); s(I, E, .105, .105, KERB); s(O, I, .035, .10, FLAG); } else s(O, E, .03, .03, FLAG); s(O - e * .10, O, -.05, sg ? .035 : .03, FLAG); }); } }
    for (const [kind, x, z, h, w, full] of j.stop) cell(x, z, F => {
      const a = full ? -w / 2 + .15 : .1, b = w / 2 - .1, row = (f, on, off, t) => { for (let u = a; u < b - .1; u += on + off) F.rect(x, z, h, u, Math.min(b, u + on), f, f + t, .017, WHITE); };
      if (kind === 0) { row(0, .6, .3, .2); row(-.5, .6, .3, .2); } else if (kind === 1) row(0, 1, 0, .4); else if (kind === 2) row(0, 1, 0, .25); else row(0, .5, .5, .2); });
    for (const [x, z, r] of j.mini) cell(x, z, F => { F.disc(x, z, r, .03, WHITE); for (let i = 0; i < 3; i++) for (let q = 0; q < 5; q++) { const a = i * 2.0944 + q * .16, R = r + 1.15; F.rect(x + Math.sin(a) * R, z + Math.cos(a) * R, a - Math.PI / 2, -.09, .09, -.2, .2, .017, WHITE); if (q === 0) for (const s of [-1, 1]) F.rect(x + Math.sin(a) * (R + s * .16), z + Math.cos(a) * (R + s * .16), a - Math.PI / 2 + s * .7, -.07, .07, -.22, .22, .017, WHITE); } });
    const lamps = [], lamp = (x, z, lift, cor, col, id, r) => { const c = Math.cos(id.h ?? 0), s = Math.sin(id.h ?? 0); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lamps.push({ x, z, lift, cor: id.fl ? cor : [cor[0] + c * u * r, cor[1] + v * r, cor[2] - s * u * r], col, u, v, id }); };
    for (const [kind, x, z, h, w, island, tactile] of j.cross) {
      cell(x, z, F => {
        if (kind === 0) { const n = Math.round(w / 1.1); for (let i = 0; i < n; i++) { const u = -w / 2 + (i + .25) * w / n; F.rect(x, z, h, u, u + w / n / 2, -1.4, 1.4, .017, WHITE); } for (const s of [1, -1]) for (let u = -w / 2 + .2; u < w / 2 - .4; u += 1) F.rect(x, z, h, u, u + .5, s * 2.5 - .1, s * 2.5 + .1, .017, WHITE); }
        if (kind === 1) for (const s of [1, -1]) for (let u = -w / 2 + .15; u < w / 2 - .1; u += .5) F.rect(x, z, h, u, u + .13, s * 1.4 - .065, s * 1.4 + .065, .018, WHITE);
        if (tactile || kind < 2) for (const s of [1, -1]) F.rect(x, z, h, s > 0 ? w / 2 + .14 : -w / 2 - .94, s > 0 ? w / 2 + .94 : -w / 2 - .14, -1.4, 1.4, .045, kind < 2 ? RED : BUFF); });
      if (kind === 0) for (const s of [1, -1]) { const c = Math.cos(h), n = Math.sin(h), l = s * (w / 2 + .42), f = -s * 1.75, X = x + c * l + n * f, Z = z - n * l + c * f; places.put(X, Z, (k, H) => { k.at(X, H(X, Z), Z, h); for (let i = 0; i < 8; i++) k.cyl(0, 0, i * .33 - (i ? 0 : .2), (i + 1) * .33, .045, .045, 8, i % 2 ? COL.white : COL.black, 0, 0, false); k.dome(0, 0, 2.8, .16, 10, [1, .56, .05]); k.dome(0, 0, 2.8, .16, 10, [1, .56, .05], 0, -1); }); lamp(X, Z, 2.8, [0, 0, 0], [1, .55, .06], { fl: 2 + (x * 7.3 % 1 + 1) % 1 }, .17); }
      if (island) places.put(x, z, (k, H) => { k.at(x, H(x, z), z, h); for (const s of [1, -1]) { k.box(-.55, .55, -.2, .11, s > 0 ? 1.4 : -2.9, s > 0 ? 2.9 : -1.4, COL.pale, 1); k.box(-.13, .13, .11, 1.05, s * 2.3 - .13, s * 2.3 + .13, COL.white); } });
    }
    for (const [x, z, h, w, g, ph, ped, full] of j.lights) for (const s of [1, -1]) {
      const c = Math.cos(h), n = Math.sin(h), l = s * (w / 2 + .45), X = x + c * l, Z = z - n * l, H0 = h + Math.PI, fx = Math.sin(H0), fz = Math.cos(H0);
      places.put(X, Z, (k, H) => { k.at(X, H(X, Z), Z, H0); k.cyl(0, 0, -.2, 3.35, .055, .055, 8, COL.steel); k.box(-.25, .25, 2.26, 3.44, .055, .075, COL.white); k.box(-.19, .19, 2.32, 3.38, .06, .24, COL.black); for (const y of [2.52, 2.85, 3.18]) { k.box(-.13, .13, y + .10, y + .125, .24, .42, COL.black); for (const u of [-.13, .11]) k.box(u, u + .02, y - .02, y + .1, .24, .36, COL.black); } if (ped) k.box(-.10, .10, .95, 1.2, -.16, -.05, [.86, .72, .1]); });
      [[3.18, [1, .06, .03], 'rb'], [2.85, [1, .52, .02], 'ab'], [2.52, [.03, 1, .42], 'g']].forEach(([y, col, st]) => lamp(X, Z, y, [fx * .245, 0, fz * .245], col, { h: H0, g, ph, st }, .1));
    }
    for (const [x, z, h, w, v] of j.limits) for (const s of [1, -1]) { const c = Math.cos(h), n = Math.sin(h), l = s * (w / 2 + .55), X = x + c * l, Z = z - n * l; places.put(X, Z, (k, H) => { k.at(X, H(X, Z), Z, h + Math.PI); k.cyl(0, 0, -.2, 2.5, .032, .032, 6, COL.steel); k.sign(-.3, .3, 1.88, 2.48, .04, places.sheet.r('limit ' + v)); k.disc(0, 2.18, .034, .3, COL.steel, 0, 14); }); }
    for (const [x, z, h] of j.lamps) places.put(x, z, (k, H) => { k.at(x, H(x, z), z, h); k.cyl(0, 0, -.2, 1.2, .09, .09, 8, COL.steel); k.cyl(0, 0, 1.2, 6, .06, .045, 8, COL.steel); k.beam([0, 5.95, 0], [0, 6.2, 1.1], .03, COL.steel); k.box(-.13, .13, 6.13, 6.24, .95, 1.6, COL.grey); });
    this.posts = j.lamps.map(([x, z, h]) => [x + Math.sin(h) * 1.25, z + Math.cos(h) * 1.25]); for (const [x, z] of this.posts) lamp(x, z, 6.1, [0, 0, 0], [1, .72, .38], { h: 0, fl: 3 }, .1);
    this.m = mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6 });
    const G = new THREE.BufferGeometry(), N = lamps.length, A = (k, f) => { const a = []; for (const q of lamps) a.push(...f(q)); G.setAttribute(k, new THREE.Float32BufferAttribute(a, a.length / Math.max(1, N))); }; if (N) { A('position', q => [q.x, q.lift, q.z]); A('cor', q => q.cor); A('tint', q => q.col); A('on', q => [q.u, q.v, q.id.fl === 3 ? -1 : q.id.fl || 0, 0]); const I = []; for (let i = 0; i < N; i += 4) I.push(i, i + 1, i + 2, i, i + 2, i + 3); G.setIndex(I); G.attributes.on.setUsage(THREE.DynamicDrawUsage); this.lampG = G; this.lamps = lamps; const m = new THREE.Mesh(G, mat({ side: THREE.DoubleSide, vertexShader: LV, fragmentShader: LF })); m.frustumCulled = false; scene.add(m); this.lampM = m; } this.was = '';
    land.on.push(t => this.set(t)); land.off.push(t => this.drop(t.k));
  }
  drop(k) { const m = this.sets.get(k); if (m) { this.scene.remove(m); m.geometry.dispose(); this.sets.delete(k); } }
  set(t) { const l = this.cells.get(t.k); if (!l) return; this.drop(t.k); const F = new Flat(); for (const f of l) f(F); if (!F.i.length) return; const g = F.geo(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x + 128, this.land.height(t.x + 128, t.z + 128), t.z + 128), 260); const m = new THREE.Mesh(g, this.m); m.renderOrder = 2; this.scene.add(m); this.sets.set(t.k, m); }
  /** the lamps, only when something changes */
  update() { if (!this.lampG) return; let now = ''; const st = new Map(); for (const [g, q] of this.signals.groups) for (let p = 0; p < q.n; p++) { const s = this.signals.state(g, p); st.set(g * 8 + p, s); now += s; } const dark = U.uNight.value > .35; now += dark; if (now === this.was) return; this.was = now; const a = this.lampG.attributes.on; this.lamps.forEach((q, i) => { if (q.id.fl === 3) a.array[i * 4 + 2] = dark ? 3 : -1; else if (!q.id.fl) a.array[i * 4 + 2] = q.id.st.includes(st.get(q.id.g * 8 + q.id.ph)) ? 1 : 0; }); a.needsUpdate = true; }
}
