// How trees and hedges are built and lit. Near: trunk, branches and cards of real leaf shapes, every leaf tilted its own way.
// Farther off: photographs of those same trees, taken from eight sides when the page starts, lit afresh in every picture.
import { THREE, U, mat, rng, clamp } from './gl.js';
import { LAND } from './land.js';
const V = THREE.Vector3;
export const VIEWS = 8, ROWS = 5, WIDE = 1.34, TALL = 1.1;   // photographs: sides, kinds, margin across and above

/** four kinds of twig, 512 px each (fine: 1024, with more and smaller leaves): oak, beech, conifer, hawthorn. Red and green: tilt of the leaf; blue: brightness; alpha: leaf or air */
function twigs(fine) {
  const S = fine ? 1024 : 512, Z = S / 512 * (fine ? .60 : .82), c = document.createElement('canvas'); c.width = S * 4; c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), R = rng(77), col = (x, y, l) => `rgb(${128 + 127 * clamp(x, -1, 1) | 0},${128 + 127 * clamp(y, -1, 1) | 0},${255 * clamp(l) | 0})`;
  const leaf = (x, y, a, len, w, lum, lobes = 0) => { const tx = (R() - .5) * 1.1, ty = (R() - .5) * 1.1, cs = Math.cos(a), sn = Math.sin(a); for (const s of [1, -1]) { g.beginPath(); g.moveTo(x, y); const n = 12; for (let i = 1; i <= n; i++) { const t = i / n, q = s * w * Math.sin(Math.PI * Math.pow(t, .8)) * (lobes ? .78 + .30 * Math.cos(t * Math.PI * 2 * lobes) : 1), u = t * len; g.lineTo(x + cs * u - sn * q, y + sn * u + cs * q); } g.closePath(); g.fillStyle = col(tx - sn * s * .38, ty + cs * s * .38, lum * (s > 0 ? 1 : .9)); g.fill(); } g.strokeStyle = col(tx, ty, lum * 1.25); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cs * len * .9, y + sn * len * .9); g.stroke(); };
  const stem = (x0, y0, x1, y1, w) => { g.strokeStyle = col(0, 0, .30); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const cluster = (k, n, len, wid, lobes, spread) => { g.save(); g.beginPath(); g.rect(k * S + 3, 3, S - 6, S - 6); g.clip(); const X = k * S + S / 2, Y = S / 2, arms = 9, tips = [];
    // forked, so that a card reads as a spray of small leaves and never as one big one
    for (let i = 0; i < arms; i++) { const a = i / arms * 6.283 + R() * .6, l = S * (.17 + R() * .25), arm = (x, y, b, m, w) => { stem(x, y, x + Math.cos(b) * m, y + Math.sin(b) * m, w); for (let j = 1; j <= 5; j++) tips.push([x + Math.cos(b) * m * j / 5, y + Math.sin(b) * m * j / 5, b]); }; arm(X, Y, a, l, 3 * S / 512); for (const f of [.45, .75]) for (const q of [1, -1]) arm(X + Math.cos(a) * l * f, Y + Math.sin(a) * l * f, a + q * (.55 + R() * .4), S * (.07 + R() * .09), 2 * S / 512); }
    for (let i = 0; i < n; i++) { const t = tips[R() * tips.length | 0], f = i / n, a = t[2] + (R() - .5) * 2.6; leaf(t[0] + (R() - .5) * spread, t[1] + (R() - .5) * spread, a, len * (.7 + R() * .5), wid * (.75 + R() * .5), .42 + .42 * f + (R() - .5) * .22, lobes); } g.restore(); };
  const lot = fine ? 2.5 : 1.35; cluster(0, 330 * lot, 50 * Z, 15 * Z, 2, 92 * S / 512); cluster(1, 370 * lot, 42 * Z, 13 * Z, 0, 92 * S / 512);
  // a bough of fir: the stem runs from the edge v = 0, side sprigs lean forward, short needles stand close along all of them
  g.save(); g.beginPath(); g.rect(2 * S + 3, 0, S - 6, S - 3); g.clip(); const X = 2.5 * S, u_ = S / 512, sprig = (x0, y0, a, len, l, lum, side) => { const cs = Math.cos(a), sn = Math.sin(a), n = Math.round(len / (2.7 * u_)); stem(x0, y0, x0 + cs * len, y0 + sn * len, 2.6 * u_); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + cs * len * t, y = y0 + sn * len * t; if (side && len > 80 * u_ && i % 15 === 9 && t < .8) for (const s of [1, -1]) sprig(x, y, a + s * .7, len * .34 * (1 - t * .5), l * .85, lum * 1.05, false); for (const s of [1, -1]) { const b = a + s * (.55 + R() * .45), q = l * (1 - t * .35) * (.75 + R() * .5); g.strokeStyle = col(Math.cos(b) * .6, Math.sin(b) * .6, lum * (.55 + .55 * t + (R() - .5) * .5)); g.lineWidth = 2.1 * u_; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); g.stroke(); } } };
  for (let i = 0; i < 11; i++) { const t = .02 + i * .082, w = S * .50 * (1 - t * .78) * (.82 + R() * .3); for (const s of [1, -1]) sprig(X, S * t, Math.PI / 2 - s * (.98 - t * .30 + (R() - .5) * .16), w, 10 * u_, .52 + .36 * t, true); } sprig(X, 0, Math.PI / 2, S * .95, 12 * u_, .74, false); g.restore();
  cluster(3, 400 * lot, 34 * Z, 12.5 * Z, 1, 118 * S / 512);
  const im = g.getImageData(0, 0, S * 4, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 6) { d[i] = d[i + 1] = 128; d[i + 2] = 130; d[i + 3] = 0; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S * 4, S); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** numbers of one plant. A corner stands at position * (radius, height, radius) + ofs * size, so leaves keep their shape on slim and on wide trees */
class Shape {
  d = { position: [], ofs: [], normal: [], tang: [], bita: [], uv: [], part: [] }; id = []; n = 0;
  put(p, o, n, t, b, u, v, kind, ao) { const d = this.d; d.position.push(...p); d.ofs.push(...o); d.normal.push(...n); d.tang.push(...t); d.bita.push(...b); d.uv.push(u, v); d.part.push(kind, ao); return this.n++; }
  /** a card with a twig on it: middle, way across, way along, half sizes, light normal, cell */
  card(p, t, b, w, h, n, cell, ao, hang = false) { const k = this.n; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const yy = hang ? y + 1 : y; this.put(p, [0, 1, 2].map(i => t[i] * x * w + b[i] * yy * h), n, t, b, (cell + .5 + x * .494) / 4, .5 + y * .494, 1, ao); } this.id.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  /** a branch: points and thicknesses (in sizes) */
  limb(pts, sides, len = 3) { let k0 = this.n; const rows = pts.length; for (let j = 0; j < rows; j++) { const [p, r] = pts[j], q = pts[Math.min(rows - 1, j + 1)][0], o = pts[Math.max(0, j - 1)][0], a = new V((q[0] - o[0]) * 1, (q[1] - o[1]) * 3, (q[2] - o[2]) * 1).normalize(), e = new V(Math.abs(a.y) > .8 ? 1 : 0, Math.abs(a.y) > .8 ? 0 : 1, 0).cross(a).normalize(), f = new V().crossVectors(a, e); for (let i = 0; i <= sides; i++) { const g = i / sides * 6.2832, n = e.clone().multiplyScalar(Math.cos(g)).addScaledVector(f, Math.sin(g)).toArray(); this.put(p, n.map(x => x * r), n, f.toArray(), a.toArray(), i / sides, j / rows * len, 0, clamp(1 - p[1] * .9, .35)); } } const s = sides + 1; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < sides; i++) { const a = k0 + j * s + i; this.id.push(a, a + 1, a + s, a + 1, a + s + 1, a + s); } }
  ball(c, r, ry, ao) { const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, k = this.n; for (let i = 0; i < a.count; i++) { const v = [a.getX(i), a.getY(i), a.getZ(i)]; this.put([c[0] + v[0] * r, Math.max(-.02, c[1] + v[1] * ry), c[2] + v[2] * r], [0, 0, 0], v, [1, 0, 0], [0, 1, 0], .5, .5, 2, ao); this.id.push(k + i); } }
  geo() { const g = new THREE.InstancedBufferGeometry(); for (const k in this.d) g.setAttribute(k, new THREE.Float32BufferAttribute(this.d[k], k === 'uv' || k === 'part' ? 2 : 3)); g.setIndex(this.id); return g; }
}
/** a crown is a heap of lobes; branches run to their middles, and the twigs sit around their outsides */
function broad(R, o) {
  const s = new Shape(), L = [], m = [0, o.mid, 0]; for (let i = 0; i < o.lobes; i++) { const u = i / o.lobes, a = i * 2.4 + R() * .6, y = o.low + (o.top - o.low) * Math.pow(u, .85) + (R() - .5) * .05, w = Math.sin(Math.PI * clamp((y - o.low * .55) / (1.04 - o.low * .55), .06, .97)) ** .75, q = u > .93 ? .1 : (.52 + R() * .2) * w, r = o.lobe * (.8 + R() * .4) * (.62 + .45 * w); L.push([Math.cos(a) * q, y, Math.sin(a) * q, r, r * .36]); }
  const lean = [(R() - .5) * .12, (R() - .5) * .12], up = y => [lean[0] * y * y, y, lean[1] * y * y]; s.limb([[up(-.02), o.stem * 1.9], [up(.035), o.stem * 1.12], [up(.16), o.stem * .9], [up(.42), o.stem * .62], [up(.72), o.stem * .28], [up(.9), .006]], 8, 6);
  for (const [x, y, z, r] of L) { const b = clamp(y - .10 - R() * .10, .12, .7), p = up(b), k = (t, h) => [p[0] + (x - p[0]) * t, b + (y - b) * h, p[2] + (z - p[2]) * t]; s.limb([[p, o.stem * .42], [k(.45, .35), o.stem * .30], [k(1, 1), o.stem * .10]], 5, 3); for (let i = 0; i < 3; i++) { const a = R() * 6.28, e = [x + Math.cos(a) * r * .75, y + (R() - .3) * r * .26, z + Math.sin(a) * r * .75]; s.limb([[[x, y, z], o.stem * .12], [e, .004]], 3, 1); } }
  const all = L.reduce((q, l) => q + l[3] * l[3], 0); for (const [x, y, z, r, ry] of L) { const n = Math.round(o.cards * r * r / all); for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + .5) / n, a = i * 2.39996 + R(), q = Math.sqrt(1 - u * u), d = new V(Math.cos(a) * q, u * .95 + .08, Math.sin(a) * q), f = .72 + R() * .36, p = [x + d.x * r * f, y + d.y * ry * f, z + d.z * r * f]; if (p[1] < .10) continue;
    let deep = 1; for (const [X, Y, Z, r2, ry2] of L) { const e = Math.hypot((p[0] - X) / r2, (p[1] - Y) / ry2, (p[2] - Z) / r2); if (e < .62) deep = 0; else if (e < 1) deep = Math.min(deep, (e - .62) / .38); } if (deep < .02 && R() < .8) continue;
    const face = d.clone().add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(1.3)).normalize(), t = new V(R() - .5, (R() - .5) * .5, R() - .5).cross(face).normalize(), b = new V().crossVectors(face, t), n2 = new V(p[0], (p[1] - m[1]) * 2.6, p[2]).normalize().multiplyScalar(.55).addScaledVector(d, .75).add(new V(0, .12, 0)).normalize(), w = o.leaf * (.75 + R() * .55), ao = clamp((.30 + .70 * deep) * (.62 + .45 * clamp((p[1] - o.low * .6) / .55)) * (.72 + .30 * (d.y * .5 + .5) + .1)); s.card(p, t.toArray(), b.toArray(), w, w, n2.toArray(), o.cell, ao); } } return s.geo();
}
function conifer(R) {
  const s = new Shape(); s.limb([[[0, -.02, 0], .075], [[0, .04, 0], .052], [[0, .5, 0], .03], [[0, .98, 0], .004]], 7, 6); const wide = y => Math.pow(1 - y, .78) * 1.10 + .05;
  for (let k = 0; k < 25; k++) { const y0 = .08 + Math.pow(k / 25, .94) * .89, r = wide(y0), n = Math.round(5 + 6 * (1 - y0)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 1.7 + R() * .6, y = y0 + (R() - .5) * .035, d = new V(Math.sin(a), 0, Math.cos(a)), l = r * (.74 + R() * .40), low = .20 + .22 * (1 - y0) + R() * .14, t = new V(d.z, (R() - .5) * .7, -d.x).normalize(), at = q => [d.x * l * q, y - l * q * low * .16 * (1.25 - .5 * q), d.z * l * q], light = d.clone().multiplyScalar(.75).add(new V(0, .62, 0)).normalize().toArray();
    for (const [q, m, fall, ao] of [[.10, .62, low, .34 + .22 * R()], [.46, .56, low * .45, .66 + .34 * R()]]) { const b = d.clone().add(new V(0, -fall, 0)).normalize(), z = .5 * m * l / 1.35; s.card(at(q), t.toArray(), b.toArray(), z * .74, z, light, 2, ao, true); } } }
  for (let i = 0; i < 4; i++) { const a = i * 1.57, d = new V(Math.sin(a), 0, Math.cos(a)); s.card([0, .93, 0], [d.z, 0, -d.x], d.clone().multiplyScalar(.28).add(new V(0, 1, 0)).normalize().toArray(), .10, .17, [d.x * .5, .8, d.z * .5], 2, .95, true); } return s.geo();
}
/** a bush: a few uneven heaps that reach the ground, with shoots sticking out */
function hedge(R) {
  const s = new Shape(), L = [[0, .34, 0, .62, .46], [.42, .24, .16, .50, .34], [-.38, .28, .24, .50, .36], [-.10, .22, -.46, .52, .32], [.30, .40, -.28, .42, .34], [-.30, .46, -.12, .36, .32]]; for (const [x, y, z, r, ry] of L) s.ball([x, y - .06, z], r * .60, ry * .62, .22);
  for (const [x, y, z, r, ry] of L) for (let i = 0; i < 22; i++) { const u = 1 - 1.75 * (i + .5) / 22, a = i * 2.39996 + R(), q = Math.sqrt(Math.max(0, 1 - u * u)), d = new V(Math.cos(a) * q, u, Math.sin(a) * q), f = .84 + R() * .26, p = [x + d.x * r * f, Math.max(.05, y + d.y * ry * f), z + d.z * r * f]; if (L.some(l => Math.hypot((p[0] - l[0]) / l[3], (p[1] - l[1]) / l[4], (p[2] - l[2]) / l[3]) < .62)) continue; const g = d.clone().add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(1.2)).normalize(), t = new V(R() - .5, R() - .5, R() - .5).cross(g).normalize(), b = new V().crossVectors(g, t), w = .27 + R() * .15; s.card(p, t.toArray(), b.toArray(), w, w, d.clone().multiplyScalar(.8).add(new V(p[0] * .5, .30, p[2] * .5)).normalize().toArray(), 3, clamp(.34 + .72 * clamp(p[1] * 1.15) + (R() - .5) * .18)); }
  return s.geo(); }

/** a piece of clipped hedge that runs along x: twigs over both flanks and the top, thin at the foot, a few shoots above */
function clipped(R) {
  const s = new Shape(), one = (x, y, z, d, w, ao, end = 0) => { const g = (end ? new V(end, .15, d.z * .55) : d.clone()).add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(1.1)).normalize(), t = new V(R() - .5, R() - .5, R() - .5).cross(g).normalize(), b = new V().crossVectors(g, t); s.card([x, y, z], t.toArray(), b.toArray(), w, w, d.clone().add(new V(x * .15, .22, 0)).normalize().toArray(), 3, ao); };
  for (const q of [1, -1]) for (let i = 0; i < 40; i++) { const y = .05 + .86 * ((i % 6) + R()) / 6, x = (((i * .618) % 1) - .5) * 1.9 + (R() - .5) * .2; one(x, y, q * (.86 + R() * .20 - Math.max(0, y - .72) * .9), new V(0, .12 + Math.max(0, y - .6) * .9, q).normalize(), .25 + R() * .12, clamp(.30 + .72 * y + (R() - .5) * .2), i % 5 < 2 ? (i % 2 ? 1 : -1) : 0); }   // some look along the hedge, for whoever rides beside it
  for (let i = 0; i < 24; i++) one((((i * .618) % 1) - .5) * 1.9, .93 + R() * .09 + (R() < .15 ? .07 : 0), (((i * .382) % 1) - .5) * 1.35, new V(0, 1, 0), .24 + R() * .12, .86 + R() * .14); return s.geo(); }

// soft leaf edges: alpha chooses how many samples of a pixel are covered, and the picture itself stays solid
const SOFT = { alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
export const kindOf = (h, r, dice) => h / r > 6 ? 3 : dice % 3;   // the shader below decides the same way
export const COLOUR = `
float h1(float x){return fract(sin(x*91.345)*47453.5);}
float kindOf(float h,float r,float sd){return h/r>6.?3.:mod(floor(sd*65536.+.5),3.);}
vec3 leafc(float k,float sd){float t=h1(sd),u=h1(sd+.37);vec3 g=k<.5?mix(vec3(.31,.42,.13),vec3(.40,.50,.16),t):k<1.5?mix(vec3(.33,.46,.14),vec3(.45,.55,.19),t):k<2.5?mix(vec3(.42,.52,.20),vec3(.52,.57,.22),t):k<3.5?mix(vec3(.17,.29,.15),vec3(.24,.35,.18),t):mix(vec3(.31,.42,.16),vec3(.42,.50,.20),t);
  if(k<2.5){g=mix(g,vec3(.54,.51,.17),step(.88,u)*.6);if(k>.5&&k<1.5)g=mix(g,vec3(.36,.18,.15),step(.95,u)*.85);}return lin(g)*(.85+.3*h1(sd+.7));}
vec3 barkc(float k){return lin(k>1.5&&k<2.5?vec3(.66,.64,.60):vec3(.40,.35,.29));}
vec3 foliage(vec3 w,vec3 n,vec3 alb,float lum,float ao,float leaf,float sun){vec3 v=normalize(cameraPosition-w);float s=sun*mix(1.,.25+.85*ao,leaf),o=mix(.35+.65*ao,.22+.85*ao,leaf);
  float thru=leaf*(pow(max(dot(-v,uSun),0.),4.)*.65+max(-dot(n,uSun),0.)*.32)*s;vec3 c=alb*lum*(light(n,s,o)+uSunC*vec3(.78,.94,.29)*thru);
  return c+shine(n,v,mix(.85,.50,leaf),.04,s*(.10+lum*.32),o*.12)*mix(.4,1.,leaf);}
`;
const NEARV = `
attribute vec3 iP,iS,ofs,tang,bita;attribute vec2 part;uniform vec4 uBand;uniform float uKind,uBake;varying vec3 vW,vN,vT,vB,vC;varying vec2 vU,vQ,vK;varying float vS;
void main(){vec3 o=iP;float h=iS.x,r=iS.y,sd=iS.z,d=distance(o.xz,uHome.xz);vK=vec2(1.,1.-smoothstep(uBand.x,uBand.y,d));
  if(uBake<.5&&vK.y<=0.){gl_Position=vec4(0.,0.,-9.,1.);vW=vN=vT=vB=vC=vec3(0.);vU=vQ=vec2(0.);vS=0.;return;}
  float a=uBake>.5?0.:sd*6.283,c=cos(a),s=sin(a),z=mix(r,h*.33,.5);mat2 m=mat2(c,s,-s,c);vec3 p=position*vec3(r,h,r)+ofs*z;
  if(uBake<.5){float sway=sin(uTime*1.3+o.x*.13+o.z*.1)*.010+sin(uTime*2.9+sd*40.)*.004;p.xz+=vec2(1.,.6)*sway*p.y*p.y/h;if(part.x>.5&&part.x<1.5)p+=ofs*sin(uTime*3.7+position.x*50.+position.y*30.+sd*9.)*.035*z;}
  p.xz=m*p.xz;vW=o+p;vN=normal;vN.xz=m*vN.xz;vT=tang;vT.xz=m*vT.xz;vB=bita;vB.xz=m*vB.xz;vU=uv;vQ=part;vC=part.x<.5?barkc(uKind):leafc(uKind,sd);
  vS=uBake>.5?1.:mix(texture2D(uFC,(o.xz-uFarO)/(uFar.xy*uFar.z)).a,1.,.45);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const NEARF = `
varying vec3 vW,vN,vT,vB,vC;varying vec2 vU,vQ,vK;varying float vS;uniform sampler2D uTwig;uniform float uBake;
void main(){float k=ign(gl_FragCoord.xy),d=distance(vW,cameraPosition);if(uBake<.5){if(1.-k>=vK.y+.0001)discard;if(k<1.-smoothstep(.9,2.6,d))discard;}
  vec3 n=normalize(vN);float leaf=step(.5,vQ.x),lum=1.,ao=vQ.y,A=1.;
  if(vQ.x>.5&&vQ.x<1.5){vec4 t=texture2D(uTwig,vU);vec2 px=vU*vec2(textureSize(uTwig,0));float lod=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));A=t.a*(1.+lod*.22);A=uBake>.5?step(.5,A):clamp((A-.5)/max(fwidth(A),.02)+.5,0.,1.);if(A<.05)discard;
    vec2 q=(t.rg*2.-1.)*(1.-min(lod*.12,.6));n=normalize(n+(normalize(vT)*q.x+normalize(vB)*q.y)*.95);lum=.35+t.b*1.15;}
  else if(leaf<.5){float g=texture2D(uNoise,vec2(vU.x*1.5,vU.y*.22)).r,g2=texture2D(uNoise,vec2(vU.x*1.5+.02,vU.y*.22)).r,b=texture2D(uNoise,vU*vec2(.7,1.3)).g;n=normalize(n+normalize(vT)*(g-g2)*5.);lum=(.55+.8*g)*(.8+.4*b);}
  else{vec4 t=texture2D(uTwig,vec2(.875,.5)+fract(vec2(vW.x+vW.z,vW.y)*.9)*vec2(.12,.45)*vec2(1.,1.));lum=.25+t.b*.6*t.a;n=normalize(n+vec3(t.r-.5,t.g-.5,.0)*t.a);}
  if(uBake>1.5){gl_FragColor=vec4(lum*.5,ao,leaf,1.);return;}if(uBake>.5){gl_FragColor=vec4(n*.5+.5,1.);return;}
  gl_FragColor=vec4(show(haze(foliage(vW,n,vC,lum,ao,leaf,mix(.30,1.,sunlit(vW+uSun*.7,1.))*vS),vW)).rgb,A);}`;
const PHOTOV = `
attribute vec3 iP,iS;uniform vec4 uBand;uniform float uRow;varying vec3 vW,vC,vD;varying vec4 vU;varying vec3 vM;varying vec2 vK;varying float vS;
void main(){vec3 o=iP;float h=iS.x,r=iS.y,sd=iS.z,d=distance(o.xz,uHome.xz);vK=vec2(smoothstep(uBand.x,uBand.y,d),1.-smoothstep(uBand.z,uBand.w,d));
  if(vK.x<=0.||vK.y<=0.){gl_Position=vec4(0.,0.,-9.,1.);vW=vC=vD=vM=vec3(0.);vU=vec4(0.);vS=0.;return;}
  float a=sd*6.283,c=cos(a),s=sin(a),row=uRow<0.?kindOf(h,r,sd):uRow;vec2 e=normalize(cameraPosition.xz-o.xz),l=vec2(c*e.x+s*e.y,-s*e.x+c*e.y);float f=mod(atan(l.x,l.y)/6.28318*${VIEWS}.+${VIEWS}.,${VIEWS}.),i=floor(f);
  vW=o+vec3(e.y,0.,-e.x)*position.x*r*${WIDE}+vec3(0.,(position.y*${TALL}-.03)*h,0.);vec2 u=vec2(position.x*.5+.5,position.y);
  vU=vec4((i+u.x)/${VIEWS}.,(row+u.y)/${ROWS}.,(mod(i+1.,${VIEWS}.)+u.x)/${VIEWS}.,smoothstep(.25,.75,f-i));vM=vec3(c,s,row);vC=leafc(row,sd);vD=barkc(row);
  vS=mix(texture2D(uFC,(o.xz-uFarO)/(uFar.xy*uFar.z)).a,1.,.45);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const PHOTOF = `
varying vec3 vW,vC,vD;varying vec4 vU;varying vec3 vM;varying vec2 vK;varying float vS;uniform sampler2D uPN,uPA;
void main(){float k=ign(gl_FragCoord.xy);if(k>=vK.x||1.-k>=vK.y+.0001)discard;vec4 n0=mix(texture2D(uPN,vU.xy),texture2D(uPN,vU.zy),vU.w);vec2 px=vU.xy*vec2(${VIEWS * 256}.,${ROWS * 256}.);float lod=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));float A=n0.a*(1.+lod*.16);A=clamp((A-.44)/max(fwidth(A),.05)+.5,0.,1.);if(A<.05)discard;
  vec4 q=mix(texture2D(uPA,vU.xy),texture2D(uPA,vU.zy),vU.w);q/=max(q.a,.05);vec3 n=normalize(n0.rgb/max(n0.a,.05)*2.-1.);n.xz=vec2(vM.x*n.x-vM.y*n.z,vM.y*n.x+vM.x*n.z);
  gl_FragColor=vec4(show(haze(foliage(vW,n,mix(vD,vC,q.b),q.r*2.,q.g,q.b,vS),vW)).rgb,A);}`;

/** everything the woods are made of */
export function nursery(renderer, bands, fine) {
  const R = rng(5), S = [broad(R, { lobes: 11, low: .30, top: .86, mid: .5, lobe: .50, cards: 460, leaf: .17, stem: .075, cell: 0 }), broad(R, { lobes: 12, low: .26, top: .90, mid: .5, lobe: .44, cards: 460, leaf: .155, stem: .055, cell: 1 }), broad(R, { lobes: 14, low: .24, top: .92, mid: .52, lobe: .34, cards: 400, leaf: .15, stem: .042, cell: 1 }), conifer(R), hedge(R), clipped(R)];
  const uTwig = { value: twigs(fine) }, near = S.map((_, k) => mat({ vertexShader: LAND + COLOUR + NEARV, fragmentShader: COLOUR + NEARF, side: THREE.DoubleSide, uniforms: { uBand: { value: new THREE.Vector4(...(k < 4 ? bands.near : bands.bushNear)) }, uKind: { value: Math.min(k, 4) }, uBake: { value: 0 }, uTwig } }));
  // the photographs
  const px = 256, mk = () => { const t = new THREE.WebGLRenderTarget(VIEWS * px, ROWS * px, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); return t; }, PN = mk(), PA = mk(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .1, 200), sc = new THREE.Scene(), old = renderer.autoClear; renderer.autoClear = false;
  for (const [T, bake] of [[PN, 1], [PA, 2]]) { renderer.setRenderTarget(T); renderer.setClearColor(0, 0); T.viewport.set(0, 0, VIEWS * px, ROWS * px); T.scissorTest = false; renderer.setRenderTarget(T); renderer.clear(); for (let k = 0; k < ROWS; k++) { const [h, r] = [[12, 4], [13, 4], [12, 3.6], [14, 2.3], [1.7, 1]][k], g = S[k], G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const n in g.attributes) G.setAttribute(n, g.attributes[n]); G.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(3), 3)); G.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array([h, r, .5]), 3)); G.instanceCount = 1; const m = new THREE.Mesh(G, near[k]); m.frustumCulled = false; near[k].uniforms.uBake.value = bake; sc.add(m);
      cam.left = -r * WIDE; cam.right = r * WIDE; cam.bottom = -.03 * h; cam.top = (TALL - .03) * h; cam.updateProjectionMatrix(); for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * 6.283185; cam.position.set(Math.sin(a) * 60, 0, Math.cos(a) * 60); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); T.viewport.set(v * px, k * px, px, px); T.scissor.set(v * px, k * px, px, px); T.scissorTest = true; renderer.setRenderTarget(T); renderer.render(sc, cam); } sc.remove(m); near[k].uniforms.uBake.value = 0; } T.viewport.set(0, 0, VIEWS * px, ROWS * px); T.scissorTest = false; }
  for (const m of near) { Object.assign(m, SOFT); m.needsUpdate = true; } renderer.setRenderTarget(null); renderer.autoClear = old; const q = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), photo = (band, row) => mat({ vertexShader: LAND + COLOUR + PHOTOV, fragmentShader: COLOUR + PHOTOF, side: THREE.DoubleSide, ...SOFT, uniforms: { uBand: { value: new THREE.Vector4(...band) }, uRow: { value: row }, uPN: { value: PN.texture }, uPA: { value: PA.texture } } });
  return { shapes: S, near, twig: uTwig, card: q, tree: photo(bands.tree, -1), bush: photo(bands.bush, 4), PN, PA };
}
