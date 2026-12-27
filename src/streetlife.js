// Traffic lights, crossings and people on foot. No drawing in here.
// Where they are comes from the map (tools/streets.py). Headings as everywhere: forward = (sin h, cos h), left = (cos h, -sin h).
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const GREEN = 11, AMBER = 3, CLEAR = 2, READY = 2, WALK = 9;   // seconds

export class Signals {
  constructor(j) {
    this.groups = new Map(); this.lights = j.lights.map(([x, z, h, w, g, ph, ped, full]) => { this.group(g).n = Math.max(this.group(g).n, ph + 1); return { x, z, h, w, g, ph, ped, full }; });
    this.cross = j.cross.map(([kind, x, z, h, w, island, tactile, g, ph], id) => { if (g >= 0) this.group(g).walk = true; const c = Math.cos(h), s = Math.sin(h), e = w / 2 + .95; return { id, kind, x, z, h, w, island, tactile, g, ph, busy: false, who: null, rest: 4 + id * 7 % 11, ends: [[x + c * e, z - s * e], [x - c * e, z + s * e]] }; });
  }
  group(g) { let q = this.groups.get(g); if (!q) this.groups.set(g, q = { n: 1, walk: false, k: 0, t: (Math.abs(g) * 5.3) % 12, hurry: false }); return q; }
  /** steps: green, amber, clear, then the next road; after the last road the people. */
  update(dt) { for (const q of this.groups.values()) { q.t += dt; const last = q.n + (q.walk || q.n === 1 ? 1 : 0), green = q.k < q.n ? GREEN * (q.n === 1 ? 1.6 : 1) : WALK - AMBER - CLEAR, long = green + AMBER + CLEAR; if (q.hurry && q.t < green - 2) q.t = green - 2; q.hurry = false; if (q.t > long) { q.t = 0; q.k = (q.k + 1) % last; } } }
  /** 'g' green, 'a' amber, 'r' red, 'b' red and amber */
  state(g, ph) { const q = this.groups.get(g); if (!q) return 'g'; const last = q.n + (q.walk || q.n === 1 ? 1 : 0), green = q.k < q.n ? GREEN * (q.n === 1 ? 1.6 : 1) : WALK - AMBER - CLEAR; if (q.k === ph) return q.t < green ? 'g' : q.t < green + AMBER ? 'a' : 'r'; return (q.k + 1) % last === ph && q.t > green + AMBER + CLEAR - READY ? 'b' : 'r'; }
  /** may people start to cross now? */
  walk(g) { const q = this.groups.get(g); return !!q && q.k >= q.n && q.t < 3; }
  /** must a body with speed v, gap metres before the line, stop here? */
  red(q, gap, v) { if (q.light) { const s = this.state(q.light.g, q.light.ph); return s === 'r' || s === 'b' || s === 'a' && gap > v * v / 6; } return q.cross.busy && gap > v * v / 9 - 1; }
  /** the places to stop on the roads of a ride: { edge id: [{ s, d, light | cross }] } */
  onRoads(roads) {
    const out = new Map(), put = (x, z, h, back, o) => { let b = null, d = 3; for (const e of roads.E) for (let i = 0; i < e.n; i++) { const q = Math.hypot(e.p[i * 2] - x, e.p[i * 2 + 1] - z); if (q < d) { d = q; b = [e, i]; } } if (!b) return; const [e, i] = b, k = Math.min(i, e.n - 2), a = Math.atan2(e.p[k * 2 + 2] - e.p[k * 2], e.p[k * 2 + 3] - e.p[k * 2 + 1]), dir = Math.cos(a - h) > 0 ? 1 : -1, s = clamp(e.s[i] - dir * back, 1, e.L - 1); out.has(e.id) || out.set(e.id, []); out.get(e.id).push({ s, d: dir, ...o }); };
    for (const l of this.lights) put(l.x, l.z, l.h, 0, { light: l }); for (const c of this.cross) if (c.kind === 0) for (const h of [c.h, c.h + Math.PI]) put(c.x, c.z, h, 2.6, { cross: c }); return out;
  }
  /** and those on a ride: [{ s, light | cross }] */
  onRoute(route) { const o = []; for (const l of this.lights) { const n = route.nearest(l.x, l.z); if (n.d < l.w / 2 + 1 && Math.cos(route.at(n.s).h - l.h) > .6) o.push({ s: n.s, light: l }); } for (const c of this.cross) if (c.kind === 0) { const n = route.nearest(c.x, c.z); if (n.d < c.w / 2 && Math.abs(Math.cos(route.at(n.s).h - c.h)) > .7) o.push({ s: n.s - 2.6, cross: c }); } return o.sort((a, b) => a.s - b.s); }
}

/* ---------- people ---------- */
const CELL = 48, ck = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
export class Folk {
  /** height(x, z) of what they walk on, light(x, z) 0..1, road(x, z) metres outside the edge of a road (inside: below 0) */
  constructor(j, signals, height, light, road, n = 14, R = Math.random) {
    this.signals = signals; this.road = road; this.height = height; this.light = light; this.n = n; this.R = R; this.c = []; this.near = []; this.clock = 0; this.id = 1; this.grid = new Map(); this.tips = new Map();
    const add = (m, x, z, o) => { const k = ck(x, z); m.has(k) || m.set(k, []); m.get(k).push(o); };
    this.lines = j.walks.map(([kind, p], id) => { const q = p.map(v => v / 100), s = [0], m = q.length / 2; for (let i = 1; i < m; i++) s.push(s[i - 1] + Math.hypot(q[i * 2] - q[i * 2 - 2], q[i * 2 + 1] - q[i * 2 - 1])); const l = { id, kind, p: q, s, n: m, L: s[m - 1] }; for (let i = 0; i < m; i += 2) add(this.grid, q[i * 2], q[i * 2 + 1], [l, i]); for (const i of [0, m - 1]) add(this.tips, q[i * 2], q[i * 2 + 1], [l, i]); return l; });
  }
  reset(me) { for (const c of this.signals.cross) { c.who = null; c.busy = false; } this.c = []; for (let i = 0; i < 300 && this.c.length < this.n; i++) this.spawn(me, 22 + this.R() * 130); }
  at(l, s) { let i = 1; while (i < l.n - 1 && l.s[i] < s) i++; const t = clamp((s - l.s[i - 1]) / Math.max(.01, l.s[i] - l.s[i - 1])), p = l.p, dx = p[i * 2] - p[i * 2 - 2], dz = p[i * 2 + 1] - p[i * 2 - 1]; return { x: p[i * 2 - 2] + dx * t, z: p[i * 2 - 1] + dz * t, h: Math.atan2(dx, dz) }; }
  spawn(me, D) {
    const R = this.R, a = R() * 6.283, l = this.grid.get(ck(me.x + Math.sin(a) * D, me.z + Math.cos(a) * D)); if (!l) return; const [w, i] = l[R() * l.length | 0]; if (w.kind === 1 && R() < .55) return; const x = w.p[i * 2], z = w.p[i * 2 + 1], d = Math.hypot(x - me.x, z - me.z); if (d < 18 || d > 176 || D > 134 && d < 134 || w.kind && this.road(x, z) < 1.2) return; if (this.c.some(q => Math.hypot(q.x - x, q.z - z) < 7)) return;
    const dir = R() < .5 ? 1 : -1, v = 1.05 + R() * .5, pair = R() < .28 && this.c.length < this.n - 1; for (let k = 0; k < (pair ? 2 : 1); k++) { const q = { id: 5000 + this.id++, kind: 'walker', L: .45, W: .5, line: w, s: w.s[i], dir, v, pace: v, side: w.kind === 1 ? .55 : pair ? (k ? -.36 : .36) : (R() - .5) * .6, off: 0, x, z, h: 0, y: null, lit: 1, dice: R(), phase: R() * 6.28, mode: 'stroll', wave: 0, aside: 0, t: 0 }; if (pair && k && w.kind === 1) q.side = -.15; q.off = q.side; this.stroll(q, 0); q.h = q.goal; this.c.push(q); }
  }
  /** along the line of a pavement or a path */
  stroll(q, dt) {
    // a path that meets a road: look first, then cross
    if (q.line.kind && dt) { q.inRoad = this.road(q.x, q.z) < .1; if (!q.inRoad) { const a = this.at(q.line, clamp(q.s + q.dir * 2, 0, q.line.L)), r = this.road(a.x, a.z); if (r < 1 && r < this.road(q.x, q.z) - .6) { q.t += dt; const i = q.dir > 0 ? q.line.n - 1 : 0, x = q.line.p[i * 2], z = q.line.p[i * 2 + 1], rest = q.dir > 0 ? q.line.L - q.s : q.s, dead = rest < 12 && this.road(x, z) < .6 && !(this.tips.get(ck(x, z)) || []).some(([l, k]) => l !== q.line && Math.hypot(l.p[k * 2] - x, l.p[k * 2 + 1] - z) < 4); if (q.t > 40 || dead && q.t > 2) { q.t = 0; q.dir = -q.dir; q.s += q.dir * .8; } else if (q.t < .6 || !this.clear(q)) { q.pace = 0; return; } } else q.t = 0; } } else q.inRoad = this.road(q.x, q.z) < -.3;
    q.s += q.dir * q.v * dt; if (q.s < 0 || q.s > q.line.L) { const i = q.s < 0 ? 0 : q.line.n - 1, x = q.line.p[i * 2], z = q.line.p[i * 2 + 1], o = []; for (const [l, k] of this.tips.get(ck(x, z)) || []) if (l !== q.line && Math.hypot(l.p[k * 2] - x, l.p[k * 2 + 1] - z) < 4) o.push([l, k]); if (o.length) { const [l, k] = o[this.R() * o.length | 0]; q.line = l; q.s = l.s[k]; q.dir = k ? -1 : 1; } else { q.dir = -q.dir; q.s = clamp(q.s, 0, q.line.L); } }
    const p = this.at(q.line, q.s), h = q.dir > 0 ? p.h : p.h + Math.PI, want = q.aside > 0 ? q.line.kind === 1 ? 1.12 : Math.sign(q.side || 1) * (q.line.kind ? 1.1 : .62) : q.side; q.off += (want - q.off) * Math.min(1, dt * 2.2); q.tx = p.x + Math.cos(h) * q.off; q.tz = p.z - Math.sin(h) * q.off; q.goal = h;
    const m0 = this.near[0]; if (m0) { const X = q.tx - m0.x, Z = q.tz - m0.z, s = Math.sin(m0.h), c = Math.cos(m0.h), u = X * s + Z * c, l = X * c - Z * s; if (u > -1.5 && u < 3 + m0.v * 1.6 && Math.abs(l) < 1.05) { const k = (l < 0 ? -1 : 1) * (1.05 - Math.abs(l)); q.tx += c * k; q.tz -= s * k; } }   // out of the way of a bicycle
    q.pace = q.v; const dx = q.tx - q.x, dz = q.tz - q.z, l = Math.hypot(dx, dz), m = dt === 0 ? l : Math.min(l, (q.v + 1) * dt); if (l > .001) { q.x += dx / l * m; q.z += dz / l * m; } if (l > .5) q.goal = Math.atan2(dx, dz);
  }
  /** nobody near enough to be a danger while I cross? */
  clear(q) { return this.near.every(b => { const x = q.x - b.x, z = q.z - b.z, d = Math.hypot(x, z); return d > 9 + b.v * 5.5 || x * Math.sin(b.h) + z * Math.cos(b.h) < -3; }); }
  /** straight to a place; true when there */
  to(q, x, z, dt) { const dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz), m = q.v * 1.1 * dt; if (l < .25) return true; q.x += dx / l * Math.min(l, m); q.z += dz / l * Math.min(l, m); q.goal = Math.atan2(dx, dz); q.pace = q.v; return false; }
  /** the rider rings: people ahead step aside, look and wave */
  bell(me) { let n = 0; for (const q of this.c) { const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d > 32) continue; q.aside = 5; if (d < 24 && dx * Math.sin(me.h) + dz * Math.cos(me.h) > 0) { q.wave = 2.2; n++; } } return n; }
  /** me: { x, z, h, v }, cars: bodies with x, z, h, v */
  update(dt, me, cars) {
    this.near = [me, ...cars];
    this.clock -= dt; if (this.clock < 0) { this.clock = .3; if (this.c.length < this.n) for (let i = 0; i < 5; i++) this.spawn(me, 136 + this.R() * 36); }
    for (const c of this.signals.cross) { if (c.kind > 1) continue; if (c.who) { const q = c.who; if (q.gone || q.mode === 'stroll') { c.who = null; c.busy = false; c.rest = 9 + this.R() * 16; } continue; } if ((c.rest -= dt) > 0 || Math.hypot(c.x - me.x, c.z - me.z) > 165) continue; c.rest = 1.5; for (const q of this.c) { if (q.mode !== 'stroll' || q.line.kind !== 0) continue; const k = Math.hypot(q.x - c.ends[0][0], q.z - c.ends[0][1]) < Math.hypot(q.x - c.ends[1][0], q.z - c.ends[1][1]) ? 0 : 1; if (Math.hypot(q.x - c.ends[k][0], q.z - c.ends[k][1]) > 9) continue; c.who = q; q.cross = c; q.end = k; q.mode = 'go'; break; } }
    for (let i = this.c.length - 1; i >= 0; i--) {
      const q = this.c[i], dx = me.x - q.x, dz = me.z - q.z, D = Math.hypot(dx, dz); q.far = D; if (D > 182) { q.gone = true; this.c.splice(i, 1); continue; } q.wave = Math.max(0, q.wave - dt); q.aside = Math.max(0, q.aside - dt); if (q.line.kind === 1 && D < 9 + me.v * 3) q.aside = Math.max(q.aside, .6);
      if (q.mode === 'stroll') this.stroll(q, dt); else { q.inRoad = q.mode === 'cross'; const c = q.cross, A = c.ends[q.end], B = c.ends[1 - q.end];
        if (q.mode === 'go') { if (this.to(q, A[0], A[1], dt)) { q.mode = 'wait'; q.t = 0; } }
        else if (q.mode === 'wait') { q.pace = 0; q.t += dt; q.goal = Math.atan2(B[0] - A[0], B[1] - A[1]); c.busy = c.kind === 0; const safe = b => { const x = c.x - b.x, z = c.z - b.z, d = Math.hypot(x, z), near = x * Math.sin(b.h) + z * Math.cos(b.h) > -3; return !near || d > 9 + b.v * 3.4 || b.v < .5 && d > c.w * .3 + 1.6; }; if (q.t > .8 && (c.kind === 1 ? this.signals.walk(c.g) : safe(me) && cars.every(safe))) { q.mode = 'cross'; c.busy = true; } if (q.t > 60) q.mode = 'stroll'; }
        else if (this.to(q, B[0], B[1], dt)) { c.busy = false; let b = null, d = 12; for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) for (const [l, k] of this.grid.get(ck(q.x + u * CELL, q.z + w * CELL)) || []) { const e = Math.hypot(l.p[k * 2] - q.x, l.p[k * 2 + 1] - q.z); if (e < d) { d = e; b = [l, k]; } } if (b) { q.line = b[0]; q.s = b[0].s[b[1]]; q.dir = this.R() < .5 ? 1 : -1; q.off = q.side; } q.mode = 'stroll'; } }
      const turn = wrapA(q.goal - q.h); q.h += turn * Math.min(1, dt * 5); q.phase = (q.phase + q.pace * dt * 4.3) % 6.28318; q.gait = (q.gait ?? 1) + ((q.pace > .1 ? 1 : 0) - (q.gait ?? 1)) * Math.min(1, dt * 6);
      const y = this.height(q.x, q.z) + (q.line.kind === 0 && q.mode !== 'cross' ? .09 : .02); q.y = q.y === null || Math.abs(y - q.y) > .6 ? y : q.y + (y - q.y) * Math.min(1, dt * 14); q.lit += (this.light(q.x, q.z) - q.lit) * Math.min(1, dt * 5);
    }
  }
}
