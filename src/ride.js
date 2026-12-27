// The rider's way through the world: the route, steering, bends, what is under the wheels, what stands in the way.
// No drawing in here either. "Left" is positive: heading grows to the left, x east, z south.
import { newRide, step, bendSpeed, SURFACE, G } from './physics.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

export class Route {
  constructor(j) {
    const p = j.points, n = p.length; this.n = n; this.p = p; this.real = j.realSeconds; this.s = new Float64Array(n); for (let i = 1; i < n; i++) this.s[i] = this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); this.L = this.s[n - 1];
    // bend (1 / radius) along the way, softened over a few metres
    const h = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }); for (let i = 1; i < n; i++) { while (h[i] - h[i - 1] > Math.PI) h[i] -= 2 * Math.PI; while (h[i] - h[i - 1] < -Math.PI) h[i] += 2 * Math.PI; } this.h = h;
    const k = h.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (h[b] - h[a]) / (this.s[b] - this.s[a]); }); this.k = k.map((_, i) => { let v = 0, w = 0; for (let j = -3; j <= 3; j++) { const q = k[i + j]; if (q === undefined) continue; const g = Math.exp(-j * j / 4); v += q * g; w += g; } return v / w; });
  }
  i(s) { let a = 0, b = this.n - 1; while (b - a > 1) { const m = a + b >> 1; if (this.s[m] <= s) a = m; else b = m; } return a; }
  at(s, off = 0) { s = clamp(s, 0, this.L); const i = this.i(s), t = (s - this.s[i]) / (this.s[i + 1] - this.s[i]), a = this.p[i], b = this.p[i + 1], h = this.h[i] + (this.h[i + 1] - this.h[i]) * t; return { x: a[0] + (b[0] - a[0]) * t + Math.cos(h) * off, z: a[1] + (b[1] - a[1]) * t - Math.sin(h) * off, y: a[2] + (b[2] - a[2]) * t, w: a[3], h, k: this.k[i] + (this.k[i + 1] - this.k[i]) * t }; }
  /** nearest place on the route, looked for around s0 (the loop passes some roads twice), or everywhere */
  nearest(x, z, s0 = null) { let a = 0, b = this.n - 2; if (s0 !== null) { a = this.i(Math.max(0, s0 - 25)); b = Math.min(this.n - 2, this.i(Math.min(this.L, s0 + 25)) + 1); } let best = 1e18, bs = 0, off = 0; for (let i = a; i <= b; i++) { const p = this.p[i], q = this.p[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l), ex = x - p[0] - dx * t, ez = z - p[1] - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; bs = this.s[i] + Math.sqrt(l) * t; off = (ex * dz - ez * dx) / Math.sqrt(l); } } return { s: bs, d: Math.sqrt(best), off }; }
}

export class Ride {
  /** ground: { height(x, z), under(x, z), things(x, z, r) -> [x, z, r, solid], boxes(x, z) } */
  constructor(route, ground, charge = 1) { this.route = route; this.g = ground; this.reset(charge); }
  reset(charge = 1, s = 14) { this.r = newRide(charge); this.done = false; this.dist0 = s; return this.place(s); }
  /** stand on the route, s metres along it */
  place(s) { const o = this.lane(s), a = this.route.at(s, o); this.r.v = 0; Object.assign(this, { s, x: a.x, z: a.z, h: a.h, k: 0, steer: 0, off: o, nudge: 0, lean: 0, slope: 0, crr: SURFACE.road, follow: true, hedge: 0, trail: [], auto: 0, dodge: 0, others: null, away: 0, stuck: 0, push: 0 }); for (let q = Math.max(0, s - 13); q < s; q += .25) { const b = this.route.at(q, o); this.trail.push([b.x, b.z]); } this.trail.push([this.x, this.z]); this.y = this.ground(this.x, this.z); this.slope = this.tilt(this.x, this.z, this.h); return this; }
  ground(x, z) { return this.g.height(x, z); }
  lane(s) { const w = this.route.at(s).w; return clamp((w - 2.2) * .42, 0, 1.15); }   // Britain: keep left
  tilt(x, z, h) { const a = Math.sin(h) * 1.6, b = Math.cos(h) * 1.6; return (this.ground(x + a, z + b) - this.ground(x - a, z - b)) / 3.2; }
  /** input: effort in watts, brake 0..1, steer -1 (right) .. 1 (left), mode */
  tick(dt, input) { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) this.sub(dt / n, input); const u = this.g.under(this.x, this.z); this.sun = u.sun; this.on = u.road < .15 ? 'road' : u.path < .1 ? 'path' : 'grass'; const want = this.hedge > 0 ? .22 : SURFACE[this.on]; this.crr += (want - this.crr) * Math.min(1, dt * 8); this.solid(dt); return this; }
  sub(dt, input) {
    const r = this.r, R = this.route; this.steer += (input.steer - this.steer) * Math.min(1, dt * 7); let want, brake = input.brake, effort = input.effort; const T0 = this.others; if (T0 && this.follow) { const m = clamp((T0.dodge - this.dodge) * 1.6, -1.15, 1.15) * clamp(r.v / 3, .3); this.slide = (this.slide || 0) + (m - (this.slide || 0)) * Math.min(1, dt * 4); this.dodge += this.slide * dt; } else this.dodge *= Math.exp(-dt * 2); const v = r.v, grip = bendSpeed(1) ** 2;
    if (this.follow) {
      const nudgeMax = Math.max(.2, R.at(this.s).w / 2 - .45); this.nudge += this.steer * dt * (1.1 + Math.min(v, 6) * .16); if (Math.abs(input.steer) < .05) this.nudge *= Math.exp(-dt * .25); const lane = this.lane(this.s); this.nudge = clamp(this.nudge, -nudgeMax - lane, nudgeMax - lane);
      const q = R.nearest(this.x, this.z, this.s); this.s = q.s; this.away = q.d; const look = clamp(1.6 + v * .62, 2.4, 9), t = R.at(this.s + look, this.lane(this.s + look) + this.nudge + this.dodge); let dx = t.x - this.x, dz = t.z - this.z; if (this.s + look > R.L) { const e = this.s + look - R.L; dx += Math.sin(t.h) * e; dz += Math.cos(t.h) * e; }
      const l = Math.hypot(dx, dz), a = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.h), Math.cos(Math.atan2(dx, dz) - this.h)); want = clamp(2 * Math.sin(a) / Math.max(l, 1.5), -.34, .34);
      // slow down for bends, gently and in time
      let need = 0; for (let d = 0; d < 42; d += 2) { const k = Math.abs(R.at(this.s + d).k); if (k < .012) continue; const m = grip / k * .72; if (v * v > m + 2 * 2.3 * d) need = Math.max(need, clamp((v * v - m) / (2 * Math.max(d, 1.2)) / 5.2)); }
      if (this.s > R.L - 30) need = Math.max(need, clamp(v * v / (2 * Math.max(R.L - 3 - this.s, .6)) / 5.2 - .05)); if (T0) need = Math.max(need, T0.need); this.auto += (need - this.auto) * Math.min(1, dt * 9); brake = Math.max(brake, this.auto); if (this.auto > .08) effort *= clamp(1 - this.auto * 4);
      if (!this.done && this.s > R.L - 5) { this.done = true; } if (this.done) { effort = 0; brake = Math.max(brake, .35); }
    } else { const most = Math.min(.36, grip * 1.1 / Math.max(v * v, 1)); want = this.steer * most; const q = R.nearest(this.x, this.z); this.away = q.d; if (Math.abs(q.s - this.s) < 60 || q.d < 6) this.s = q.s; this.auto = 0; if (!this.done && q.d < 12 && this.s > R.L - 5) this.done = true; }
    this.k += (want - this.k) * Math.min(1, dt * (this.follow ? 9 : 6));
    const sl = this.tilt(this.x, this.z, this.h); this.slope += (sl - this.slope) * Math.min(1, dt * 7); const ds = step(r, { effort, brake, mode: input.mode }, { slope: this.slope, crr: this.crr }, dt);
    this.h += this.k * ds; if (r.v < .15) this.h += (this.follow ? clamp(want * 6, -1, 1) : this.steer) * dt * 1.1;
    // too steep to ride: get off and push
    this.stuck = effort > 0 && r.v < .35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 4); this.push += ((this.stuck > 1.2 ? .75 : 0) - this.push) * Math.min(1, dt * 3); const go = ds + this.push * dt; this.x += Math.sin(this.h) * go; this.z += Math.cos(this.h) * go; r.dist += this.push * dt;
    const y = this.ground(this.x, this.z), hy = (this.ground(this.x + Math.sin(this.h) * .55, this.z + Math.cos(this.h) * .55) + this.ground(this.x - Math.sin(this.h) * .55, this.z - Math.cos(this.h) * .55)) / 2; this.y += (Math.max(y, hy) - this.y) * Math.min(1, dt * 26); if (Math.abs(this.y - y) > 1) this.y = y;
    this.lean += (Math.atan(r.v * r.v * this.k / G) * .9 - this.lean) * Math.min(1, dt * 6);
    const T = this.trail, e = T[T.length - 1]; if (Math.hypot(this.x - e[0], this.z - e[1]) > .25) { T.push([this.x, this.z]); if (T.length > 90) T.shift(); }
  }
  /** trees and walls stop a bicycle, hedges only slow it */
  solid(dt) { this.hedge = Math.max(0, this.hedge - dt); this.hit = false; if (this.follow && this.away < 3) return; for (const [x, z, r, hard] of this.g.things(this.x, this.z, 3)) { const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || .01, m = r + (hard ? .4 : 0); if (d < m) { if (hard) { this.x = x + dx / d * m; this.z = z + dz / d * m; const into = -(Math.sin(this.h) * dx + Math.cos(this.h) * dz) / d; if (into > 0) this.r.v *= 1 - into * .8; this.hit = true; } else this.hedge = .25; } }
    for (const [x, z, c, s, a, b] of this.g.boxes(this.x, this.z)) { const dx = this.x - x, dz = this.z - z, u = dx * c + dz * s, w = -dx * s + dz * c, pu = a + .6 - Math.abs(u), pw = b + .6 - Math.abs(w); if (pu > 0 && pw > 0) { const mu = pu < pw ? Math.sign(u) * pu : 0, mw = pu < pw ? 0 : Math.sign(w) * pw; this.x += mu * c - mw * s; this.z += mu * s + mw * c; this.r.v *= Math.exp(-dt * 8); this.hit = true; } } }
  /** the point d metres back along the way it came, softened */
  behind(d) { const T = this.trail, e = T[T.length - 1], f = Math.hypot(this.x - e[0], this.z - e[1]); let x = 0, z = 0, w = 0; for (let q = -6; q <= 6; q++) { const u = Math.max(0, d + q * .3 - f) / .25, i = clamp(T.length - 1 - u, 0, T.length - 1.001), a = Math.floor(i), t = i - a, g = Math.exp(-q * q / 14); x += g * (T[a][0] * (1 - t) + T[a + 1][0] * t); z += g * (T[a][1] * (1 - t) + T[a + 1][1] * t); w += g; } return { x: x / w, z: z / w }; }
}
