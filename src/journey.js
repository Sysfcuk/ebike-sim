// What makes a ride worth riding twice: the climbs in it, the best time so far as a ghost, the places collected, three bells to earn.
// No drawing in here. Everything is kept on this device only.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const STEP = 25, get = (k, d) => { try { return JSON.parse(localStorage.getItem('udderly.' + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem('udderly.' + k, JSON.stringify(v)); } catch { /* private window */ } };
export const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

/** climbs of at least 28 m that average 3.5 % or more: [{ a, b, gain, grade, name }] */
export function findClimbs(route, spots = []) {
  const n = Math.floor(route.L / STEP), y = []; for (let i = 0; i <= n; i++) { let v = 0, w = 0; for (let j = -2; j <= 2; j++) { const s = (i + j) * STEP; if (s < 0 || s > route.L) continue; const g = Math.exp(-j * j / 3); v += route.at(s).y * g; w += g; } y.push(v / w); }
  const out = []; let lo = 0, hi = 0; const close = () => { let a = lo, b = hi; while (b - a > 6 && y[a + 4] - y[a] < 4 * STEP * .025) a++; while (b - a > 6 && y[b] - y[b - 4] < 4 * STEP * .02) b--; const gain = y[b] - y[a], len = (b - a) * STEP; if (gain >= 28 && len >= 250 && gain / len >= .035) out.push({ a: a * STEP, b: b * STEP, gain, len, grade: gain / len }); };
  for (let i = 1; i <= n; i++) { if (y[i] > y[hi]) hi = i; if (y[hi] - y[i] > Math.max(9, (y[hi] - y[lo]) * .22) || i === n) { close(); lo = hi = i; } else if (y[i] < y[lo] && hi <= lo + 1) lo = hi = i; if (y[i] < y[lo]) { lo = hi = i; } }
  const near = (s, r) => { let q = null, d = r; for (const o of spots) if (o.d < 260 && Math.abs(o.s - s) < d) { d = Math.abs(o.s - s); q = o; } return q; };
  return out.map((c, i) => { const q = near(c.b, 420) || near((c.a + c.b) / 2, 600); let steep = 0; for (let s = c.a; s < c.b - 50; s += 25) steep = Math.max(steep, (route.at(s + 50).y - route.at(s).y) / 50); return { ...c, n: i + 1, steep, name: q ? 'Climb to ' + q.n : i && i === out.length - 1 ? 'The last climb' : ['The first climb', 'The second climb', 'The third climb', 'The fourth climb'][i] || 'Climb ' + (i + 1) }; });
}

export class Journey {
  constructor(id, route, spots) {
    Object.assign(this, { id, route, spots }); this.places = spots.slice().sort((a, b) => a.s - b.s); this.climbs = findClimbs(route, spots); this.best = get('best.' + id, null); if (this.best && Math.abs(this.best.L - route.L) > 30) this.best = null; this.tops = get('climbs.' + id, {}); this.seen = new Set(get('seen.' + id, []).filter(n => this.places.some(o => o.n === n))); this.T = []; this.clean = false; this.log = []; this.now = null;
    const up = this.climbs.reduce((a, c) => a + c.gain, 0); this.par = Math.round((route.L / 6.9 + up * 1.15) / 15) * 15;   // seconds: a brisk ride with the motor in Turbo
  }
  /** a new start. clean: from the beginning, so that the time counts */
  start(clean) { this.T = []; this.clean = clean; this.log = []; this.now = null; this.reds = 0; this.fresh = 0; }
  /** the route was left or skipped: this ride's time no longer counts */
  spoil() { this.clean = false; this.now = null; }
  /** returns what happened: { climb } at the foot, { top } at the summit, or null */
  update(s, t) {
    const i = Math.floor(s / STEP); if (this.clean) while (this.T.length <= i) this.T.push(+t.toFixed(1)); let ev = null;
    if (!this.now) { const c = this.climbs.find(c => s >= c.a && s < c.a + 60 && !this.log.some(l => l.c === c)); if (c) { this.now = { c, t }; ev = { climb: c }; } }
    else if (s >= this.now.c.b) { const c = this.now.c, time = t - this.now.t, k = Math.round(c.a), was = this.tops[k]; this.now = null; const l = { c, time, was, best: !was || time < was - .5 }; this.log.push(l); if (l.best) { this.tops[k] = +time.toFixed(1); set('climbs.' + this.id, this.tops); } ev = { top: l }; }
    else if (s < this.now.c.a - 80) this.now = null; return ev;
  }
  /** seconds behind (+) or ahead (−) of the best ride at this place; null if there is none */
  gap(s, t) { const T = this.best?.T; if (!T || !this.clean) return null; const f = s / STEP, i = Math.floor(f); if (i >= T.length - 1) return null; return t - (T[i] + (T[i + 1] - T[i]) * (f - i)); }
  /** where the best ride was after t seconds: { s, v } */
  ghost(t) { const T = this.best?.T; if (!T || !this.clean) return null; let a = 0, b = T.length - 1; if (t >= T[b]) return null; while (b - a > 1) { const m = a + b >> 1; if (T[m] <= t) a = m; else b = m; } const d = Math.max(.2, T[b] - T[a]); return { s: (a + clamp((t - T[a]) / d)) * STEP, v: STEP / d }; }
  /** how near one has to come for a place to count: whoever rides past has been there */
  static reach(o) { return Math.max(o.t ? 210 : 110, Math.min(o.d + 130, 1000)); }
  /** a place is reached: true if it is new */
  stamp(o) { if (this.seen.has(o.n)) return false; this.seen.add(o.n); this.fresh++; set('seen.' + this.id, [...this.seen]); return true; }
  finish(t) { const was = this.best?.t ?? null, rec = this.clean && (was === null || t < was); if (rec) { this.best = { t: +t.toFixed(1), T: this.T.slice(), L: this.route.L, at: Date.now() }; set('best.' + this.id, this.best); } const b = new Set(get('bells.' + this.id, [])); if (this.clean) { b.add(1); if (t <= this.par) b.add(2); } if (this.places.length && this.seen.size >= this.places.length) b.add(3); set('bells.' + this.id, [...b]); return { was, rec, bells: b, gap: was === null ? null : t - was }; }
}
/** what is known about a ride before it is loaded, for the card on the start screen */
export const record = id => ({ bells: new Set(get('bells.' + id, [])), best: get('best.' + id, null)?.t ?? null, seen: get('seen.' + id, []).length });
