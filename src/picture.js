// From light to picture. The world is drawn once, in light rather than in screen colours, with four samples per pixel. Then a few
// small passes: soft shading in corners and the glow of bright things, both at half size or less, and one last pass that
// reflects the scene in puddles, turns light into film-like colour (ACES) and sharpens what was drawn below full size.
// Also here: the live shadows of trees, hedges and houses, one map around the rider that is redrawn only every few metres.
import { THREE, U } from './gl.js';
const CASTS = 2;   // the layer of things that throw shadows

const VERT = `varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const DEPTH = `uniform highp sampler2D uDepth;uniform vec4 uProj;uniform vec2 uClip;
float zAt(vec2 u){float d=texture2D(uDepth,u).r;return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x));}   // metres in front of the camera
vec3 posAt(vec2 u){float z=zAt(u);return vec3((u*2.-1.)/uProj.xy*z,-z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}`;
const AO = DEPTH + `varying vec2 vU;uniform vec2 uPx;uniform vec3 uSunV;uniform float uTaps,uContact;void main(){
  float z=zAt(vU);if(z>70.){gl_FragColor=vec4(1.);return;}
  vec3 p=posAt(vU),r=posAt(vU+vec2(uPx.x,0.)),l=posAt(vU-vec2(uPx.x,0.)),t=posAt(vU+vec2(0.,uPx.y)),b=posAt(vU-vec2(0.,uPx.y));
  vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b,n=normalize(cross(dx,dy));
  float R=.55+z*.02,k=ign(gl_FragCoord.xy),sum=0.;vec2 s=min(R*uProj.xy*.5/z,vec2(.12));
  for(int i=0;i<10;i++){if(float(i)>=uTaps)break;float a=(float(i)+k)*2.39996,q=sqrt((float(i)+.5)/uTaps);vec3 v=posAt(vU+vec2(cos(a),sin(a))*q*s)-p;float d=dot(v,v);sum+=max(0.,dot(v,n)-.012*z-.02)/(d+.02)*step(d,R*R*2.)*R;}
  float ao=1./(1.+sum/uTaps*2.6),c=0.;
  // a short look towards the sun: the small shadows that hold wheels, hooves and tufts to the ground
  if(uContact>0.&&z<26.&&dot(n,uSunV)>.05){vec3 o=p+n*(.01+z*.002);float st=.05+z*.004;for(int i=0;i<7;i++){vec3 q=o+uSunV*st*(float(i)+k+.3);vec2 u=q.xy/-q.z*uProj.xy*.5+.5;float g=-q.z-zAt(u);if(g>.015&&g<.25+z*.01){c=1.-float(i)/9.;break;}}c*=1.-smoothstep(16.,26.,z);}
  gl_FragColor=vec4(mix(ao,1.,smoothstep(40.,70.,z)),1.-c,0.,1.);}`;
const BLUR = DEPTH + `varying vec2 vU;uniform sampler2D uTex;uniform vec2 uPx;void main(){float z=zAt(vU),w=0.;vec2 s=vec2(0.);for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){vec2 u=vU+(vec2(float(i),float(j))-.5)*uPx;float k=1./(.02+abs(zAt(u)-z)/z);s+=texture2D(uTex,u).rg*k;w+=k;}gl_FragColor=vec4(s/w,0.,1.);}`;
const BRIGHT = `varying vec2 vU;uniform sampler2D uTex;uniform vec2 uPx;void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 q=clamp(texture2D(uTex,vU+o*uPx).rgb,0.,40.);float l=max(q.r,max(q.g,q.b)),k=1./(1.+l);c+=q*smoothstep(1.15,2.6,l)*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`;
const DOWN = `varying vec2 vU;uniform sampler2D uTex;uniform vec2 uPx;void main(){vec3 c=texture2D(uTex,vU).rgb*4.;c+=texture2D(uTex,vU+uPx).rgb+texture2D(uTex,vU-uPx).rgb+texture2D(uTex,vU+uPx*vec2(1.,-1.)).rgb+texture2D(uTex,vU-uPx*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/8.,1.);}`;
const UP = `varying vec2 vU;uniform sampler2D uTex;uniform vec2 uPx;void main(){vec3 c=vec3(0.);c+=texture2D(uTex,vU+uPx*vec2(-1.,0.)).rgb+texture2D(uTex,vU+uPx*vec2(1.,0.)).rgb+texture2D(uTex,vU+uPx*vec2(0.,1.)).rgb+texture2D(uTex,vU+uPx*vec2(0.,-1.)).rgb;c+=2.*(texture2D(uTex,vU+uPx*.5).rgb+texture2D(uTex,vU-uPx*.5).rgb+texture2D(uTex,vU+uPx*vec2(.5,-.5)).rgb+texture2D(uTex,vU-uPx*vec2(.5,-.5)).rgb);gl_FragColor=vec4(c/12.,1.);}`;
const FINAL = DEPTH + `varying vec2 vU;uniform sampler2D uTex,uGlow,uAo;uniform vec2 uPx;uniform vec3 uUp,uGrade;uniform vec4 uLa[8],uLb[8];uniform float uDark,uHdrOn,uAoK,uGlowK,uSsrK,uSharp,uConK;
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 s=texture2D(uTex,vU);vec3 c=s.rgb;
  if(uSharp>0.){vec3 m=(texture2D(uTex,vU+vec2(uPx.x,0.)).rgb+texture2D(uTex,vU-vec2(uPx.x,0.)).rgb+texture2D(uTex,vU+vec2(0.,uPx.y)).rgb+texture2D(uTex,vU-vec2(0.,uPx.y)).rgb)*.25;c+=clamp((c-m)*uSharp,-.14*c,.14*c);}
  if(uHdrOn<.5){gl_FragColor=vec4(c,1.);return;}
  if(uAoK>0.){vec2 a=texture2D(uAo,vU).rg;c*=mix(1.,a.r,uAoK)*mix(1.,.55+.45*a.g,uConK);}
  float wet=1.-s.a;
  if(uSsrK>0.&&wet>.05){vec3 p=posAt(vU),v=normalize(p),r=reflect(v,uUp);float t=.25,k=ign(gl_FragCoord.xy);for(int i=0;i<18;i++){vec3 q=p+r*t*(1.+.3*k);vec2 u=q.xy/-q.z*uProj.xy*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||q.z>-.3)break;float g=-q.z-zAt(u);if(g>0.&&g<.3+t*.4){float e=smoothstep(0.,.08,min(u.x,min(1.-u.x,1.-u.y))),f=.05+.95*pow(1.-max(dot(-v,uUp),0.),5.);c=mix(c,texture2D(uTex,u).rgb,wet*e*min(f*1.15,1.)*uSsrK);break;}t*=1.32;}}
  // lamps: the picture so far is lit by a dim sky, so more light on a thing is that picture, brighter
  if(uDark>.02){vec3 p=posAt(vU),sum=vec3(0.);float z=-p.z;if(z<160.){for(int i=0;i<8;i++){vec4 A=uLa[i],B=uLb[i];if(A.w<=0.)continue;vec3 v=p-A.xyz;float d=length(v),k=A.w/(1.+d*d*.018)*(1.-smoothstep(38.,60.,d));if(B.w>0.)k*=pow(smoothstep(B.w,1.,dot(v/max(d,.01),B.xyz)),1.35)*smoothstep(.1,1.2,d);else k*=1.-smoothstep(9.,17.,d);sum+=mix(vec3(1.,.93,.80),vec3(1.,.70,.40),step(B.w,0.))*k;}c+=(c+max(c.r,max(c.g,c.b))*.25+.0015)*sum*uDark;}}
  if(uGlowK>0.)c+=texture2D(uGlow,vU).rgb*uGlowK;
  c*=vec3(1.+.05*uGrade.z,1.,1.-.05*uGrade.z);c=aces(clamp(c,0.,60.)*uGrade.x);float l=dot(c,vec3(.2126,.7152,.0722)),gr=clamp((c.g-max(c.r*.98,c.b))*5.,0.,1.);
  // leaves and grass: less neon, a little cooler and deeper, as in film
  c=mix(c,mix(vec3(l),c,.80)*vec3(.95,.95,1.04),gr);c=mix(vec3(l),c,uGrade.y);c=mix(c,c*c*(3.-2.*c),.16);c*=mix(vec3(.985,1.,1.025),vec3(1.015,1.,.98),smoothstep(.1,.7,l));vec2 e=vU-.5;c*=1.-dot(e,e)*.22;
  c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(ign(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}`;

export class Picture {
  constructor(R, scene, cam) {
    this.R = R; this.scene = scene; this.cam = cam; const x = R.extensions; this.float = x.has('EXT_color_buffer_float'); this.hdr = this.float || x.has('EXT_color_buffer_half_float'); U.uHdr.value = this.hdr ? 1 : 0; this.k = { ao: 0, contact: 0, glow: 0, ssr: 0 };
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.tri.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.tri); this.eye = new THREE.Camera();
    const u = this.u = { uDepth: { value: null }, uProj: { value: new THREE.Vector4() }, uClip: { value: new THREE.Vector2() }, uSunV: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uTaps: { value: 8 }, uContact: { value: 1 }, uGlow: { value: null }, uAo: { value: null }, uHdrOn: U.uHdr, uAoK: { value: 0 }, uConK: { value: 0 }, uGlowK: { value: 0 }, uSsrK: { value: 0 }, uSharp: { value: 0 }, uGrade: { value: new THREE.Vector3(.88, 1, 0) }, uDark: { value: 0 }, uLa: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLb: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
    const m = f => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...u, uTex: { value: null }, uPx: { value: new THREE.Vector2() } } }); this.m = { ao: m(AO), blur: m(BLUR), bright: m(BRIGHT), down: m(DOWN), up: m(UP), final: m(FINAL) };
    this.m.up.blending = THREE.AdditiveBlending; this.m.up.transparent = true;
    // shadows
    this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 60, 640); this.sun.layers.set(CASTS); this.at = new THREE.Vector3(1e9, 0, 0); this.v = new THREE.Vector3(); this.swap = new Map(); this.stale = true; this.casts(1024, 45);
  }
  /** how good: { msaa, ao, contact, glow, ssr, cast, half, taps } */
  set(o) { const old = this.o || {}; this.o = o; if (old.msaa !== o.msaa || !!old.ssr !== !!o.ssr) this.dirty = true; if (this.map.width !== o.cast || this.half !== o.half) this.casts(o.cast, o.half); U.uCastTaps.value = o.taps; }
  casts(s, half) { this.map?.dispose(); const t = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; this.map = new THREE.WebGLRenderTarget(s, s, { format: THREE.RedFormat, depthTexture: t }); this.half = half; this.R.initRenderTarget(this.map); U.uCast.value = t; U.uCastPx.value = 1 / s; const c = this.sun; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); this.stale = true; }
  /** w, h: pixels of the canvas. scale: how much of that the world is drawn at */
  size(w, h, scale) {
    const a = Math.max(2, Math.round(w * scale)), b = Math.max(2, Math.round(h * scale)); if (this.main && this.main.width === a && this.main.height === b && !this.dirty) return; this.dirty = false; for (const t of [this.main, this.ao, this.ao2, ...(this.glow || [])]) if (t) { t.depthTexture?.dispose(); t.dispose(); }
    const light = this.o.ssr || !this.float ? { type: THREE.HalfFloatType, format: THREE.RGBAFormat } : { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }, L = this.hdr ? light : {}, lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }, d = new THREE.DepthTexture(a, b, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(a, b, { ...lin, ...L, depthBuffer: true, depthTexture: d, samples: this.o.msaa }); const half = q => [Math.max(2, Math.round(a / q)), Math.max(2, Math.round(b / q))], two = { ...lin, format: THREE.RGFormat }; this.ao = new THREE.WebGLRenderTarget(...half(2), two); this.ao2 = new THREE.WebGLRenderTarget(...half(2), two); this.glow = [4, 8, 16, 32, 64].map(q => new THREE.WebGLRenderTarget(...half(q), { ...lin, ...(this.hdr ? this.float ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : light : {}) }));
    this.w = a; this.h = b; this.u.uSharp.value = a < w * .97 ? .55 : .22;
  }
  /** lamps after dark: [x, y, z, strength, way x, y, z, cosine of the cone (0: shines all round)], nearest first */
  lamps(list) { const u = this.u, V = this.cam.matrixWorldInverse, v = this.v; for (let i = 0; i < 8; i++) { const l = list[i], a = u.uLa.value[i], b = u.uLb.value[i]; if (!l) { a.w = 0; continue; } v.set(l[0], l[1], l[2]).applyMatrix4(V); a.set(v.x, v.y, v.z, l[3]); v.set(l[4], l[5], l[6]).transformDirection(V); b.set(v.x, v.y, v.z, l[7]); } }
  pass(m, from, to, px = from) { const R = this.R; m.uniforms.uTex.value = from.texture; m.uniforms.uPx.value.set(1 / px.width, 1 / px.height); this.tri.material = m; R.setRenderTarget(to); R.render(this.flat, this.eye); }
  /** shadows of what stands still: only when the rider has gone some metres, always on the same grid, so nothing shimmers */
  shadows(x, y, z, h) {
    const f = this.half * .42, X = x + Math.sin(h) * f, Z = z + Math.cos(h) * f; if (!this.stale && Math.hypot(X - this.at.x, Z - this.at.z) < this.half * .11 && Math.abs(y - this.at.y) < 6) return false; this.stale = false; const R = this.R, c = this.sun, s = U.uSun.value, px = 2 * this.half / this.map.width; this.at.set(X, y, Z);
    c.up.set(0, 1, 0); c.position.copy(this.at).addScaledVector(s, 330); c.lookAt(this.at); c.updateMatrixWorld(); const v = this.v.setFromMatrixPosition(c.matrixWorldInverse), dx = Math.round(v.x / px) * px - v.x, dy = Math.round(v.y / px) * px - v.y; c.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), -dx).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), -dy); c.updateMatrixWorld(); U.uCastM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const back = [], t = U.uTime.value; U.uTime.value = 0; for (const m of this.scene.children) if (m.isMesh && m.visible && m.layers.isEnabled(CASTS)) { let k = this.swap.get(m.material); if (!k) { const M = m.material; k = new THREE.ShaderMaterial({ vertexShader: M.vertexShader, fragmentShader: M.fragmentShader, uniforms: M.uniforms, defines: { CAST: 1 } }); k.alphaToCoverage = false; k.blending = THREE.NoBlending; k.colorWrite = false; k.side = THREE.DoubleSide; k.polygonOffset = true; k.polygonOffsetFactor = 1.5; k.polygonOffsetUnits = 6; this.swap.set(M, k); } back.push([m, m.material]); m.material = k; }
    R.setRenderTarget(this.map); R.clear(); R.render(this.scene, c); R.setRenderTarget(null); for (const [m, M] of back) m.material = M; U.uTime.value = t; U.uCastOn.value = 1; return true;
  }
  /** dt: things that are switched on or off fade in and out */
  render(dt) {
    const { R, cam, u, o, k, m } = this, to = (n, x) => k[n] += (x - k[n]) * Math.min(1, dt * 2.5) || 0; to('ao', o.ao ? 1 : 0); to('contact', o.contact ? 1 : 0); to('glow', o.glow ? 1 : 0); to('ssr', o.ssr ? 1 : 0);
    R.setRenderTarget(this.main); R.clear(); R.render(this.scene, cam); const e = cam.projectionMatrix.elements; u.uDepth.value = this.main.depthTexture; u.uDark.value = U.uNight.value; u.uProj.value.set(e[0], e[5], 0, 0); u.uClip.value.set(cam.near, cam.far); u.uSunV.value.copy(U.uSun.value).transformDirection(cam.matrixWorldInverse); u.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    const ao = this.hdr && k.ao > .02, glow = this.hdr && k.glow > .02; u.uAoK.value = ao ? k.ao * .85 : 0; u.uConK.value = ao ? k.contact : 0; u.uGlowK.value = glow ? k.glow * .16 : 0; u.uSsrK.value = this.hdr && k.ssr > .02 && this.main.texture.format === THREE.RGBAFormat ? k.ssr : 0;
    if (ao) { u.uTaps.value = o.ao || 6; u.uContact.value = k.contact > .02 ? 1 : 0; u.uAo.value = null; this.pass(m.ao, this.main, this.ao); this.pass(m.blur, this.ao, this.ao2); u.uAo.value = this.ao2.texture; }
    if (glow) { const g = this.glow; u.uGlow.value = null; this.pass(m.bright, this.main, g[0], g[0]); for (let i = 1; i < g.length; i++) this.pass(m.down, g[i - 1], g[i]); for (let i = g.length - 1; i > 0; i--) this.pass(m.up, g[i], g[i - 1]); u.uGlow.value = g[0].texture; }
    this.pass(m.final, this.main, null);
  }
}
export const casting = o => o.traverse(m => m.layers.enable(CASTS));
