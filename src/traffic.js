// Cars and cyclists on the real roads. No drawing in here. Britain: everyone keeps left.
// Everything that moves is a "body": { x, z, h, v, L, W, kind }, the rider too. Left is positive, as in ride.js.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export const KINDS = [ // length, width, wheelbase, front overhang, how common
  { name: 'hatch', L: 4.0, W: 1.75, base: 2.52, nose: .78, n: 5 }, { name: 'estate', L: 4.62, W: 1.80, base: 2.76, nose: .88, n: 3 },
  { name: 'suv', L: 4.45, W: 1.86, base: 2.66, nose: .86, n: 3 }, { name: 'van', L: 5.2, W: 1.95, base: 3.2, nose: .92, n: 1.6 },
];
export const BIKEKIND = { name: 'bike', L: 1.75, W: .62, base: .87, nose: .35 };
export const SEEN = 700;            // metres: beyond this nothing is drawn, and things come and go only there
const WEIGHT = [0, .5, 2, 6, 8, 9]; // how much traffic likes a road, by its importance

export class Roads {
  constructor(j) {
    this.N = j.nodes.map(([x, z]) => ({ x, z, out: [], major: null }));
    this.E = j.edges.map(([a, b, w, rank, one, v, p], id) => { const n = p.length / 2, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])); return { id, a, b, w, rank, one: Math.sign(one), ring: Math.abs(one) > 1, v, p, n, s, L: s[n - 1] }; }); this.stops = new Map();
    for (const e of this.E) { if (e.one >= 0) this.N[e.a].out.push([e, 1]); if (e.one <= 0) this.N[e.b].out.push([e, -1]); }
    for (const n of this.N) n.arms = []; for (const e of this.E) { this.N[e.a].arms.push([e, 1]); this.N[e.b].arms.push([e, -1]); }
    // at every junction two arms are the main road: the important and straight pair
    for (const n of this.N) { if (n.arms.length < 3) continue; let best = -1e9; for (let i = 0; i < n.arms.length; i++) for (let k = 0; k < i; k++) { const [e, d] = n.arms[i], [f, g] = n.arms[k], q = (e.rank + f.rank) * 1.2 - Math.cos(this.dir(e, d) - this.dir(f, g)) * 2 + (e.ring && f.ring ? 9 : 0); if (q > best) { best = q; n.major = [e.id, f.id]; } } }
  }
  /** heading when leaving the start (d = 1) or the end (d = -1) of a piece of road */
  dir(e, d) { const p = e.p, m = Math.min(e.n - 1, 3), i = d > 0 ? 0 : e.n - 1, k = d > 0 ? m : e.n - 1 - m; return Math.atan2(p[k * 2] - p[i * 2], p[k * 2 + 1] - p[i * 2 + 1]); }
  at(e, s) { let i = 1; while (i < e.n - 1 && e.s[i] < s) i++; const t = clamp((s - e.s[i - 1]) / (e.s[i] - e.s[i - 1])), p = e.p; return [p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * t, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * t]; }
}

/** the way one driver takes: points about 2 m apart along the middle of the road, corners rounded, new roads added at the far end */
class Way {
  constructor(roads, e, d, s, R) { this.roads = roads; this.R = R; this.raw = []; this.x = []; this.z = []; this.s = []; this.w = []; this.k = []; this.v = []; this.h = []; this.node = []; this.stop = []; this.end = false; this.e = e; this.d = d; this.add(e, d, s); while (!this.end && this.raw.length < 110) this.next(); this.bake(); }
  add(e, d, from = 0) { const n = Math.max(1, Math.round((e.L - from) / 2)); const st = (this.roads.stops.get(e.id) || []).filter(q => q.d === d).map(q => [d > 0 ? q.s : e.L - q.s, q]), half = (e.L - from) / n / 2; for (let i = this.raw.length ? 1 : 0; i <= n; i++) { const u = from + (e.L - from) * i / n, [x, z] = this.roads.at(e, d > 0 ? u : e.L - u); this.raw.push({ x, z, w: e.w, v: e.v, e: e.id, d, node: i === n ? (d > 0 ? e.b : e.a) : -1, stop: st.find(q => q[0] > u - half && q[0] <= u + half)?.[1] }); } this.e = e; this.d = d; }
  next() {
    const N = this.roads.N[this.d > 0 ? this.e.b : this.e.a], back = wrapA(this.roads.dir(this.e, -this.d) + Math.PI); let sum = 0; const o = [];
    for (const [e, d] of N.out) { if (e === this.e) continue; const t = Math.abs(wrapA(this.roads.dir(e, d) - back)); if (t > 2) continue; const q = WEIGHT[e.rank] * (.35 + Math.max(0, Math.cos(t))) * (e.onRoute ? 1.6 : 1) + .01; o.push([e, d, q]); sum += q; }
    if (!o.length) { this.end = true; return; } let r = this.R() * sum; for (const [e, d, q] of o) if ((r -= q) <= 0 || e === o[o.length - 1][0]) { this.add(e, d); return; }
  }
  /** settle the points whose neighbours are all known. Points already settled never change. */
  bake() {
    const r = this.raw, to = this.end ? r.length : r.length - 7; for (let i = this.x.length; i < to; i++) { let x = 0, z = 0, w = 0, g = 0; for (let k = -5; k <= 5; k++) { const q = r[clamp(i + k, 0, r.length - 1)], a = Math.exp(-k * k / 4.2); x += q.x * a; z += q.z * a; w += q.w * a; g += a; } this.x.push(x / g); this.z.push(z / g); this.w.push(w / g); this.node.push(r[i].node); this.stop.push(r[i].stop); this.s.push(i ? this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]) : 0); }
    for (let i = this.h.length; i < to - 1; i++) { let h = Math.atan2(this.x[i + 1] - this.x[Math.max(0, i - 1)], this.z[i + 1] - this.z[Math.max(0, i - 1)]); if (i) h = this.h[i - 1] + wrapA(h - this.h[i - 1]); this.h.push(h); const k = i ? (h - this.h[i - 1]) / Math.max(.5, this.s[i] - this.s[i - 1]) : 0; this.k.push(k); this.v.push(Math.min(r[i].v, Math.sqrt(2.1 / Math.max(Math.abs(k), 1e-4)))); }
    this.n = this.h.length; this.L = this.s[this.n - 1];
  }
  extend(i) { if (this.end || this.raw.length - i > 95) return; while (!this.end && this.raw.length - i < 125) this.next(); this.bake(); }
  at(i, s, off, out) { const t = clamp((s - this.s[i]) / Math.max(.01, this.s[i + 1] - this.s[i])), h = this.h[i] + (this.h[i + 1] - this.h[i]) * t; out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * t + Math.cos(h) * off; out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * t - Math.sin(h) * off; out.h = h; out.w = this.w[i] + (this.w[i + 1] - this.w[i]) * t; out.k = this.k[i]; return out; }
}

const P = {}, Q = {};
class Driver {
  constructor(id, kind, way, R) { this.id = id; this.kind = kind.name; Object.assign(this, { L: kind.L, W: kind.W, base: kind.base, nose: kind.nose }); this.bike = kind.name === 'bike'; this.way = way; this.i = 1; this.s = way.s[1] + 3; this.v = 0; this.a = 0; this.off = 0; this.want = 0; this.roll = 0; this.dice = R(); this.keen = .86 + R() * .22; this.pass = null; this.behind = 0; this.wait = 0; this.still = 0; this.turn = 0; this.signal = 0; this.steer = 0; this.y = null; this.slope = 0; this.pitch = 0; this.lean = 0; this.lit = 1; this.see = R() * .1; this.go = 1e9; this.brake = 0; }
  lane(w) { return this.bike ? Math.max(.5, w / 2 - .72) : clamp(w / 4, .95, 1.75); }
  /** as far left as it goes */
  verge(w) { return w / 2 - this.W / 2; }
  start() { this.way.at(this.i, this.s, 0, P); this.off = this.want = this.lane(P.w); this.way.at(this.i, this.s, this.off, P); this.fx = P.x; this.fz = P.z; this.h = P.h; this.bx = this.fx - Math.sin(P.h) * this.base; this.bz = this.fz - Math.cos(P.h) * this.base; this.centre(); this.v0 = this.top(); this.v = this.v0 * .8; }
  top() { return this.bike ? 6.2 * this.keen : this.way.v[this.i] * this.keen; }
  centre() { const m = this.L / 2 - this.nose; this.x = this.fx - Math.sin(this.h) * m; this.z = this.fz - Math.cos(this.h) * m; }
}

const strayed = (a, w) => a.lane(w.w[a.i]) - a.off > .1;

export class Traffic {
  /** height(x, z) of the land, light(x, z) 0..1, n cars, m cyclists */
  constructor(json, route, height, light, n = 16, m = 5, R = Math.random, life = null) {
    this.roads = new Roads(json); this.life = life; this.folk = life ? life.folk : null; if (life) { this.roads.stops = life.signals.onRoads(this.roads); for (const [x, z] of life.minis) for (const q of this.roads.N) if (Math.hypot(q.x - x, q.z - z) < 1.5) q.mini = true; } this.route = route; this.height = height; this.light = light; this.n = n; this.m = m; this.R = R; this.c = []; this.id = 1; this.clock = 0; this.me = { kind: 'me', L: 1.8, W: .7, x: 0, z: 0, h: 0, v: 0, bike: true, id: 0 }; this.events = { passed: 0, tight: 9, lost: 0 };
    for (const e of this.roads.E) { const [x, z] = this.roads.at(e, e.L / 2); e.onRoute = route.nearest(x, z).d < 4; } this.routeE = []; for (let s = 0; s < route.L; s += 12) { const p = route.at(s); let b = null, d = 9; for (const e of this.roads.E) if (e.onRoute) for (let i = 0; i < e.n; i++) { const q = Math.hypot(e.p[i * 2] - p.x, e.p[i * 2 + 1] - p.z); if (q < d) { d = q; b = [e, i]; } } this.routeE.push(b); }
  }
  /** everything afresh, for a new start. The roads near the rider are filled at once, out of the way of the first metres. */
  reset(ride) { if (this.folk) this.folk.reset(ride); this.c = []; this.look(ride); for (let i = 0; i < 400 && this.c.length < this.n + this.m; i++) this.spawn(70); }
  look(r) { const m = this.me; m.x = r.x; m.y = r.y; m.z = r.z; m.h = r.h; m.v = r.r.v + r.push; m.s = r.s; m.follow = r.follow; m.ride = r; m.ahead = null; }
  spawn(near = 520) {
    const cars = this.c.filter(q => !q.bike).length, bike = cars >= this.n; if (bike && this.c.length - cars >= this.m) return; const R = this.R, me = this.me; let e, s, d;
    if (R() < .62 && this.routeE.length) { const ahead = R() < .6, q = me.s + (ahead ? 1 : -1) * (near + R() * 160), b = this.routeE[Math.round(q / 12)]; if (!b) return; e = b[0]; s = e.s[b[1]]; const p = this.route.at(clamp(q, 0, this.route.L)), f = Math.cos(this.roads.dir(e, 1) - p.h) > 0 ? 1 : -1; d = ahead ? (R() < .72 ? -f : f) : f; }
    else { e = this.roads.E[R() * this.roads.E.length | 0]; if (R() * 9 > WEIGHT[e.rank]) return; s = R() * e.L; d = R() < .5 ? 1 : -1; }
    if (e.one && d !== e.one) d = e.one; const [x, z] = this.roads.at(e, s), D = Math.hypot(x - me.x, z - me.z); if (D < near || D > SEEN + 40) return; const from = Math.max(0, (d > 0 ? s : e.L - s) - 8); if (e.L - from < 14) return;
    for (const q of this.c) if (Math.hypot(q.x - x, q.z - z) < 26) return; let kind = BIKEKIND; if (!bike) { let r = R() * KINDS.reduce((a, k) => a + k.n, 0); for (const k of KINDS) if ((r -= k.n) <= 0) { kind = k; break; } }
    const c = new Driver(this.id++, kind, new Way(this.roads, e, d, from, R), R); if (c.way.n < 12) return; c.start(); this.c.push(c); return c;
  }
  /** where the rider will be: along the route, or straight on */
  coming() { const m = this.me; if (m.ahead) return m.ahead; const o = m.ahead = []; for (let d = -2; d <= 44; d += 2) { if (m.follow) { const p = this.route.at(m.s + d, m.ride.lane(m.s + d) + m.ride.nudge + (m.ride.dodge || 0)); o.push([p.x, p.z, p.h, d]); } else o.push([m.x + Math.sin(m.h) * d, m.z + Math.cos(m.h) * d, m.h, d]); } return o; }
  track(q) { if (q === this.me) return this.coming(); if (q.ahead) return q.ahead; const o = q.ahead = [], w = q.way, tail = q.s - q.L + q.nose; for (let i = Math.max(0, q.i - 4); i < w.n - 1 && w.s[i] - q.s < 46; i++) if (w.s[i] >= tail) o.push([w.x[i] + Math.cos(w.h[i]) * q.lane(w.w[i]), w.z[i] - Math.sin(w.h[i]) * q.lane(w.w[i]), w.h[i], w.s[i] - q.s]); return o; }
  /** where body b is as seen along the way of a: metres ahead, metres left of the middle, same direction? */
  along(a, b, reach) { const w = a.way; let best = 81, k = -1; for (let i = Math.max(0, a.i - 6); i < w.n - 1 && w.s[i] - a.s < reach; i++) { const d = (w.x[i] - b.x) ** 2 + (w.z[i] - b.z) ** 2; if (d < best) { best = d; k = i; } } if (k < 0) return null; const h = w.h[k], dx = b.x - w.x[k], dz = b.z - w.z[k]; return { d: w.s[k] - a.s + dx * Math.sin(h) + dz * Math.cos(h) + (a.L / 2 - a.nose), lat: dx * Math.cos(h) - dz * Math.sin(h), dir: Math.cos(b.h - h), i: k, w: w.w[k] }; }

  /** ten times a second: what is ahead, and how fast may I go */
  think(a) {
    const w = a.way, me = this.me; let v0 = a.top(), go = 1e9; const was = a.why; a.why = null; const lead = (gap, v, room, b) => { const s = room + a.v * 1.25 + a.v * (a.v - v) / 3.75, g = 1.6 * (1 - (Math.max(.1, s) / Math.max(gap, .15)) ** 2); if (g < go) { go = g; a.why = b.id; a.front = Math.cos(b.h - a.h) > .7; } };
    if (a.bike) v0 = clamp(v0 - a.slope * 48, 2.1, 11); for (let i = a.i; i < w.n && w.s[i] - a.s < 75; i++) v0 = Math.min(v0, Math.sqrt((w.v[i] * (a.bike ? .92 : 1)) ** 2 + 2 * 1.5 * Math.max(0, w.s[i] - a.s - 2)));
    // the next junction: does my road give way there, and do I turn across the others?
    let node = null, nd = 1e9; for (let i = a.i; i < w.n && w.s[i] - a.s < 60; i++) if (w.node[i] >= 0 && this.roads.N[w.node[i]].major) { node = this.roads.N[w.node[i]]; nd = w.s[i] - a.s; const h0 = w.h[Math.max(0, i - 5)], h1 = w.h[Math.min(w.n - 1, i + 5)]; a.turn = h1 - h0; a.minor = node.mini || !node.major.includes(w.raw[i].e); break; } if (!node) { a.turn = 0; a.minor = false; } a.mini = node && node.mini ? node : null; a.signal = nd < 45 && Math.abs(a.turn) > .6 ? Math.sign(a.turn) : 0; if (a.minor) v0 = Math.min(v0, Math.sqrt(9 + 2 * 1.5 * Math.max(0, nd - 6)));
    // red lights, and people on a zebra
    a.held = false; if (this.life) for (let i = Math.max(0, a.i - 1); i < w.n && w.s[i] - a.s < 75; i++) { const q = w.stop[i], gap = w.s[i] - a.s - a.nose; if (!q || gap < -.4 || !this.life.signals.red(q, gap, a.v)) continue; lead(Math.max(gap, .1), 0, .7, { id: -5, h: a.h }); a.held = true; break; }
    if (this.folk) for (const q of this.folk.c) { if (!q.inRoad) continue; const dx = q.x - a.x, dz = q.z - a.z, d = dx * Math.sin(a.h) + dz * Math.cos(a.h), l = dx * Math.cos(a.h) - dz * Math.sin(a.h); if (d > 0 && d < 60 && Math.abs(l) < a.W / 2 + 1.3) lead(Math.max(.2, d - a.nose - .5), 0, 1.4, { id: -6, h: q.h }); }
    const level = b => b.y === undefined || b.y === null || a.y === null || Math.abs(b.y - a.y) < 2.2 + .2 * Math.hypot(b.x - a.x, b.z - a.z), all = [me, ...this.c].filter(level); let slow = null, facing = 1e9, hug = false, beside = false; a.skipT = Math.max(0, (a.skipT || 0) - .1); if (!a.skipT) a.skip = null;
    // nose to nose: whoever is on the wrong side gets out of the way first, the other after a while
    const strays = a.lane(w.w[a.i]) - a.off > .45; if (a.still > 1.5 && strays && was !== null && !a.front) { let free = 7; for (const b of [me, ...this.c]) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z, d = -(dx * Math.sin(a.h) + dz * Math.cos(a.h)) - (a.L + b.L) / 2, l = dx * Math.cos(a.h) - dz * Math.sin(a.h); if (d > -1 && Math.abs(l) < 2.6) free = Math.min(free, d - .6); } if (free > .8) a.back = free; }
    if (a.still > (strays ? 5 : 10) && was > 0 && !a.front && !a.back) { a.skip = was; a.skipT = 6; } const mine = a.pass ? a.want : a.lane(w.w[a.i]);
    for (const b of all) { if (b === a) continue; const D = Math.hypot(b.x - a.x, b.z - a.z); if (D > 230) continue; const q = this.along(a, b, D < 70 ? 75 : 230); if (!q || a.skip === b.id) continue; const gap = q.d - (a.L + b.L) / 2, side = Math.abs(q.lat - a.off), sideW = Math.abs(q.lat - mine), touch = (a.W + b.W) / 2 + (q.dir < 0 ? .03 : .22);
      if (q.d < -(a.L + b.L) / 2 - 1) continue;
      // coming back to my own side: not into somebody who is beside me
      if (!a.pass && q.dir > .4 && a.lane(q.w) - a.off > .3 && q.d < (a.L + b.L) / 2 + 1 && q.lat > a.off && q.lat - a.lane(q.w) > -touch) { beside = true; if (q.d > .5) v0 = Math.min(v0, Math.max(.6, b.v - 1.6)); }
      if (q.dir < -.4) { if (q.d > 0 && Math.abs(q.lat) < q.w / 2 + .6) { facing = Math.min(facing, q.d); if (q.w < 5.2 && gap < 40) hug = true; const reach = clamp(a.verge(q.w) - a.off, -1, 1) * clamp(gap * .12 - .3, 0, 3), then_ = a.pass ? a.want : a.off + reach, stray = b !== me && Math.abs(b.off - b.lane(q.w)) > .8 || b === me && q.lat > -.3;
        if (Math.min(side, Math.abs(q.lat - then_)) < touch && Math.abs(q.lat - then_) < touch && gap < 70) lead(gap * (b.v > .5 ? .5 : 1), 0, stray ? 11 : 5, b);
        else if (q.w < 5.2 && gap < 32 + b.v && !a.bike && (b === me || !b.bike && a.id > b.id)) { let j = -1; for (let i = a.i; i < w.n - 1 && w.s[i] - a.s < gap * .6 + 5; i++) if (Math.abs(w.k[i]) > .055) { j = i; break; } if (j > 0 && w.s[j] - a.s > 4) lead(w.s[j] - a.s - 3, 0, 1.5, b); else v0 = Math.min(v0, 4.6); } else if (gap < 14 + a.v * 1.6 && q.w < 5.2) v0 = Math.min(v0, b.bike ? 5.2 : 4.6); else if (b.bike && gap < 20 && q.w < 6) v0 = Math.min(v0, 9); } continue; }
      if (gap > 75) continue;
      if (q.dir > .4) { if (q.d < a.L * .4) continue; if (b.bike && !a.bike || b.bike && b.v < a.top() - 1.2) if (Math.abs(q.lat) < q.w / 2 + .5 && gap < 45 && (!slow || gap < slow.gap)) slow = { b, q, gap }; if (side < touch || sideW < touch && !(a.pass === b) || b !== me && !b.pass && b.want - b.off > .5 && q.lat < a.off) lead(gap, b.v * q.dir, b.bike && !a.bike ? 4.5 : 2.4, b); }
      else if (Math.abs(q.lat - a.off) < (a.W + b.L) / 2 + .2 && q.d > a.L * .3) lead(gap + b.L / 2 - b.W / 2, 0, 3, b); }
    // paths that cross: who goes first
    a.yield = null; if (nd < 48 || a.wait > 0) for (const b of all) { if (b === a || b.held || Math.hypot(b.x - a.x, b.z - a.z) > 75) continue; const c = this.cross(a, b); if (!c) continue; const tb = c.b / Math.max(b.v, b === me ? 1 : 2), ta = (c.a + a.L * .5) / Math.max(a.v, 3); if (tb > 6.5 || ta + 2.2 < tb && c.a < 14) continue; if (c.a < a.nose + 1.2) continue;
      const key = q => (q.minor ? 2 : 0) + (q.turn < -.6 ? 1 : 0) + q.id * 1e-6; if (b !== me && a.mini && a.mini === b.mini) { if ((b.x - a.x) * Math.cos(a.h) - (b.z - a.z) * Math.sin(a.h) > 0 || a.still > 5 && b.v < .4) continue; } else if (b !== me && (key(a) < key(b) || a.still > 6 && b.v < .4)) continue; a.yield = b.id; lead(c.a - a.nose - 1.6, 0, 1.2, b); }
    // something slow in front: wait for room, then go round it with a wide berth
    if (a.pass) { const q = this.along(a, a.pass, 60); if (!q || q.d < -(a.L + a.pass.L) / 2 - (a.bike ? 1.5 : 5) || Math.hypot(a.pass.x - a.x, a.pass.z - a.z) > 60 || a.pass.gone) { if (a.pass === me) this.events.passed++; a.pass = null; a.behind = 0; } else { const o = this.berth(a, a.pass, q), beside = q.d < (a.L + a.pass.L) / 2 + 1.5; if (!beside && (!o || facing < 30 + a.v * 4)) { a.pass = null; a.behind = 0; } else { if (o) a.want = o.off; a.close = o ? o.clear : a.close; v0 = Math.min(v0, a.pass.v + (a.close < 1.15 ? 3.2 : a.bike ? 2.5 : 6.5)); } } }
    if (!a.pass) { a.want = beside ? a.off : hug ? Math.max(a.lane(w.w[a.i]), a.verge(w.w[a.i])) : a.lane(w.w[a.i]);
      if (slow && slow.gap < 6 + a.v * 1.9) { a.behind += .1; const { b, q, gap } = slow, o = this.berth(a, b, q); if (o && a.behind > (a.bike ? .5 : 1.6)) { const vp = Math.min(v0, b.v + (o.clear < 1.15 ? 3.2 : a.bike ? 2.5 : 6.5)), dv = vp - b.v, time = dv > 1.4 ? (gap + b.L + a.L + 8) / dv + 2.5 : 1e9, need = time * vp; let ok = need < 150 && facing > time * (vp + 13) && nd > Math.min(need, 60) + 4; for (let i = a.i; ok && i < w.n - 1 && w.s[i] - a.s < Math.min(need, 70); i++) if (Math.abs(w.k[i]) > .045) ok = false; if (ok) { a.pass = b; a.want = o.off; a.close = o.clear; } } } else a.behind = Math.max(0, a.behind - .1); }
    a.v0 = v0; a.go = go;
  }
  /** how far to the right to go round b, and how much air that leaves. Nothing if there is no room. */
  berth(a, b, q) { const edge = -(q.w / 2 - a.W / 2 + (a.bike ? -.3 : .12)), off = Math.max(edge, q.lat - b.W / 2 - a.W / 2 - (a.bike ? .7 : 1.5)), clear = q.lat - b.W / 2 - off - a.W / 2; return clear > (a.bike ? .45 : .78) ? { off, clear } : null; }
  /** first place where the two ways meet, if they are not simply behind or facing each other */
  cross(a, b) {
    const A = this.track(a), B = this.track(b), r = (a.W + b.W) / 2 + .5, near = ((a.W + b.W) / 2 + .08) ** 2; for (const p of A) { if (p[3] < -1) continue; for (const q of B) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d > r * r) continue; const c = Math.cos(p[2] - q[2]); if (c < -.6 && d > near) continue; if (c > .5 && q[3] < 4 || p[3] < 3) return null; return { a: p[3], b: q[3] }; } } return null; }

  update(dt, ride) {
    this.look(ride); this.clock -= dt; if (this.clock < 0) { this.clock = .25; if (this.c.length < this.n + this.m) for (let i = 0; i < 6; i++) if (this.spawn()) break; } for (const a of this.c) a.ahead = null;
    for (let k = this.c.length - 1; k >= 0; k--) { const a = this.c[k], D = Math.hypot(a.x - this.me.x, a.z - this.me.z); if (D > SEEN + 60 || a.way.end && a.s > a.way.L - 12 || a.still > 45 && D > 250) { a.gone = true; if (a.still > 45) this.events.lost++; this.c.splice(k, 1); } }
    for (const a of this.c) { a.far = Math.hypot(a.x - this.me.x, a.z - this.me.z); a.see -= dt; if (a.see <= 0) { a.see = .1; this.think(a); } this.move(a, dt); }
  }
  move(a, dt) {
    const w = a.way; let acc = Math.min(a.go, a.v < a.v0 ? (a.bike ? .7 : 1.7) * (1 - (a.v / Math.max(a.v0, .5)) ** 4) : Math.max(-2.6, (a.v0 - a.v) * 1.1)); acc = clamp(acc, -7.5, 2); a.a += (acc - a.a) * Math.min(1, dt * (acc < -3 ? 14 : 5)); a.v = Math.max(0, a.v + a.a * dt); if (a.v < .02 && acc < .05) { a.v = 0; a.a = 0; } a.still = a.v < .25 ? a.still + dt : 0; a.wait = a.yield !== null && a.v < .5 ? a.wait + dt : 0; a.brake += ((a.a < -.7 || a.v < .05 ? 1 : 0) - a.brake) * Math.min(1, dt * 12);
    // sideways: slowly, and only while rolling
    const m = clamp((a.want - a.off) * 1.1, -1, 1) * Math.min(1.25, a.v * (a.v < 3 ? .34 : .2)); a.slide = (a.slide || 0) + (m - (a.slide || 0)) * Math.min(1, dt * 3); a.off += a.slide * dt;
    if (a.back > 0) { const d = Math.min(a.back, 1.1 * dt); a.back = strayed(a, w) ? a.back - d : 0; a.s -= d; a.v = 0; a.a = 0; a.roll -= d; a.off += Math.min(.55 * dt, Math.max(0, a.lane(w.w[a.i]) - a.off)); while (a.i > 1 && w.s[a.i] > a.s) a.i--; w.at(a.i, a.s, a.off, P); const h = a.h + wrapA(P.h - .12 - a.h) * Math.min(1, dt * 1.5); a.bx = P.x - Math.sin(h) * a.base; a.bz = P.z - Math.cos(h) * a.base; }
    a.s += a.v * dt; while (a.i < w.n - 2 && w.s[a.i + 1] < a.s) a.i++; w.extend(a.i); w.at(a.i, a.s, 0, P); a.wide = (a.wide || 0) + (clamp(P.k * a.base * a.base * .55, -.6, .6) - (a.wide || 0)) * Math.min(1, dt * 4); w.at(a.i, a.s, a.off - a.wide, P); a.fx = P.x; a.fz = P.z; const l = Math.hypot(a.fx - a.bx, a.fz - a.bz) || 1, h = Math.atan2(a.fx - a.bx, a.fz - a.bz); a.dh = wrapA(h - a.h) / Math.max(dt, 1e-4); a.h = h; a.bx = a.fx - (a.fx - a.bx) / l * a.base; a.bz = a.fz - (a.fz - a.bz) / l * a.base; a.centre(); a.steer += (clamp(wrapA(P.h - h) + (a.v > 1 ? Math.atan2(-a.slide, a.v) * -1 : 0), -.6, .6) - a.steer) * Math.min(1, dt * 10); a.roll = (a.roll + a.v * dt) % 1e4;
    // stand on the land with all wheels
    const c = Math.cos(h) * a.W * .42, s = Math.sin(h) * a.W * .42, H = this.height, near = a.far < 160 && !a.bike, f = near ? (H(a.fx + c, a.fz - s) + H(a.fx - c, a.fz + s)) / 2 : H(a.fx, a.fz), b = near ? (H(a.bx + c, a.bz - s) + H(a.bx - c, a.bz + s)) / 2 : H(a.bx, a.bz), t = near ? (H((a.fx + a.bx) / 2 + c, (a.fz + a.bz) / 2 - s) - H((a.fx + a.bx) / 2 - c, (a.fz + a.bz) / 2 + s)) / (a.W * .84) : 0;
    const k = Math.min(1, dt * 12), fresh = a.y === null, mid = b + (f - b) * ((a.base - (a.L / 2 - a.nose)) / a.base); a.y = fresh || Math.abs(mid - a.y) > .6 ? mid : a.y + (mid - a.y) * Math.min(1, dt * 22); a.slope = (f - b) / a.base; const p = Math.atan(a.slope) + (a.bike ? 0 : clamp(a.a * .006, -.03, .015)); a.pitch = fresh ? p : a.pitch + (p - a.pitch) * k; const tilt = a.bike ? 0 : Math.atan(t) + clamp(a.v * a.dh * .004, -.03, .03); a.tilt = fresh ? tilt : a.tilt + (tilt - a.tilt) * k; if (a.bike) a.lean += (Math.atan(a.v * clamp(a.dh, -1.2, 1.2) / 9.81) * .9 - a.lean) * Math.min(1, dt * 5); const lit = this.light(a.x, a.z); a.lit += (lit - a.lit) * Math.min(1, dt * 6);
  }

  /** for the rider on the route: how far to move over for something slow in front, and how hard to brake if there is no room */
  forRider(r) {
    let dodge = 0, need = 0, left = 0; if (!r.follow) return { dodge, need }; const v = r.r.v, R = this.route, base = r.lane(r.s) + r.nudge; let front = null, oncoming = 1e9, behind = false;
    for (const b of this.folk ? this.c.concat(this.folk.c) : this.c) { const D = Math.hypot(b.x - r.x, b.z - r.z); if (D > (b.kind === 'walker' ? 32 : 95) || b.y !== null && Math.abs(b.y - r.y) > 2.2 + .2 * D) continue; let best = 49, k = -1; for (let d = -26; d < 92; d += 2) { const p = R.at(r.s + d), q = (p.x - b.x) ** 2 + (p.z - b.z) ** 2; if (q < best) { best = q; k = d; } } if (k === -1) continue; const p = R.at(r.s + k), dx = b.x - p.x, dz = b.z - p.z, d = k + dx * Math.sin(p.h) + dz * Math.cos(p.h), lat = dx * Math.cos(p.h) - dz * Math.sin(p.h), dir = Math.cos(b.h - p.h); if (Math.abs(lat) > p.w / 2 + .5) continue; if (dir > .3 && d < 3 && lat < base - .3 && d > -(b.L / 2 + 3 + Math.max(0, b.v - v) * 3.5)) behind = true;   // somebody is about to pass: look back before moving out
      if (dir > -.3 && d > 0 && r.dodge && Math.abs(lat - base - r.dodge) < b.W / 2 + .42) { const vb = Math.max(0, b.v * dir), g = d - (b.L + 1.8) / 2; if (v > vb && g < 25) need = Math.max(need, clamp((v * v - vb * vb) / (2 * Math.max(g - 1, .35)) / 5.2)); } if (dir < -.3) { if (d > 0) { oncoming = Math.min(oncoming, d); const gap = d - (b.L + 1.8) / 2; if (lat + b.W / 2 + .55 > base && lat - b.W / 2 < base && gap < 12 + v * 2.4) { const o = Math.min(p.w / 2 - .08, lat + b.W / 2 + .75); if (o - lat - b.W / 2 > .42) left = Math.max(left, o - base); } if (Math.abs(lat - base - (r.dodge || 0)) < b.W / 2 + .42 && gap < 6 + v * 2.4) need = Math.max(need, clamp((v * v) / (2 * Math.max(gap - 2.5 - b.v, .4)) / 5.2)); } continue; } if (d > -(b.L + 1.8) / 2 - 1.2 && d < 34 && lat - b.W / 2 - .5 < base && lat + b.W / 2 + .35 > base - .1 && (!front || d < front.d)) front = { b, d, lat, w: p.w }; }
    if (!front || left) return { dodge: left, need }; const { b, d, lat, w } = front, gap = d - (b.L + 1.8) / 2, off = Math.max(lat - b.W / 2 - .95, -(w / 2 - .42)), clear = lat - b.W / 2 - off, room = clear > .62 && v > b.v - .3, dv = Math.max(.8, v - b.v), beside = gap < .4, meet = oncoming < 24 + (Math.max(gap, 0) + b.L + 5) / dv * (v + 9);
    if (room && !(behind && !beside && Math.abs(r.dodge || 0) < .5) && (beside || !meet) && (gap < 9 + v * 1.7)) dodge = off - base; const over = r.dodge || 0, free = base + over < lat - b.W / 2 - .42; if (!free && gap < 28) { const vb = Math.max(0, b.v * .97); if (v > vb) need = Math.max(need, clamp((v * v - vb * vb) / (2 * Math.max(gap - 1.3, .35)) / 5.2 - .04)); if (gap < 1.6) need = Math.max(need, .25); } return { dodge, need };
  }
  /** a bicycle cannot ride through a car */
  bump(r) { for (const b of this.folk ? this.c.concat(this.folk.c) : this.c) { const dx = r.x - b.x, dz = r.z - b.z; if (dx * dx + dz * dz > 16 || b.y !== null && Math.abs(b.y - r.y) > 2) continue; const s = Math.sin(b.h), c = Math.cos(b.h), u = dx * s + dz * c, w = dx * c - dz * s, pu = b.L / 2 + .45 - Math.abs(u), pw = b.W / 2 + .3 - Math.abs(w); if (pu <= 0 || pw <= 0) continue; if (pw < pu) { const m = Math.sign(w) * pw; r.x += c * m; r.z -= s * m; } else { const m = Math.sign(u) * pu; r.x += s * m; r.z += c * m; r.r.v = Math.min(r.r.v, Math.max(0, b.v * Math.cos(b.h - r.h))); } r.r.v *= .97; return b; } return null; }
  /** the loudest few, for the ear */
  nearest(n = 3) { return this.c.filter(q => !q.bike && q.far < 90).sort((p, q) => p.far - q.far).slice(0, n); }
}
