// People on foot: one soft figure, drawn many times, that walks, stands, turns its head and waves. One in ten wears a cow print.
import { THREE, U, mat, clamp } from './gl.js';
import { cap, egg, smin, skin, PATCH } from './cow.js';
// what a corner is made of: skin, coat, trousers, dark (hair, shoes)
const SKIN = [1, 0, 0, 0], COAT = [0, 1, 0, 0], LEGS = [0, 0, 1, 0], DARK = [0, 0, 0, 1];
const HIP = .90, KNEE = .49, SHO = 1.39, ELB = 1.11;

function figure(h) {
  const parts = [], add = (id, f, lo, hi, paint) => { const g = skin(f, lo, hi, h, paint); parts.push([id, g]); };
  add(0, p => { let d = smin(egg(p, [0, 1.20, 0], [.205, .30, .135]), egg(p, [0, .95, -.005], [.18, .17, .14]), .12); d = smin(d, cap(p, [-.15, 1.40, -.01], [.15, 1.40, -.01], .068), .07); d = smin(d, cap(p, [0, 1.42, -.01], [0, 1.52, .005], .052), .04); return smin(Math.min(d, egg(p, [0, 1.63, .012], [.082, .115, .098])), egg(p, [0, 1.605, .112], [.016, .024, .022]), .02); }, [-.30, .72, -.24], [.30, 1.82, .24], p => p[1] > 1.485 ? (p[1] > 1.675 || p[2] < -.012 && p[1] > 1.545 ? DARK : SKIN) : p[1] > .86 ? COAT : LEGS);
  for (const s of [1, -1]) {
    const x = s * .092, a = s * .225;
    add(s > 0 ? 1 : 2, p => Math.min(smin(cap(p, [x, HIP, 0], [x, KNEE, .005], .088, .062), cap(p, [x, KNEE, .005], [x, .10, -.012], .060, .046), .03), cap(p, [x, .050, -.045], [x, .040, .135], .046, .036)), [x - .15, -.04, -.17], [x + .15, 1.03, .24], p => p[1] < .105 ? DARK : LEGS);
    add(s > 0 ? 3 : 4, p => Math.min(smin(cap(p, [s * .185, SHO, -.01], [a, ELB, -.01], .060, .048), cap(p, [a, ELB, -.01], [a, .88, .01], .046, .036), .03), egg(p, [a, .815, .018], [.030, .058, .040])), [a - .14, .70, -.12], [a + .14, 1.50, .14], p => p[1] < .865 ? SKIN : COAT);
  }
  let n = 0, m = 0; for (const [, g] of parts) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 4), K = new Float32Array(n), I = new Uint32Array(m); let o = 0, w = 0;
  for (const [id, g] of parts) { const A = g.attributes, c = A.position.count; P.set(A.position.array, o * 3); N.set(A.normal.array, o * 3); C.set(A.col.array, o * 4); K.fill(id, o, o + c); for (const i of g.index.array) I[w++] = i + o; o += c; }
  const G = new THREE.InstancedBufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['col', C, 4], ['part', K, 1]]) G.setAttribute(k, new THREE.BufferAttribute(a, s)); G.setIndex(new THREE.BufferAttribute(I, 1)); return G;
}

const VS = `attribute vec4 col,iP,iQ,iR;attribute float part;varying vec3 vN,vW,vP;varying vec4 vC,vQ,vR;
void rx(inout vec3 p,inout vec3 n,float y,float a){float s=sin(a),c=cos(a);p.y-=y;p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);p.y+=y;n=vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z);}
void rz(inout vec3 p,inout vec3 n,vec2 o,float a){float s=sin(a),c=cos(a);p.xy-=o;p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+o;n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}
void main(){vec3 p=position,n=normal;vP=p;float f=iQ.x,g=iQ.y,w=smoothstep(0.,.35,iQ.z);
  if(part>.5&&part<2.5){float a=f+(part>1.5?3.14159:0.),k=1.-smoothstep(${KNEE - .05},${KNEE + .05},p.y);rx(p,n,${KNEE},k*g*(.10+.66*max(0.,cos(a+.35))));rx(p,n,${HIP},-g*.40*sin(a));}
  else if(part>2.5){float a=f+(part>3.5?0.:3.14159),k=1.-smoothstep(${ELB - .05},${ELB + .05},p.y),u=part>3.5?w:0.;rx(p,n,${ELB},-k*mix(.12+g*.22,.5,u));if(u>0.)rz(p,n,vec2(-.225,${ELB}),-k*u*(.25+.45*sin(uTime*11.)));rx(p,n,${SHO},-g*.38*sin(a)*(1.-u));rz(p,n,vec2(part>3.5?-.185:.185,${SHO}),part>3.5?-u*2.45:0.);}
  else{float k=smoothstep(1.48,1.56,p.y),a=iR.z*k,s=sin(a),c=cos(a);p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);p.x+=sin(f)*.012*g;}
  p.y+=g*(.018*abs(cos(f))-.012);p*=iR.w;float s=sin(iP.w),c=cos(iP.w);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);vN=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
  vW=iP.xyz+p;vC=col;vQ=iQ;vR=iR;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const FS = PATCH + `varying vec3 vN,vW,vP;varying vec4 vC,vQ,vR;float h1(float x){return fract(sin(x*91.7)*4375.5);}
vec3 pick(float d,float k){float a=h1(d*7.+k),b=h1(d*13.+k*3.);vec3 c=a<.16?vec3(.10,.13,.22):a<.30?vec3(.34,.10,.10):a<.44?vec3(.13,.23,.15):a<.56?vec3(.70,.52,.12):a<.68?vec3(.16,.38,.52):a<.80?vec3(.46,.40,.32):a<.90?vec3(.60,.22,.34):vec3(.07);return c*(.75+.6*b);}
void main(){if(ign(gl_FragCoord.xy)<smoothstep(132.,172.,vR.y)||ign(gl_FragCoord.xy+7.)<smoothstep(1.9,.9,distance(cameraPosition,vW)))discard;
  float d=vQ.w,cow=step(.90,d);vec3 v=normalize(cameraPosition-vW),n=normalize(vN);float near=exp(-distance(cameraPosition,vW)*.09);
  float s=h1(d*31.);vec3 sk=mix(vec3(.70,.44,.33),vec3(.20,.10,.065),s*s),co=pick(d,1.),tr=mix(vec3(.05,.07,.13),vec3(.20,.17,.13),h1(d*17.))*(.6+.9*h1(d*5.)),hr=h1(d*43.)<.3?pick(d,5.):mix(vec3(.05,.03,.02),vec3(.42,.30,.18),h1(d*23.)*h1(d*3.));
  if(cow>.5)co=mix(vec3(.80,.78,.73),vec3(.03,.028,.03),patches(vP*1.25,h1(d*99.)));
  vec4 w=vC*vC*vC;w/=max(w.x+w.y+w.z+w.w,1e-4);float zip=smoothstep(.010,.005,abs(vP.x))*step(0.,vP.z)*w.y*(1.-cow)*near;hr=mix(vec3(.035),hr,step(1.,vP.y));
  vec3 c=sk*w.x+co*w.y+tr*w.z+hr*w.w;c*=1.-.45*zip;c*=.86+.22*texture2D(uNoise,vP.xy*2.3+vP.z).r;
  // eyes: two dark dots, enough from a passing bike
  vec2 e=vec2(abs(vP.x)-.032,vP.y-1.637);c*=1.-.85*smoothstep(.013,.008,length(e*vec2(1.,1.2)))*step(.05,vP.z)*near;
  n=normalize(mix(n,bump(n,vW,texture2D(uNoise,vP.xy*4.+vP.zz*3.).g*.006),near*w.y));float sun=sunlit(vW+n*.03,vR.x),open=mix(.62,1.,smoothstep(0.,1.2,vP.y));
  gl_FragColor=show(haze(c*light(n,sun,open)+shine(n,v,mix(.75,.45,cow*w.y),.035,sun,open*.35),vW));}`;

export class People {
  constructor(scene, n, light) {
    this.max = n; const G = figure(light ? .034 : .026); for (const k of ['iP', 'iQ', 'iR']) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); G.instanceCount = 0; this.g = G;
    this.m = new THREE.Mesh(G, mat({ vertexShader: VS, fragmentShader: FS })); this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  /** list: walkers, me: who they look at when he rings */
  update(list, me, cam) {
    const e = cam.matrixWorld.elements, dx = -e[8], dz = -e[10], c = cam.position, A = this.g.attributes; let i = 0; for (const q of list) {
      if (i >= this.max || (q.x - c.x) * dx + (q.z - c.z) * dz < -4) continue; let look = Math.sin(U.uTime.value * .35 + q.dice * 40) * .35; if (q.wave > 0) { const a = Math.atan2(me.x - q.x, me.z - q.z) - q.h; look = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.25, 1.25) * Math.min(1, q.wave * 2); }
      A.iP.array.set([q.x, q.y, q.z, q.h], i * 4); A.iQ.array.set([q.phase, q.gait ?? 1, q.wave, q.dice], i * 4); A.iR.array.set([q.lit, q.far ?? 0, look, .93 + (q.dice * 37 % 1) * .14], i * 4); i++; }
    this.g.instanceCount = i; this.m.visible = i > 0; for (const k of ['iP', 'iQ', 'iR']) A[k].needsUpdate = true;
  }
}
