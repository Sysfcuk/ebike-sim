// Weather and time of day. A mood is a list of numbers for the sun, the sky, the haze, the wet and the picture; going from one
// to another is a slow blend of all of them. The sun keeps its side of the sky, because far shadows are baked into the land.
import { THREE, U, mat, clamp, rng } from './gl.js';
/** el: height of the sun in degrees. sun, low, high: its light, the light from below and from the sky. zen, hor, glow: the sky. fog: haze per
    metre, mist, how deep the mist lies (m). cloud: how much, bright side, dark side. grade: exposure, colour, warmth */
const M = (name, o) => ({ name, wet: 0, rain: 0, night: 0, stars: 0, ...o });
export const MOODS = {
  day: M('Afternoon', { el: 37, sun: [1.66, 1.42, 1.02], low: [.20, .21, .13], high: [.40, .52, .66], zen: [.17, .40, .76], hor: [.80, .86, .88], glow: [1.05, .90, .68], fog: [.00021, 0, 30], cloud: [.54, .72], cloudL: [1.12, 1.07, 1], cloudD: [.74, .79, .86], grade: [.88, 1, 0] }),
  gold: M('Golden hour', { el: 15, sun: [2.25, 1.30, .56], low: [.22, .17, .11], high: [.34, .40, .56], zen: [.22, .38, .66], hor: [1.02, .78, .50], glow: [1.55, .82, .34], fog: [.00034, .0006, 34], cloud: [.50, .74], cloudL: [1.35, .92, .60], cloudD: [.62, .56, .66], grade: [.92, 1.04, .6] }),
  mist: M('Morning mist', { el: 17, sun: [1.70, 1.28, .84], low: [.21, .21, .17], high: [.50, .57, .64], zen: [.36, .54, .76], hor: [.96, .90, .80], glow: [1.25, .98, .66], fog: [.00040, .0105, 30], cloud: [.58, .80], cloudL: [1.10, 1.0, .90], cloudD: [.80, .82, .88], wet: .25, grade: [.86, .92, .25] }),
  rain: M('Showers', { el: 52, sun: [.20, .21, .22], low: [.20, .21, .19], high: [.74, .81, .88], zen: [.46, .52, .58], hor: [.70, .74, .76], glow: [.86, .86, .84], fog: [.00068, .0011, 60], cloud: [.22, .60], cloudL: [.86, .88, .90], cloudD: [.42, .47, .54], wet: 1, rain: 1, grade: [.98, .90, -.3] }),
  dusk: M('Dusk', { el: 7, sun: [.86, .38, .26], low: [.10, .09, .10], high: [.22, .26, .44], zen: [.07, .12, .30], hor: [.78, .40, .32], glow: [1.45, .52, .22], fog: [.00036, .0022, 34], cloud: [.50, .74], cloudL: [.95, .42, .34], cloudD: [.20, .20, .32], wet: .15, night: .8, stars: .35, grade: [1.10, 1.02, .2] }),
  night: M('Moonlight', { el: 40, sun: [.17, .22, .32], low: [.018, .024, .032], high: [.052, .074, .125], zen: [.012, .024, .065], hor: [.055, .085, .150], glow: [.10, .13, .20], fog: [.00026, .0016, 32], cloud: [.56, .76], cloudL: [.10, .12, .17], cloudD: [.03, .04, .07], wet: .1, night: 1, stars: 1, grade: [1.35, .80, -.6] }),
};
/** the whole day in one ride: where on the way each mood stands */
const DAY = [[0, 'mist'], [.12, 'mist'], [.24, 'day'], [.50, 'day'], [.66, 'gold'], [.82, 'gold'], [.93, 'dusk'], [1, 'dusk']];
const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : (t < .5 ? a[k] : b[k]); return o; };

export class Sky {
  constructor(scene, picture, phone) {
    this.picture = picture; const s = U.uSun.value; this.az = Math.atan2(s.x, s.z); this.now = MOODS.day; this.goal = 'day'; this.t = 1; this.el = -99;
    // rain: streaks in a box that travels with the camera; each falls round and round in it
    const n = phone ? 700 : 1500, g = new THREE.InstancedBufferGeometry(), R = rng(3), o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = R(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    this.rain = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uFall: { value: 0 }, uGo: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec4 iO;uniform vec3 uGo;varying float vA;varying vec2 vU;void main(){vec3 B=vec3(22.,13.,22.),v=vec3(1.6,-9.5,.9);vec3 q=iO.xyz*B+v*uTime*(.85+.3*iO.w);vec3 c=cameraPosition,p=mod(q-c+B*.5,B)-B*.5+c;vec3 d=normalize(v-uGo),e=normalize(cross(d,normalize(p-c)));float z=distance(p,c);p+=d*position.y*(.30+.25*iO.w)*(1.+length(uGo)*.05)+e*position.x*(.0022+z*.0007);vA=smoothstep(.6,2.2,z)*(1.-smoothstep(8.,11.,z));vU=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uFall;varying float vA;varying vec2 vU;void main(){vec4 c=show(uAmbH*1.5+uSunC*.12);gl_FragColor=vec4(c.rgb,vA*uFall*.26*(1.-vU.x*vU.x)*sin(vU.y*3.14159));}` })); this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false; scene.add(this.rain); this.put(MOODS.day);
  }
  /** choose a mood by name, or 'all' for a whole day in one ride. quick: no blend */
  choose(k, quick) { this.goal = MOODS[k] || k === 'all' ? k : 'day'; this.from = this.now; this.t = quick ? 1 : 0; if (quick) this.want = null; }
  target(p) { if (this.goal !== 'all') return MOODS[this.goal]; let i = 1; while (i < DAY.length - 1 && DAY[i][0] < p) i++; const [a, m] = DAY[i - 1], [b, n] = DAY[i]; const t = clamp((p - a) / (b - a)); return mix(MOODS[m], MOODS[n], t * t * (3 - 2 * t)); }
  /** p: how far along the ride, 0 to 1; (vx, vz): how fast the camera moves, for the slant of the rain */
  update(dt, p, vx = 0, vz = 0) {
    const g = this.target(p); if (this.t < 1) { this.t = Math.min(1, this.t + dt / 3.2); const t = this.t; this.put(mix(this.from, g, t * t * (3 - 2 * t))); } else if (this.goal === 'all' ? Math.abs(p - (this.p ?? -1)) > .0015 : this.want !== this.goal) { this.p = p; this.want = this.goal; this.put(g); }
    const r = this.rain; r.visible = this.now.rain > .02; r.material.uniforms.uFall.value = this.now.rain; r.material.uniforms.uGo.value.set(vx, 0, vz);
  }
  put(m) {
    this.now = m; const V = (u, a) => U[u].value.fromArray(a); V('uSunC', m.sun); V('uAmbL', m.low); V('uAmbH', m.high); V('uZen', m.zen); V('uHor', m.hor); V('uGlo', m.glow); U.uFog.value.set(m.fog[0], m.fog[1], m.fog[2], m.stars); U.uCloud.value.set(m.cloud[0], m.cloud[1]); V('uCloudL', m.cloudL); V('uCloudD', m.cloudD); U.uWet.value = m.wet; U.uNight.value = m.night; this.picture.u.uGrade.value.set(...m.grade);
    if (Math.abs(m.el - this.el) > .35) { this.el = m.el; const e = m.el * Math.PI / 180, c = Math.cos(e); U.uSun.value.set(Math.sin(this.az) * c, Math.sin(e), Math.cos(this.az) * c); this.picture.stale = true; }
  }
}
