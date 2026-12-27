// Field and garden boundaries, traced from the laser scan and the map (tools/bounds.py): dry stone walls with cope stones on
// edge, clipped hedges, stock wire, boards, and the gates and stiles in them. A line stores only where it runs and how high it
// is; the shader sets it on the land. Close up the cope stones and the hedge's leaves are real shapes that grow out of the plain form.
import { THREE, U, mat, rng, clamp } from './gl.js';
import { LAND, TILE } from './land.js';
import { COLOUR } from './trees.js';
import { COL } from './places.js';
export const WALL = 0, HEDGE = 1, WIRE = 2, RAIL = 3, PANEL = 4, TALL = 5, POST = 6, BAR = 7;
const key = (x, z) => Math.floor(x / TILE) * 4096 + Math.floor(z / TILE);

/** 3.2 m of masonry. Below 3/4: courses of flat, uneven stones. Above: two rows of slabs set on edge. Red and green: slope, blue: tone, alpha: depth of the joints */
function masonry(S = 1024) {
  const R = rng(41), H = new Float32Array(S * S), T = new Float32Array(S * S).fill(.35), N = 64, V = new Float32Array(N * N).map(() => R());
  const nz = (x, y) => { x = (x % N + N) % N; y = (y % N + N) % N; const i = x | 0, j = y | 0, a = x - i, b = y - j, i1 = (i + 1) % N, j1 = (j + 1) % N, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (V[j * N + i] * (1 - u) + V[j * N + i1] * u) * (1 - v) + (V[j1 * N + i] * (1 - u) + V[j1 * N + i1] * u) * v; };
  const stone = (cx, cy, hw, hh, tone, y0, y1) => {
    const turn = (R() - .5) * .07, tx = (R() - .5) * .5 / hw, ty = (R() - .65) * .45 / hh, out = .55 + R() * .45, r = Math.min(hh, hw) * (.25 + R() * .45), seed = R() * 50, c = Math.cos(turn), s = Math.sin(turn);
    for (let y = Math.max(y0, Math.floor(cy - hh - 3)); y < Math.min(y1, cy + hh + 3); y++) for (let X = Math.floor(cx - hw - 3); X < cx + hw + 3; X++) {
      const w1 = nz(X / 16 + seed, y / 16) - .5, w2 = nz(X / 16, y / 16 + seed + 9) - .5, dx = X - cx + w1 * 8, dy = y - cy + w2 * 5, u = dx * c + dy * s, v = -dx * s + dy * c, qx = Math.abs(u) - hw + r, qy = Math.abs(v) - hh + r, d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; if (d > 0) continue;
      const e = clamp(-d / 6), f = e * (2 - e), g = nz(X / 5 + seed, y / 3) * .6 + nz(X / 2.1, y / 1.7 + seed) * .4, i = y * S + ((X % S) + S) % S, h = f * (out + u * tx + v * ty) + f * (g - .5) * .16; if (h > H[i]) { H[i] = h; T[i] = clamp(tone + (g - .5) * .34 + (nz(X / 22, y / 9 + seed) - .5) * .3); } } };
  const row = (y0, h, lo, hi, a, b) => { let x = R() * S; const end = x + S; while (x < end) { let w = lo + R() * R() * (hi - lo); if (end - x < w * 1.5) w = end - x; stone(x + w / 2, y0 + h / 2 + (R() - .5) * h * .16, w / 2 + .9, h / 2 * (.94 + R() * .16) + .7, .15 + R() * .75, a, b); x += w; } }, W = S * 3 / 4;
  for (let y = 0; y < W - 2;) { let h = (10 + R() * R() * 22) * (1.2 - .35 * y / W); if (W - y < h * 1.6) h = W - y; row(y, h, 22 + h, 60 + h * 4.6, 0, W); y += h; } for (const k of [0, 1]) row(W + k * S / 8, S / 8, 24, 54, W + k * S / 8, W + (k + 1) * S / 8);
  const D = new Uint8Array(S * S * 4), at = (x, y) => H[clamp(y, 0, S - 1) * S + ((x + S) % S)]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, sx = (at(x + 1, y) - at(x - 1, y)) * 4.2, sy = (at(x, y + 1) - at(x, y - 1)) * 4.2, l = 1 / Math.sqrt(sx * sx + sy * sy + 1); D[i * 4] = 128 - sx * l * 127; D[i * 4 + 1] = 128 - sy * l * 127; D[i * 4 + 2] = T[i] * 255; D[i * 4 + 3] = clamp(H[i] * 1.9) * 255; }
  const t = new THREE.DataTexture(D, S, S); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const STONE = `
// weathered Cotswold limestone: honey where it is fresh, grey where it is old, with pale and orange lichen and moss where it stays damp
vec3 stone(vec3 w,float tone,float up,float seed){vec4 a=texture2D(uNoise,vec2(w.x+w.z,w.y*1.6)*.11+seed),b=texture2D(uNoise,vec2(w.x-w.z,w.y+w.x*.3)*.83);vec3 c=mix(vec3(.47,.42,.33),vec3(.74,.68,.55),tone);c=mix(c,vec3(.56,.55,.52)*(.72+.5*tone),smoothstep(.38,.66,a.r)*.75);
  c=mix(c,vec3(.80,.80,.75),smoothstep(.62,.70,b.g*.7+a.g*.3)*.62);c=mix(c,vec3(.70,.50,.20),smoothstep(.70,.75,b.r)*step(.52,a.b)*.6);return mix(c,vec3(.25,.30,.12)*(.7+.6*b.b),smoothstep(.50,.72,a.b*.6+b.b*.25+up*.28)*.72);}
`;
const VS = LAND + `attribute vec2 dir;attribute vec4 off,aux;uniform vec2 uNearB;varying vec3 vW,vN;varying vec4 vA;varying vec3 vL;
void main(){vec2 p=position.xz;float d=distance(p,uHome.xz),K=aux.z,l=off.x,y=off.y,nr=1.-smoothstep(uNearB.x,uNearB.y,d);vec4 n=texture2D(uNoise,vec2(aux.x*.13+aux.w*7.,y*.21+l));vec4 m=texture2D(uNoise,vec2(aux.x*.037+aux.w*3.,.5));
  if(K<.5||K>4.5&&K<5.5){float g=step(K,.5);l+=(n.r-.5)*.09*g*sign(l+.0001)*step(0.,y);if(aux.y>9.){l*=1.-nr*.30*g;y-=nr*(aux.y>10.5?.075:.0)*g;}}
  else if(K<1.5){float big=.78+.44*m.g;l*=mix(1.,.60,nr)*(.86+.34*n.r);y*=mix(1.,.80,nr)*big*(.93+.14*n.g);}
  p+=dir*l;vW=vec3(p.x,hgt(position.xz)+y,p.y);vN=vec3(dir.x*off.z,off.w,dir.y*off.z);vL=vec3(dir.x,y,dir.y);vA=aux;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const FS = LAND + COLOUR + STONE + `varying vec3 vW,vN;varying vec4 vA;varying vec3 vL;uniform sampler2D uStone,uTwig;uniform vec2 uNearB;uniform float uWalls;
vec4 twig(vec2 q){vec2 a=dFdx(q)*vec2(.22,.88),b=dFdy(q)*vec2(.22,.88),f=fract(q);return textureGrad(uTwig,vec2(.765+.22*f.x,.06+.88*f.y),a,b);}
void main(){float d=distance(cameraPosition,vW),far=distance(vW.xz,uHome.xz);if(ign(gl_FragCoord.xy)<smoothstep(uWalls*.72,uWalls,far))discard;
  vec3 N=normalize(vN),v=normalize(cameraPosition-vW),n=N,c;vec4 e=edge(vW.xz);if(!gl_FrontFacing)n=N=-N;float K=vA.z,open=mix(1.,e.a,.85),sun=dapple(vW.xz+vW.y,sunlit(vW+N*.07,e.b),open),r=.9,ao=1.;vec3 L=vec3(vL.x,0.,vL.z),T=vec3(-vL.z,0.,vL.x);
  if(K>.5&&K<1.5){vec3 aw=abs(N);vec2 q=aw.y>max(aw.x,aw.z)?vW.xz:aw.x>aw.z?vec2(vW.z,vL.y):vec2(vW.x,vL.y);vec4 a=twig(q*1.15+vA.w),b=twig(q*1.6+.37);vec4 t=a.a>b.a*.9?a:b;float cov=max(a.a,b.a*.8),fz=smoothstep(.10,.45,max(fwidth(q.x),fwidth(q.y)));cov=mix(cov,.80,fz);t=mix(t,vec4(.5,.5,.58,1.),fz);vec2 k=t.rg*2.-1.;n=normalize(N+(T*k.x+vec3(0.,1.,0.)*k.y)*.9*cov);float tall=smoothstep(0.,1.1,vL.y);
    float nr=1.-smoothstep(uNearB.x,uNearB.y,far);ao=(.30+.70*cov)*(.45+.55*tall)*mix(1.,.66,nr);sun*=mix(1.,.45,nr);vec4 m=texture2D(uNoise,vW.xz*.045+vW.y*.02);vec3 alb=leafc(4.,fract(vA.w+floor(m.r*5.)*.13));gl_FragColor=show(haze(foliage(vW,n,alb*(.85+.4*m.g),.30+t.b*1.05,ao,1.,mix(mix(.35,.24,nr),1.,sun)),vW));return;}
  if(K<.5||K>4.5&&K<5.5){bool cope=vA.y>9.;vec2 q=cope?vec2(vA.x/3.2,.7525+(vA.y-10.)*.12):vec2(vA.x/3.2,min(vA.y,2.36)/3.2);q.x+=vA.w;vec4 t=texture2D(uStone,q);vec2 k=t.rg*2.-1.;vec3 B=N.y>.7?L:vec3(0.,1.,0.);float lime=step(4.5,K);n=normalize(T*k.x+B*k.y*(gl_FrontFacing?1.:1.)+N*sqrt(max(.05,1.-dot(k,k))));
    c=stone(vW,t.b,max(N.y,0.)*.5,vA.w)*(1.+.12*lime);float deep=t.a;c=mix(mix(vec3(.21,.18,.14),vec3(.60,.56,.47),lime),c,smoothstep(.0,.40,deep));ao=mix(.45+.55*deep,1.,lime*.6);if(cope&&lime>.5)c=stone(vW,.62,.25,vA.w)*(1.-.35*smoothstep(.47,.5,abs(fract(vA.x/.9)-.5)));
    float foot=1.-smoothstep(0.,.35,vL.y);c=mix(c,vec3(.20,.23,.11),foot*.45*texture2D(uNoise,vW.xz*.6).r*1.6);ao*=mix(1.,.55,foot);sun*=mix(.55+.45*deep,1.,lime);}
  else if(K<4.5&&fract(vA.w*13.7)<.42){float pn=floor(vA.x/1.83),u=fract(vA.x/1.83)*1.83,y=vL.y,b=y/.128+sin(vA.x*2.1+pn)*.09,id=floor(b),f=fract(b),fw=fwidth(b),h1=fract(sin(id*12.9+pn*7.7+vA.w*40.)*43.7);vec4 g=texture2D(uNoise,vec2(vA.x*.16+id*.37,y*2.3+pn*.21));vec3 a=vA.w<.34?vec3(.66,.46,.28):vA.w<.67?vec3(.66,.63,.57):vec3(.56,.40,.26);a*=.9+.2*fract(sin(pn*4.7+vA.w*9.)*43.7);c=a*(.70+.5*g.r)*(.88+.24*h1);float lap=(1.-smoothstep(0.,.22+fw,f))*clamp(1.5-fw*2.,0.,1.);c*=1.-.55*lap;n=normalize(N+vec3(0.,(.5-f)*.35-.1,0.));
    float bar=max(step(abs(u-.60),.02),step(abs(u-1.23),.02))*step(fract(vA.w*3.1),.5);c=mix(c,a*.95,bar*clamp(1.6-fwidth(u)*30.,0.,1.));if(y<.15){c=vec3(.56,.55,.51)*(.75+.4*g.g);n=N;}c=mix(c,vec3(.22,.25,.14),(1.-smoothstep(0.,.4,y))*.35);r=.8;ao=.55+.45*smoothstep(0.,.4,y);}
  else if(K<4.5){float id=floor(vA.x/.115),f=abs(fract(vA.x/.115)-.5),fw=fwidth(vA.x/.115),g=texture2D(uNoise,vec2(vA.x*1.7,vL.y*.09+id*.37)).r,b=fract(sin(id*12.9+vA.w*40.)*43.7);vec3 a=vA.w<.34?vec3(.60,.43,.27):vA.w<.67?vec3(.64,.61,.55):vec3(.47,.35,.25);c=a*(.74+.45*g)*(.86+.28*b);float gap=smoothstep(.42-fw,.5,f)*clamp(1.6-fw*2.,0.,1.);c*=1.-.6*gap;c=mix(c,vec3(.22,.25,.14),(1.-smoothstep(0.,.5,vL.y))*.4);n=normalize(N+T*(fract(vA.x/.115)-.5)*.35);r=.75;ao=.55+.45*smoothstep(0.,.4,vL.y);}
  else{vec2 q=K<6.5?vec2(vA.x*2.,vL.y*.35):vec2(vL.y*3.,vA.x*.3);vec4 g=texture2D(uNoise,q+vA.w*5.);c=mix(vec3(.40,.31,.21),vec3(.54,.52,.47),smoothstep(.2,.8,vA.w))*(.62+.62*g.r);c=mix(c,vec3(.30,.36,.18),smoothstep(.55,.8,g.g)*.45);n=normalize(N+T*(g.b-.5)*.4);r=.8;ao=.6+.4*smoothstep(0.,.35,vL.y);}
  gl_FragColor=show(haze(lin(c)*light(n,sun,open*ao)+shine(n,v,r,.04,sun*ao,open*ao*.22),vW));}`;
// wires are thinner than a pixel, so each one covers its pixels only in part; that never flickers
const NETV = LAND + `attribute vec4 aux;varying vec3 vW;varying vec2 vU;void main(){vW=vec3(position.x,hgt(position.xz)+position.y,position.z);vU=aux.xy;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const NETF = LAND + `varying vec3 vW;varying vec2 vU;uniform float uNet;float wire(float x,float w,float f){return min(1.,w/f)*clamp(1.5-abs(x)/max(f,w)*1.,0.,1.);}
void main(){float d=distance(cameraPosition,vW),fade=1.-smoothstep(uNet*.55,uNet,distance(vW.xz,uHome.xz));if(fade<=0.)discard;float fu=fwidth(vU.x)+1e-5,fv=fwidth(vU.y)+1e-5,a=0.;for(int i=0;i<7;i++){float h=float(i);a=max(a,wire(vU.y-(.03+h*.085+h*h*.0085),.0030,fv));}a=max(a,wire(vU.y-1.0,.0042,fv));a=max(a,wire(vU.y-1.10,.0046,fv));
  float s=abs(fract(vU.x/.15)-.5)*.15,up=step(vU.y,.86);a=max(a,up*mix(wire(.075-s,.0028,fu),.0028/.15,smoothstep(.05,.10,fu)));float bq=abs(fract(vU.x/.11)-.5)*.11;a=max(a,wire(.055-bq,.004,fu)*step(abs(vU.y-1.10),.018)*(1.-smoothstep(.02,.05,fu)));
  vec4 e=edge(vW.xz);vec3 c=lin(vec3(.40,.41,.40))*light(normalize(vec3(uSun.x,.6,uSun.z)),sunlit(vW,e.b),e.a);vec4 q=show(haze(c,vW));gl_FragColor=vec4(q.rgb,a*fade*.92);}`;
const COPEV = LAND + `attribute vec4 iA,iB;uniform vec2 uNearB;varying vec3 vW,vN,vP;varying float vS;float h1c(float n){return fract(sin(n)*43758.5453);}
void main(){float d=distance(iA.xz,uHome.xz),k=1.-smoothstep(uNearB.x,uNearB.y,d);if(k<=0.){gl_Position=vec4(0.,0.,-9.,1.);vW=vN=vP=vec3(0.);vS=0.;return;}float id=dot(sign(position),vec3(1.,2.,4.))+iB.w*97.;vec3 j=vec3(h1c(id),h1c(id+3.3),h1c(id+7.7))-.5;
  vec3 q=position+j*vec3(.22,.12,.10);q.y=position.y>0.?q.y:position.y;q*=vec3(iB.x,iB.z,iB.y);q=mix(vec3(q.x,q.y*.8,q.z*.8),q,k);float a=.10+(h1c(iB.w*31.)-.5)*.22;q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;float c=cos(iA.w),s=sin(iA.w);vP=q;vec3 nn=normal;nn.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*nn.xy;
  // local x runs along the wall, z across it
  vec2 f=vec2(s,c),l=vec2(c,-s);vec2 p=iA.xz+f*q.x+l*q.z;vN=vec3(f.x*nn.x+l.x*nn.z,nn.y,f.y*nn.x+l.y*nn.z);vW=vec3(p.x,hgt(iA.xz)+iA.y+q.y,p.y);vS=iB.w;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const COPEF = LAND + STONE + `varying vec3 vW,vN,vP;varying float vS;
void main(){vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,cameraPosition-vW)<0.)N=-N;vec4 e=edge(vW.xz),g=texture2D(uNoise,vP.xy*1.9+vP.zy*1.3+vS*9.),g2=texture2D(uNoise,vP.xz*4.1+vP.y*3.+vS*5.);float d=distance(cameraPosition,vW),fd=exp(-d*.10),open=mix(1.,e.a,.85);
  vec3 n=normalize(mix(N,bump(N,vW,g.r*.02+g2.g*.008),fd)),c=stone(vW,fract(vS*7.3)*.7+.15,max(N.y,0.),vS)*(.66+.5*g.r+.22*g2.g*fd);float ao=.45+.55*smoothstep(-.02,.16,vP.y),sun=dapple(vW.xz+vW.y,sunlit(vW+N*.05,e.b),open);
  gl_FragColor=show(haze(lin(c)*light(n,sun,open*ao)+shine(n,normalize(cameraPosition-vW),.9,.04,sun,open*ao*.2),vW));}`;

class Strips {
  p = []; d = []; o = []; a = []; i = []; np = []; na = []; ni = [];
  v(x, z, dx, dz, l, y, nl, ny, u, w, k, s) { this.p.push(x, 0, z); this.d.push(dx, dz); this.o.push(l, y, nl, ny); this.a.push(u, w, k, s); return this.p.length / 3 - 1; }
  /** P: [x, z, left x, left z, metres, height]; faces: h -> [[offset, height, texture up], [...], out, up] */
  run(P, faces, k, s) { let q = null; for (const [x, z, lx, lz, m, h] of P) { const n = faces(h).map(([a, b, o, y]) => { const l = Math.hypot(o, y) || 1; return [a, b].map(([f, g, w]) => this.v(x, z, lx, lz, f, g, o / l, y / l, m, w, k, s)); }); if (q) n.forEach((c, j) => this.i.push(q[j][0], c[0], q[j][1], q[j][1], c[0], c[1])); q = n; } }
  /** closes a run at its end: pts are [offset, height] round the section, seen from outside */
  cap(q, pts, k, s, tx, tz) { const n = pts.map(([l, y]) => this.v(q[0] + q[2] * l, q[1] + q[3] * l, tx, tz, 0, y, .95, .3, l, y, k, s)); for (let i = 2; i < n.length; i++) this.i.push(n[0], n[i - 1], n[i]); }
  /** an upright box, or with sides > 4 a round post; (tx, tz) is the way it faces */
  post(x, z, tx, tz, a, b, y0, y1, k, s, sides = 4) { const C = []; if (sides === 4) for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) C.push([tx * a * i - tz * b * j, tz * a * i + tx * b * j]); else for (let i = 0; i < sides; i++) { const g = i / sides * 6.28319; C.push([Math.cos(g) * a, Math.sin(g) * a]); } const n = C.length, top = []; for (let i = 0; i < n; i++) { const p = C[i], q = C[(i + 1) % n], nx = (p[0] + q[0]), nz = (p[1] + q[1]), l = Math.hypot(nx, nz) || 1, V = (c, y, u) => this.v(x + c[0], z + c[1], nx / l, nz / l, 0, y, 1, 0, u, y, k, s), A = V(p, y0, 0), B = V(q, y0, a * 2), D = V(q, y1, a * 2), E = V(p, y1, 0); this.i.push(A, B, D, A, D, E); top.push(this.v(x + p[0], z + p[1], 1, 0, 0, y1, 0, 1, p[0], p[1], k, s)); } for (let i = 2; i < n; i++) this.i.push(top[0], top[i - 1], top[i]); }
  net(P, h) { let q = null; for (const [x, z, , , m] of P) { const n = this.np.length / 3; this.np.push(x, -.02, z, x, h, z); this.na.push(m, -.02, 0, 0, m, h, 0, 0); if (q !== null) this.ni.push(q, n, q + 1, q + 1, n, n + 1); q = n; } }
}

export class Bounds {
  constructor(bufs, land, scene, phone) {
    this.land = land; this.scene = scene; this.cells = new Map(); this.sets = new Map(); this.near = [1e9, 1e9]; for (const buf of bufs) {
    const [nl, np] = new Int32Array(buf, 0, 2), head = new Int32Array(buf, 8, nl * 4), D = new Int16Array(buf, 8 + nl * 16, np * 3); let o = 0;
    for (let i = 0; i < nl; i++) { const [kind, n, x0, z0] = head.subarray(i * 4, i * 4 + 4), P = []; let x = x0, z = z0, m = 0; for (let j = 0; j < n; j++, o += 3) { x += D[o]; z += D[o + 1]; m += Math.hypot(D[o], D[o + 1]) / 100; P.push([x / 100, z / 100, 0, 0, m, D[o + 2] / 100]); }
      for (let j = 0; j < n; j++) { const a = P[Math.max(0, j - 1)], b = P[Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; P[j][2] = (b[1] - a[1]) / l; P[j][3] = -(b[0] - a[0]) / l; }   // left of the way it runs
      const seed = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5) % 1; let from = 0, at = null; for (let j = 1; j <= n; j++) { const c = j < n ? key((P[j][0] + P[j - 1][0]) / 2, (P[j][1] + P[j - 1][1]) / 2) : null; if (at === null) at = c; if (c !== at) { this.cells.has(at) || this.cells.set(at, []); this.cells.get(at).push({ kind, seed, P: P.slice(from, j), first: from === 0, last: j === n }); from = j - 1; at = c; } } } }
    const uStone = this.stone = { value: masonry() }; this.band = { value: new THREE.Vector2(24, 36) }; this.walls = { value: 520 }; this.netTo = { value: 80 };
    this.M = twig => mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uStone, uTwig: twig, uNearB: this.band, uWalls: this.walls } });
    this.net = mat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: NETV, fragmentShader: NETF, uniforms: { uNet: this.netTo }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    // cope stones: a rough slab, one shape, every one shaken differently
    const g = this.copes = new THREE.InstancedBufferGeometry(), p = [], n = [], id = []; for (const [f, u, w] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]]) { const k = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 1, 2].map(i => (f[i] + u[i] * a + w[i] * b) * .5); if (c[1] > 0) { c[0] *= .86; c[2] *= .84; } p.push(...c); n.push(...f); } id.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id); this.max = phone ? 1500 : 3200; for (const k of ['iA', 'iB']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    this.top = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: COPEV, fragmentShader: COPEF, uniforms: { uNearB: this.band } })); this.top.frustumCulled = false; this.top.layers.enable(2); scene.add(this.top);
    land.on.push(t => { this.trim(t); this.thin(t); }); land.off.push(t => this.drop(t.k));
  }
  /** once the leaves are made (plants), walls and hedges may be set up as tiles arrive */
  start(twig) { this.mat = this.M(twig); this.land.on.push(t => this.set(t)); }
  tune(o) { this.band.value.set(o.nb - 10, o.nb); this.walls.value = o.walls; this.netTo.value = o.net; this.near = [1e9, 1e9]; }
  /** bushes that the scan found where a wall or hedge stands were that wall or hedge */
  /** firs beside a road keep their branches to themselves, and bushes stay off the tarmac */
  trim(t) { const e = t.e; for (const [a, fir] of [[t.trees, true], [t.bushes, false]]) for (let q = 0; q < a.length; q += 6) { const r = a[q + 4] / 1000, h = a[q + 3] / 100 + .15; if (fir && h / r > 7.6 && h > 9) { a[q + 4] = h / 5.6 * 1000; continue; } if (fir && h / r <= 6) continue; const i = clamp(Math.floor(a[q] / 200), 0, 255), j = clamp(Math.floor(a[q + 1] / 200), 0, 255), k = (j * 256 + i) * 4, d = Math.min((e[k] - 128) / 127 * 7, (e[k + 1] - 128) / 127 * 7 + .3); if (d > 6.5) continue; if (fir && d < 3.2 && h > 8) { a[q + 4] = h / 5.6 * 1000; continue; }   // a tall slim crown by the road is an ash or a beech, whose branches begin above the riders
      const most = fir ? Math.max(.7, (d + .2) / 1.2) : Math.max(.35, d + .25); if (r > most) { a[q + 4] = most * 1000; if (fir) a[q + 3] = Math.min(a[q + 3], most * 1050); } } }
  thin(t) {
    const g = new Uint8Array(65536), S = [], i = t.k; for (const d of [0, 1, -1, 4096, -4096, 4097, -4097, 4095, -4095]) for (const l of this.cells.get(i + d) || []) for (let j = 1; j < l.P.length; j++) { const a = l.P[j - 1], b = l.P[j], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .7) || 1; for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n - t.x, z = a[1] + (b[1] - a[1]) * q / n - t.z; for (const [u, v] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) { const c = Math.floor(x + u), e = Math.floor(z + v); if (c >= 0 && e >= 0 && c < 256 && e < 256) g[e * 256 + c] = 1; } } }
    const B = t.bushes, out = []; for (let q = 0; q < B.length; q += 6) if (!g[clamp(Math.floor(B[q + 1] / 200), 0, 255) * 256 + clamp(Math.floor(B[q] / 200), 0, 255)]) for (let k = 0; k < 6; k++) S.push(B[q + k]); t.bushes = new Uint16Array(S);
  }
  drop(k) { const s = this.sets.get(k); if (!s) return; for (const m of s.ms) { this.scene.remove(m); m.geometry.dispose(); } this.sets.delete(k); this.near = [1e9, 1e9]; }
  set(t) {
    const L = this.cells.get(t.k); if (!L) return; this.drop(t.k); const F = new Strips(), H = (x, z) => this.land.height(x, z), copes = [], bush = [], grid = Array.from({ length: 256 }, () => []);
    for (const { kind: K, seed, P, first, last } of L) {
      const fine = (step, f) => { const out = []; for (let j = 0; j < P.length; j++) { if (j) { const a = P[j - 1], b = P[j], n = Math.max(1, Math.round((b[4] - a[4]) / step)); for (let q = 1; q < n; q++) out.push(a.map((v, i) => v + (b[i] - v) * q / n)); } out.push(P[j]); } return out; };
      /** points exactly every `gap` metres along the whole line, whatever tile they fall in */
      const every = gap => { const out = []; let m = Math.ceil(P[0][4] / gap - 1e-6) * gap, j = 1; for (; m <= P[P.length - 1][4] + 1e-6; m += gap) { while (j < P.length - 1 && P[j][4] < m) j++; const a = P[j - 1], b = P[j], f = clamp((m - a[4]) / Math.max(.01, b[4] - a[4])); out.push(a.map((v, i) => i === 4 ? m : v + (b[i] - v) * f)); } return out; };
      const hard = K === HEDGE ? 0 : 1; for (const q of fine(hard ? .5 : .9)) { const c = clamp(Math.floor((q[0] - t.x) / 16), 0, 15), e = clamp(Math.floor((q[1] - t.z) / 16), 0, 15); grid[e * 16 + c].push([q[0], q[1], K === WALL ? .3 : hard ? .16 : .62, hard]); }
      if (K === WALL || K === TALL) {
        const b = K === WALL ? .30 : .17, a = K === WALL ? .215 : .165, ov = K === WALL ? .015 : .05, ch = h => K === WALL ? Math.min(.21, h * .24) : .09;
        const faces = h => { const y = h - ch(h), o = []; for (const s of [1, -1]) { o.push([[s * b, -.6, 0], [s * a, y, y], s, .09]); o.push([[s * (a + ov), y, 10], [s * (a + ov - .03), h, 11], s, .12]); } o.push([[a + ov - .03, h, 10], [-(a + ov - .03), h, 11], 0, 1]); if (K === TALL) for (const s of [1, -1]) o.push([[s * a, y, 10], [s * (a + ov), y, 10.2], 0, -1]); o[0][0][2] = o[2][0][2] = 0; return o; };
        F.run(fine(K === WALL ? 1 : 2), faces, K, seed); for (const [is, q, s] of [[first, P[0], -1], [last, P[P.length - 1], 1]]) if (is) { const tx = -q[3], tz = q[2], h = q[5]; F.post(q[0] - tx * s * .12, q[1] - tz * s * .12, tx, tz, .14, (a + b) / 2, -.3, h - ch(h) * .6, K, seed); }
        if (K === WALL) { let m = P[0][4], j = 1, k = 0; while (m < P[P.length - 1][4]) { const r = i => { const v = Math.sin((m + seed * 90) * 78.233 + i * 37.7) * 43758.5; return v - Math.floor(v); }, w = .07 + r(1) * r(2) * .13; while (j < P.length - 1 && P[j][4] < m) j++; const p = P[j - 1], q = P[j], f = clamp((m - p[4]) / Math.max(.01, q[4] - p[4])), at = p.map((v, i) => v + (q[i] - v) * f), lz = at[3], lx = at[2], h = at[5]; copes.push(at[0], h - ch(h) - .03, at[1], Math.atan2(-lz, lx), w * 1.30, .45 + r(2) * .07, ch(h) + .05 + r(3) * r(5) * .10, r(4)); m += w * .95; k++; } }
      } else if (K === HEDGE) {
        const wd = h => clamp(h * .42, .5, .92), Q = P.slice(); for (const [is, at, s] of [[first, 0, -1], [last, P.length - 1, 1]]) if (is) { const q = P[at], tx = -q[3] * s, tz = q[2] * s, E = [[.22, .93, .97], [.42, .76, .88], [.55, .48, .70]].map(([f, g, u]) => [q[0] + tx * f, q[1] + tz * f, q[2] * g, q[3] * g, q[4] + s * f, q[5] * u]), e = E[2]; for (const x of E) s < 0 ? Q.unshift(x) : Q.push(x); const w = wd(e[5]); F.cap(e, [[w, -.15], [w, e[5] * .72], [w * .62, e[5]], [-w * .62, e[5]], [-w, e[5] * .72], [-w, -.15]], K, seed, tx, tz); }
        F.run(Q, h => { const w = wd(h); return [[[w, -.15, 0], [w, h * .72, 1], 1, .15], [[w, h * .72, 1], [w * .62, h, 1], .6, .8], [[w * .62, h, 1], [-w * .62, h, 1], 0, 1], [[-w * .62, h, 1], [-w, h * .72, 1], -.6, .8], [[-w, h * .72, 1], [-w, -.15, 0], -1, .15]]; }, K, seed);
        const len = P[P.length - 1][4] - P[0][4], ns = Math.max(1, Math.round(len / 1.2)); for (const q of Array.from({ length: ns }, (_, i) => { const m = P[0][4] + (i + .5) * len / ns; let j = 1; while (j < P.length - 1 && P[j][4] < m) j++; const a = P[j - 1], b = P[j], f = clamp((m - a[4]) / Math.max(.01, b[4] - a[4])); return a.map((v, i) => v + (b[i] - v) * f); })) { const h = q[5], a = Math.atan2(q[2], -q[3]), n = Math.sin(q[4] * 1.7 + seed * 60) * .5 + .5; bush.push(q[0], H(q[0], q[1]) - .08, q[1], h * (.92 + n * .2), wd(h) * (.98 + n * .18), ((a / 6.28319) % 1 + 1) % 1); }
        for (const [is, q, s] of [[first, P[0], -1], [last, P[P.length - 1], 1]]) if (is) { const h = q[5], w = wd(h), a = Math.atan2(q[2], -q[3]) + Math.PI / 2, X = q[0] + q[3] * s * .18, Z = q[1] - q[2] * s * .18; bush.push(X, H(X, Z) - .08, Z, h * .94, w * 1.02, ((a / 6.28319) % 1 + 1) % 1); }   // leaves round the end as well
      } else if (K === PANEL) { F.run(fine(2), h => [[[.022, 0, 0], [.022, h, 1], 1, 0], [[.022, h, 1], [-.022, h, 1], 0, 1], [[-.022, h, 1], [-.022, 0, 0], -1, 0]], K, seed); for (const q of every(1.83)) F.post(q[0], q[1], -q[3], q[2], .05, .05, -.2, q[5] + .06, POST, (seed * 3) % 1); }
      else { const gap = K === WIRE ? 3 : 2.3, E = every(gap); for (const q of E) { const big = Math.round(q[4] / gap) % 14 === 0; F.post(q[0], q[1], -q[3], q[2], big ? .085 : .045, .05, -.3, big ? 1.38 : 1.2 + Math.sin(q[4] * 7) * .03, POST, (seed * 5 + q[4] * .137) % 1, K === WIRE ? 6 : 4); }
        const all = [...(P[0][4] < (E[0]?.[4] ?? 0) - .01 || !E.length ? [P[0]] : []), ...E, P[P.length - 1]]; if (K === WIRE) F.net(all, 1.13); else for (const y of [.38, .72, 1.08]) F.run(all, () => [[[.075, y - .05, 0], [.075, y + .05, 1], 1, 0], [[.075, y + .05, 1], [.035, y + .05, 1], 0, 1], [[.035, y + .05, 1], [.035, y - .05, 0], -1, 0]], BAR, seed); }
    }
    const ms = [], sph = new THREE.Sphere(new THREE.Vector3(t.x + 128, H(t.x + 128, t.z + 128), t.z + 128), 240), add = (g, m) => { g.boundingSphere = sph; const M = new THREE.Mesh(g, m); this.scene.add(M); ms.push(M); return M; }, A = (g, k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    if (F.i.length) { const g = new THREE.BufferGeometry(); A(g, 'position', F.p, 3); A(g, 'dir', F.d, 2); A(g, 'off', F.o, 4); A(g, 'aux', F.a, 4); g.setIndex(F.i); add(g, this.mat).layers.enable(2); } if (F.ni.length) { const g = new THREE.BufferGeometry(); A(g, 'position', F.np, 3); A(g, 'aux', F.na, 4); g.setIndex(F.ni); add(g, this.net).renderOrder = 5; }
    this.sets.set(t.k, { t, ms, grid, copes: new Float32Array(copes), bush: new Float32Array(bush) }); this.near = [1e9, 1e9];
  }
  /** cope stones close to the rider are gathered again every few metres */
  update(x, z) {
    for (const { t, ms } of this.sets.values()) { const dx = Math.max(0, t.x - x, x - t.x - TILE), dz = Math.max(0, t.z - z, z - t.z - TILE); const see = dx * dx + dz * dz < this.walls.value ** 2; for (const m of ms) m.visible = see; }
    if (Math.hypot(x - this.near[0], z - this.near[1]) < 4) return; this.near = [x, z]; const r = this.band.value.y + 5, a = this.copes.attributes.iA, b = this.copes.attributes.iB; let n = 0;
    for (const { t, copes: C } of this.sets.values()) { if (x < t.x - r || x > t.x + TILE + r || z < t.z - r || z > t.z + TILE + r) continue; for (let i = 0; i < C.length && n < this.max; i += 8) if ((C[i] - x) ** 2 + (C[i + 2] - z) ** 2 < r * r) { for (let k = 0; k < 4; k++) { a.array[n * 4 + k] = C[i + k]; b.array[n * 4 + k] = C[i + 4 + k]; } n++; } }
    this.copes.instanceCount = n; for (const q of [a, b]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
  }
  /** pieces of clipped hedge within r, for the leaves: f(x, y, z, height, half width, turn) */
  leaves(x, z, r, f) { for (const { t, bush: B } of this.sets.values()) { if (x < t.x - r || x > t.x + TILE + r || z < t.z - r || z > t.z + TILE + r) continue; for (let i = 0; i < B.length; i += 6) if ((B[i] - x) ** 2 + (B[i + 2] - z) ** 2 < r * r) f(B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5]); } }
  /** what stands in the way near a point, as in plants.near */
  things(x, z, r, out) { for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const s = this.sets.get(key(x + a, z + b)); if (!s) continue; const l = s.grid[Math.floor((((z + b) % TILE + TILE) % TILE) / 16) * 16 + Math.floor((((x + a) % TILE + TILE) % TILE) / 16)]; if (this.done === l) continue; this.done = l; for (const q of l) if (Math.abs(q[0] - x) < r && Math.abs(q[1] - z) < r) out.push(q); } this.done = null; return out; }
}

const ZINC = [.60, .62, .63], OAK = [.45, .38, .28], GREY = [.50, .48, .43];
/** gates and stiles where the map has them. One that a ride passes through stands open */
export function gates(list, places) {
  for (const [kind, x, z, h, w, open] of list) places.put(x, z, (k, H) => {
    const c = Math.cos(h), s = Math.sin(h), at = u => [x + c * u, z - s * u], y0 = H(x, z), Y = u => { const p = at(u); return H(p[0], p[1]) - y0; }; k.at(x, y0, z, h); const a = w / 2, post = (u, r, t, col = OAK) => k.cyl(u, 0, Y(u) - .3, Y(u) + t, r, r * .96, 8, col, 1);
    if (kind === 'field') { post(-a - .1, .10, 1.42); post(a + .1, .10, 1.42); const swing = open ? 1.45 : 0, n = a * 2 - .06, q = (l, y) => { const u = -a + Math.cos(swing) * l, v = Math.sin(swing) * l; return [u, y + Y(-a) + (open ? 0 : (Y(a) - Y(-a)) * l / n), v]; }; for (const y of [.16, .30, .45, .61, .78, .96, 1.16]) k.beam(q(.03, y), q(n, y), .017, ZINC); for (const l of [.03, n]) k.beam(q(l, .14), q(l, 1.18), .022, ZINC); k.beam(q(n * .5, .16), q(n * .5, 1.16), .015, ZINC); k.beam(q(.05, .18), q(n * .5, 1.14), .013, ZINC); }
    else if (kind === 'hand') { const b = Math.max(.6, a); post(-b - .07, .07, 1.3); post(b + .07, .07, 1.3); const t = open ? 1.4 : .12, q = (l, y) => [-b + Math.cos(t) * l, y + Y(0), Math.sin(t) * l]; for (const y of [.22, .42, .62, .84, 1.08]) k.beam(q(.02, y), q(b * 2 - .05, y), .024, GREY, 1); for (const l of [.03, b * 2 - .06]) k.beam(q(l, .18), q(l, 1.14), .035, GREY, 1); k.beam(q(.05, .22), q(b * 2 - .08, 1.06), .02, GREY, 1); }
    else if (kind === 'stile') { for (const u of [-.6, .6]) post(u, .06, 1.25); for (const y of [.42, .72, 1.02]) k.beam([-.6, y, 0], [.6, y, 0], .035, GREY, 1); k.box(-.15, .15, .36, .41, -.55, .55, GREY, 1); for (const v of [-.42, .42]) k.box(-.05, .05, -.3, .36, v - .05, v + .05, OAK, 1); post(.42, .045, 1.55); k.disc(.42, 1.38, .06, .06, [.95, .80, .15], 0, 10); }
    else if (kind === 'kissing') { for (const u of [-.75, .55]) post(u, .065, 1.3); for (const v of [-.65, .65]) k.cyl(.95, v, -.3, 1.2, .05, .05, 6, OAK, 1); for (const y of [.35, .65, .95]) { for (const v of [-.65, .65]) k.beam([.55, y, 0], [.95, y, v], .02, GREY, 1); k.beam([-.75, y, 0], [.45, y, .28], .02, GREY, 1); } k.beam([.43, .2, .28], [.43, 1.1, .28], .028, GREY, 1); }
    else if (kind === 'grid') { k.box(-a, a, -.1, .012, -1.3, 1.3, [.10, .10, .10]); for (let v = -1.2; v <= 1.21; v += .2) k.box(-a, a, .0, .045, v - .045, v + .045, ZINC); for (const s of [-1, 1]) { k.box(s * a - .05, s * a + .05, -.1, .9, -1.35, -1.25, OAK, 1); k.box(s * a - .05, s * a + .05, -.1, .9, 1.25, 1.35, OAK, 1); k.beam([s * a, .8, -1.3], [s * a, .8, 1.3], .04, GREY, 1); } }
    else if (kind === 'lift') { k.box(-a - .5, -a - .2, -.1, 1.0, -.16, .16, COL.white); k.beam([-a - .35, .9, 0], [-a + .1, 3.9, 0], .045, COL.red); }
  });
}
