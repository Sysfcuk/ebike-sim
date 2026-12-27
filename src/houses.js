// Houses, sheds, churches and field walls, from the map's outlines with eaves and ridges measured by the scan.
import { THREE, U, mat } from './gl.js';
import { NEAR, FAR, TILE } from './land.js';
import { Solid, trim } from './union.js';
import { remade } from './sites.js';
// vertex: position, normal, face = (metres along, metres up, width of the face, height of the wall), look = (kind of face, dice, kind of house, front)
// kind of face: 0 wall, 1 slates, 2 plain stone (chimney, field wall)
const VS = `attribute vec4 face,look;varying vec3 vW,vN;varying vec4 vF,vL;void main(){vW=position;vN=normal;vF=face;vL=look;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const SHADE = `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 stone(float s){return mix(mix(vec3(.80,.70,.52),vec3(.86,.80,.68),fract(s*7.3)),mix(vec3(.90,.88,.82),vec3(.74,.62,.50),step(.92,fract(s*3.7))),step(.62,fract(s*5.1)));}
vec3 slate(float s){return mix(vec3(.46,.42,.36),mix(vec3(.40,.38,.38),vec3(.58,.36,.27),step(.72,fract(s*9.1))),step(.45,fract(s*2.3)));}`;
const FS = SHADE + `varying vec3 vW,vN;varying vec4 vF,vL;
void main(){float d=distance(vW.xz,uHome.xz),k=ign(gl_FragCoord.xy);if(k<smoothstep(${NEAR - 40}.,${NEAR + 60}.,d))discard;if(k<1.-smoothstep(.8,2.2,distance(vW,cameraPosition)))discard;
  vec3 n=normalize(vN);float far=distance(vW,cameraPosition),s=vL.y;vec2 u=vF.xy;vec4 t=texture2D(uNoise,vec2(u.x+s*31.,u.y)*.11),t2=texture2D(uNoise,vec2(u.x+s*17.,u.y)*.7);vec3 c,lit_=vec3(0.);float gloss=0.,hh=0.,rough=.8;vec2 px=fwidth(u);float fd=exp(-far*.012)*(1.-smoothstep(.03,.12,max(px.x*.5,px.y)));vec4 so=texture2D(uSoil,vec2(u.x+s*13.,u.y)*.8);
  if(vL.x>.5&&vL.x<1.5){c=slate(s);float row=u.y/.32,id=floor(row),f=fract(row);rough=.55;hh=(1.-f)*.030*smoothstep(0.,.07,f)+h2(vec2(floor(u.x/.36+id*.5),id+.5))*.010+so.b*.006-.012*(1.-smoothstep(0.,.05,min(fract(u.x/.36+id*.5),1.-fract(u.x/.36+id*.5))));c*=.86+.3*h2(vec2(floor(u.x/.36+id*.5),id))*fd+.2*(t.r-.4);c*=1.-.35*(1.-smoothstep(0.,.14,f))*fd;c=mix(c,vec3(.47,.50,.28),smoothstep(.62,.85,t.g)*.4);}
  else{c=vL.x>1.5?vec3(.70,.63,.50):stone(s);bool ren=vL.x<.5&&vL.z<1.5&&fract(s*11.3)>.70;float st=fract(s*23.7);
    bool big=vL.x<.5&&vL.z>1.5&&vL.z<2.5,br=big&&st>.45;if(br)c=mix(vec3(.62,.42,.32),vec3(.66,.50,.38),fract(s*31.));
    if(ren){c=mix(mix(vec3(.90,.86,.75),vec3(.94,.93,.89),fract(s*17.1)),vec3(.90,.80,.70),step(.86,fract(s*41.3)));float sn=texture2D(uNoise,vec2(u.x*.55+s*9.,u.y*.045)).r;c*=1.-.05*smoothstep(.45,.80,sn);hh=so.b*.007;c*=.94+.10*so.b;rough=.85;}
    else{float hy=br?.078:.165+.05*fract(s*5.7),yy=u.y+.04*sin(u.y*3.7+s*40.)+.015*sin(u.x*1.7+s*9.),row=yy/hy,id=floor(row),ln=br?.235:.27+.20*h2(vec2(id,s+3.));vec2 b=vec2((u.x+(so.b-.5)*.03)/ln+h2(vec2(id,s))*7.,row),f=fract(b);float e=min(min(f.x,1.-f.x)*ln,min(f.y,1.-f.y)*hy),jo=smoothstep(.003,.022,e+(so.g-.5)*.012),a=h2(floor(b)),g=h2(floor(b)+7.);c*=1.+(a-.5)*.27*fd;c=mix(c,c*vec3(1.05,.93,.77),step(.82,g)*.5*fd);c=mix(mix(c,vec3(.80,.75,.64),.5),c,mix(1.,jo,.42*fd));hh=jo*.018+so.b*.014+(a-.5)*.011;c*=.86+.28*so.b;}c*=.9+.25*(t.r-.35);c*=mix(.72,1.,smoothstep(0.,.9,u.y+t2.r*.5));
    if(vL.x<.5&&(vL.z<.5||vL.z>1.5)){ // windows and a door
      bool church=vL.z>2.5&&vL.z<3.5;float w=vF.z,cols=max(1.,floor(w/(church?3.4:big?3.7:2.9))),cw=w/cols,x=fract(u.x/cw)*cw-cw*.5,ci=floor(u.x/cw),fh=church?max(vF.w,3.):big?3.1:2.55,fl=floor(u.y/fh),y=u.y-fl*fh;vec2 hs=church?vec2(.5,min(1.5,fh*.30)):big?vec2(1.15,.80):st<.35?vec2(.55,.62):st<.6?vec2(.50,.74):st<.8?vec2(.68,.54):vec2(.48,.72);float cy=church?min(2.6,fh*.5):big?1.7:1.5;bool fits=(fl+1.)*fh<vF.w+.35&&w>2.4;
      float door=vL.w>.5&&fl<.5&&abs(ci-floor(cols*.5))<.5&&!church?1.:0.;if(door>.5){hs=vec2(.48,1.02);cy=1.02;}
      float top=church?max(0.,abs(x)*1.2):0.;vec2 q=abs(vec2(x,y-cy))-hs+vec2(0.,top*step(cy,y));float e=max(q.x,q.y),aa=max(fwidth(u.x)+fwidth(u.y),.004);float has=fits&&h2(vec2(ci+fl*7.,s*91.))>.12||door>.5?1.:0.;
      if(has>.5){float fr=1.-smoothstep(-aa,aa,e-.11);c=mix(c,c*1.18+.04,fr);float in_=1.-smoothstep(-aa,aa,e);if(door>.5){float dq=fract(s*13.7);vec3 dc=dq<.25?vec3(.16,.27,.20):dq<.45?vec3(.13,.18,.29):dq<.6?vec3(.42,.12,.11):dq<.8?vec3(.47,.52,.50):vec3(.86,.85,.80);c=mix(c,dc,in_);hh=mix(hh,.012*step(.06,abs(x))*step(.09,abs(fract(y*1.05+.02)-.5)),in_);rough=mix(rough,.35,in_);}else{vec2 gr=big?vec2(4.,2.):st<.35?vec2(2.):st<.6?vec2(3.,4.):st<.8?vec2(3.,1.):vec2(1.,2.),gp=(vec2(x,y-cy)/hs*.5+.5)*gr,ge=min(fract(gp),1.-fract(gp))/gr*2.*hs;float bar=min(ge.x,ge.y)-(st>.35&&st<.6?.013:.024);vec3 g=mix(vec3(.13,.17,.21),vec3(.50,.58,.64),clamp((y-cy)*.5+.4,0.,1.)*.6);if(!church)g=mix(big?vec3(.22,.24,.26):vec3(.93),g,smoothstep(-aa,aa,min(bar,-(e+.05))));c=mix(c,g,in_);float rv=smoothstep(-.10,-.02,(y-cy)-hs.y)*in_;c*=1.-.45*rv;gloss=in_*(church?.8:smoothstep(-aa,aa,min(bar,-(e+.05))));if(uNight>.05){float on=h2(vec2(ci*5.+fl*11.,s*57.));lit_=gloss*step(church?.2:.50,on)*uNight*mix(vec3(1.5,.72,.24),vec3(1.25,.95,.55),fract(on*13.))*(.55+.45*smoothstep(-.7,.6,y-cy))*(church?.5:1.);}hh=mix(hh,-.02+(h2(vec2(ci*3.+step(0.,x),fl+step(cy,y)*5.))-.5)*.02*x,in_);rough=mix(rough,.4,in_);}}}}
  vec3 fn=n;n=normalize(mix(n,bump(n,vW,hh),fd));vec3 v=normalize(cameraPosition-vW);float sl=sunlit(vW+fn*.12,1.);vec3 l=light(n,sl,.9);if(vL.x<.5)l*=mix(.86,1.,smoothstep(vF.w,vF.w-.5,u.y));vec3 o=lin(c)*l;o+=mix(shine(n,v,rough,.035,sl,.22),shine(normalize(mix(fn,n,.35)),v,.05,.10,sl,.95),gloss);o+=lit_;gl_FragColor=show(haze(o,vW));}`;

export class Build {
  p = []; n = []; f = []; l = []; near = null; me = null;
  /** the face, cut to what the neighbours leave of it; false: no neighbours, draw it whole */
  cut(P, n, w, kind, s, k, front, wall) {
    if (!this.near || kind > 1) return false; const list = trim(P, n, this.me, this.near); if (list.length === 1 && list[0] === P) return false; let door = null, best = 0; const span = q => { let a = 1e9, b = -1e9, y = 1e9; for (const c of q) { a = Math.min(a, c[3]); b = Math.max(b, c[3]); y = Math.min(y, c[4]); } return [a, b - a, y]; }; if (front) for (const q of list) { const [, l, y] = span(q); if (y < -1 && l > best) { best = l; door = q; } }
    for (const q of list) {
      // each piece of wall that stands on the ground gets windows of its own; pieces above a neighbour's roof have none
      let [u, l, y] = span(q), K = k; if (kind) { u = 0; l = w; } else if (y > -1) { u = 0; l = w; K = 1; } const c = [0, 1, 2, 3, 4].map(i => q.reduce((t, p) => t + p[i], 0) / q.length), Q = q.map(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) || 1; return p.map((v, i) => v + (v - c[i]) / d * .003); });   // a hair larger: no pinholes between pieces
      for (let i = 1; i < Q.length - 1; i++) for (const p of [Q[0], Q[i], Q[i + 1]]) { this.p.push(p[0], p[1], p[2]); this.n.push(...n); this.f.push(p[3] - u, p[4], l, wall); this.l.push(kind, s, K, q === door ? 1 : 0); } }
    return true;
  }
  quad(a, b, c, d, w, h0, h1, kind, s, k, front, wall = h1) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], q = Math.hypot(...n) || 1; if (this.cut([[...a, 0, h0], [...b, w, h0], [...c, w, h1], [...d, 0, h1]], n.map(e => e / q), w, kind, s, k, front, wall)) return; for (const [P, x, y] of [[a, 0, h0], [b, w, h0], [c, w, h1], [a, 0, h0], [c, w, h1], [d, 0, h1]]) { this.p.push(...P); this.n.push(n[0] / q, n[1] / q, n[2] / q); this.f.push(x, y, w, wall); this.l.push(kind, s, k, front); } }
  tri(a, b, c, w, h0, h1, kind, s, k, wall) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], q = Math.hypot(...n) || 1; if (this.cut([[...a, 0, h0], [...b, w, h0], [...c, w / 2, h1]], n.map(e => e / q), w, kind, s, k, 0, wall)) return; for (const [P, x, y] of [[a, 0, h0], [b, w, h0], [c, w / 2, h1]]) { this.p.push(...P); this.n.push(n[0] / q, n[1] / q, n[2] / q); this.f.push(x, y, w, wall); this.l.push(kind, s, k, 0); } }
  /** a block: along its ridge L, across W, turned by a */
  house(x, z, a, L, W, base, eave, ridge, roof, kind, front, party, s) {
    const c = Math.cos(a), d = Math.sin(a), y0 = base - 1.2, P = (u, y, v) => [x + u * c - v * d, y, z + u * d + v * c], hl = L / 2, hw = W / 2, flat = roof === 0 || ridge - eave < .4, h = eave - base, top = flat ? eave + .12 : eave, S = this;
    // sides in the converter's order: +along, -along, +across, -across
    const wall = (u0, v0, u1, v1, i) => { const bare = party >> i & 1 && kind !== 3, w = Math.hypot(u1 - u0, v1 - v0); S.quad(P(u0, y0, v0), P(u1, y0, v1), P(u1, top, v1), P(u0, top, v0), w, -1.2, h + top - eave, 0, s, bare ? 1 : kind, front === i && !bare ? 1 : 0, h); };   // shared with a neighbour: no windows, but a wall, for the neighbour may be smaller
    wall(hl, hw, hl, -hw, 0); wall(-hl, -hw, -hl, hw, 1); wall(-hl, hw, hl, hw, 2); wall(hl, -hw, -hl, -hw, 3);
    const o = kind === 1 ? .15 : .32, rise = ridge - eave;
    if (flat) { S.quad(P(-hl, top, hw), P(hl, top, hw), P(hl, top, -hw), P(-hl, top, -hw), L, 0, W, 1, s, kind, 0); return; }
    const k = rise / hw, ye = eave - o * k + .05, yr = ridge + .05, sl = Math.hypot(hw + o, yr - ye), hip = roof === 3 ? Math.min(hw, hl - .2) : 0, e = hip ? o : .12;
    S.quad(P(-hl - e, ye, hw + o), P(hl + e, ye, hw + o), P(hl + e * (hip ? 0 : 1) - hip, yr, 0), P(-hl - e * (hip ? 0 : 1) + hip, yr, 0), L, 0, sl, 1, s, kind, 0); S.quad(P(hl + e, ye, -hw - o), P(-hl - e, ye, -hw - o), P(-hl - e * (hip ? 0 : 1) + hip, yr, 0), P(hl + e * (hip ? 0 : 1) - hip, yr, 0), L, 0, sl, 1, s, kind, 0);
    if (hip) { S.tri(P(hl + e, ye, hw + o), P(hl + e, ye, -hw - o), P(hl - hip, yr, 0), W, 0, sl, 1, s, kind, h); S.tri(P(-hl - e, ye, -hw - o), P(-hl - e, ye, hw + o), P(-hl + hip, yr, 0), W, 0, sl, 1, s, kind, h); }
    else { S.tri(P(hl, eave, hw), P(hl, eave, -hw), P(hl, ridge, 0), W, h, h + rise, 0, s, 1, h); S.tri(P(-hl, eave, -hw), P(-hl, eave, hw), P(-hl, ridge, 0), W, h, h + rise, 0, s, 1, h); }
    if (kind === 0 && L > 5.5) { const u = (hl - .55) * (s > .5 ? 1 : -1) * (hip ? .3 : 1); this.box(P, u, 0, .42, .3, ridge - .7, ridge + 1.0, s); if (L > 9 && s > .3) this.box(P, -u, 0, .42, .3, ridge - .7, ridge + 1.0, s); }
  }
  box(P, u, v, a, b, y0, y1, s) { const q = [[u + a, v + b], [u + a, v - b], [u - a, v - b], [u - a, v + b]]; for (let i = 0; i < 4; i++) { const [m, n] = [q[(i + 3) % 4], q[i]], w = Math.hypot(m[0] - n[0], m[1] - n[1]); this.quad(P(m[0], y0, m[1]), P(n[0], y0, n[1]), P(n[0], y1, n[1]), P(m[0], y1, m[1]), w, 0, y1 - y0, 2, s, 9, 0); } this.quad(P(q[3][0], y1, q[3][1]), P(q[0][0], y1, q[0][1]), P(q[1][0], y1, q[1][1]), P(q[2][0], y1, q[2][1]), a * 2, 0, b * 2, 2, s, 9, 0); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(this.f, 4)); g.setAttribute('look', new THREE.Float32BufferAttribute(this.l, 4)); g.computeBoundingSphere(); return g; }
}
/** where the scan could not make out a roof it gave a flat top at ridge height; a tall narrow house there gets a pitched one below that */
export function pitch(H) { for (let i = 0; i < H.length; i += 12) { if (H[i + 8] === 0 && H[i + 9] === 0 && H[i + 4] > H[i + 3]) { const b = H[i + 10] % 1024, f = b >> 4, p = b & 15, L = H[i + 3]; H[i + 2] += Math.PI / 2; H[i + 3] = H[i + 4]; H[i + 4] = L; H[i + 10] += (([3, 2, 0, 1][f] ?? f) << 4 | (p >> 2 & 1) | (p >> 3 & 1) << 1 | (p >> 1 & 1) << 2 | (p & 1) << 3) - b; }   // the ridge runs the long way
    const W = H[i + 4], tall = H[i + 6] - H[i + 5]; if (H[i + 8] === 0 && H[i + 9] === 0 && tall > 5.2 && W > 3.5 && W < 13 && H[i + 7] - H[i + 6] < .4) { const top = H[i + 6]; H[i + 6] = top - Math.min(W * .40, 3.8, tall - 3.2); H[i + 7] = top; H[i + 8] = 1; } } }
export { VS as HOUSE_VS, FS as HOUSE_FS };
export class Houses {
  constructor(land, scene) {
    this.M = mat({ vertexShader: VS, fragmentShader: FS }); this.sets = new Map();
    land.on.push(t => { const b = new Build(), H = t.houses; t.boxes = []; pitch(H); const all = [], gone = []; for (let i = 0; i < H.length; i += 12) { all.push(new Solid(t.x + H[i], t.z + H[i + 1], ...H.subarray(i + 2, i + 9))); if (remade(t.x + H[i], t.z + H[i + 1])) gone.push(all[i / 12]); }
      for (let i = 0; i < H.length; i += 12) { const [x, z, a, L, W, base, eave, ridge, roof, kind, bits, s] = H.subarray(i, i + 12), sides = bits % 1024, me = all[i / 12]; if (bits >= 1024) continue; if (gone.includes(me)) { t.boxes.push([t.x + x, t.z + z, Math.cos(a), Math.sin(a), L / 2, W / 2]); continue; }   // stands in the next tile, here only to cut others
        b.me = me; b.near = all.filter(q => q !== me && !gone.includes(q) && q.meets(me)); if (!b.near.length) b.near = null; b.house(t.x + x, t.z + z, a, L, W, base, eave, ridge, roof, kind, sides >> 4, sides & 15, s); t.boxes.push([t.x + x, t.z + z, Math.cos(a), Math.sin(a), L / 2, W / 2]); }
      if (!b.p.length) return; const m = new THREE.Mesh(b.geo(), this.M); m.layers.enable(2); scene.add(m); this.sets.set(t.k, m); });
    land.off.push(t => { const m = this.sets.get(t.k); if (m) { scene.remove(m); m.geometry.dispose(); this.sets.delete(t.k); } });
  }
}
/** the towns in the distance: one simple house each, melting into the real ones as the rider comes near */
export function farHouses(buf) {
  const a = new Float32Array(buf), n = a.length / 8, g = new THREE.InstancedBufferGeometry(), b = new Build(); b.house(0, 0, 0, 1, 1, 0, 1, 2, 1, 1, 0, 0, .5); const s = b.geo(); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal); g.setAttribute('look', s.attributes.look); const I = new THREE.InstancedInterleavedBuffer(a, 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(I, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(I, 4, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, mat({ vertexShader: `attribute vec4 iA,iB,look;varying vec3 vW,vN;varying vec2 vL;varying float vK;void main(){vec3 p=position;float y=p.y;p.y=y<1.?y*iB.z:iB.z+(y-1.)*iB.w;p.xz*=iB.xy;float c=cos(iA.w),s=sin(iA.w);mat2 m=mat2(c,s,-s,c);vec3 n=normal;if(look.x>.5&&look.x<1.5)n=normalize(vec3(0.,iB.y*.5,sign(n.z)*max(iB.w,.05)));p.xz=m*p.xz;n.xz=m*n.xz;vW=iA.xyz+p;vN=n;vL=vec2(look.x,fract(iA.x*.137+iA.z*.071));vK=smoothstep(${NEAR - 40}.,${NEAR + 60}.,distance(iA.xz,uHome.xz));gl_Position=vK<=0.?vec4(0.,0.,-9.,1.):projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: SHADE + `varying vec3 vW,vN;varying vec2 vL;varying float vK;void main(){if(ign(gl_FragCoord.xy)>=vK)discard;vec3 c=vL.x>.5?slate(vL.y):stone(vL.y)*.93;gl_FragColor=show(haze(lin(c)*light(normalize(vN),1.,.9),vW));}` })); m.frustumCulled = false; return m;
}
