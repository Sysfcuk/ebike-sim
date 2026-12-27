// How good the picture is, how fast it runs, and keeping both steady while a phone warms up.
import { clamp } from './gl.js';
export const NAMES = ['Performance', 'Balanced', 'High', 'Ultra'];
/** mp: million pixels the world is drawn at, out: the canvas. near trees and bushes are built of leaves up to nt and nb metres */
export const PROFILES = [
  { mp: 1.0, out: 1.7, msaa: 2, cast: 1024, half: 42, taps: 1, ao: 0, contact: 0, glow: 0, ssr: 0, grass: 4500, nt: 50, nb: 24, T: 560, B: 190, walls: 380, net: 55 },
  { mp: 1.6, out: 3.0, msaa: 4, cast: 1536, half: 52, taps: 2, ao: 6, contact: 0, glow: 1, ssr: 0, grass: 8500, nt: 60, nb: 30, T: 640, B: 240, walls: 480, net: 75 },
  { mp: 2.6, out: 4.6, msaa: 4, cast: 2048, half: 58, taps: 4, ao: 8, contact: 1, glow: 1, ssr: 1, grass: 13000, nt: 70, nb: 38, T: 760, B: 320, walls: 600, net: 100 },
  { mp: 4.6, out: 8.3, msaa: 4, cast: 3072, half: 62, taps: 4, ao: 10, contact: 1, glow: 1, ssr: 1, grass: 20000, nt: 82, nb: 44, T: 820, B: 360, walls: 680, net: 120 },
];
/** what is given up, one step at a time, when a device cannot hold the pace even with fewer pixels */
const COOLER = [o => o, o => ({ ...o, contact: 0, ao: Math.min(o.ao, 6) }), o => ({ ...o, contact: 0, ao: Math.min(o.ao, 6), grass: o.grass * .55, taps: Math.min(o.taps, 2) }), o => ({ ...o, contact: 0, ao: 0, glow: 0, grass: o.grass * .4, taps: 1 })];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('udderly.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('udderly.' + k, JSON.stringify(v)); } catch { /* private window */ } } };

export class Quality {
  constructor(R, phone, force) {
    this.R = R; this.phone = phone; const g = this.gl = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); this.timer = g.getExtension('EXT_disjoint_timer_query_webgl2');
    this.guess = this.first(); const learned = store.get('auto'); this.auto = learned && learned.gpu === this.gpu ? clamp(learned.tier, 0, 3) : this.guess; this.pick = force ?? store.get('picture') ?? -1; this.goal = store.get('rate') || 60; this.heat = 0; this.scale = 1; this.hold = 0; this.wait = 20; this.good = 0; this.bad = 0; this.shown = [];
    this.raf = []; this.hz = this.fast = 60; this.cap = 999; this.n = 0; this.last = 0; this.cpu = 0; this.gpuMs = null; this.asked = []; this.log = []; this.win = { n: 0, late: 0, t: 0 }; this.ran = 0; this.battery = null; navigator.getBattery?.().then(b => { this.battery = b; this.b0 = b.level; }).catch(() => {});
  }
  /** a first guess from the name of the graphics chip; what the device then really does counts for more */
  first() { const s = this.gpu, a = +(s.match(/Adreno[^0-9]*(\d{3})/) || [])[1]; if (/SwiftShader|llvmpipe|Basic Render/i.test(s)) return 0; if (a) return a >= 800 ? 2 : a >= 730 ? 1 : 0; if (/Immortalis|Mali-G(7[1-9]\d|9\d\d)|Xclipse 9/i.test(s)) return 1; if (this.phone) return /Apple/i.test(s) && devicePixelRatio >= 3 ? 1 : 0; if (/RTX|Radeon RX|Apple M\d|Arc/i.test(s)) return 3; return /Apple/i.test(s) ? 2 : 1; }
  get tier() { return this.pick < 0 ? this.auto : this.pick; }
  get now() { return COOLER[this.heat]({ ...PROFILES[this.tier] }); }
  choose(i) { this.pick = i; store.set('picture', i); this.heat = 0; this.scale = 1; this.cap = 999; this.wait = 20; this.good = this.bad = 0; this.change?.(); }
  rate(f) { this.goal = f; this.cap = 999; store.set('rate', f); this.good = this.bad = 0; this.change?.(); }
  /** canvas pixels per css pixel, and the share of them the world is drawn at */
  sizes(W, H) { const o = PROFILES[this.tier], d = Math.min(devicePixelRatio || 1, Math.sqrt(o.out * 1e6 / (W * H))), s = Math.min(1, Math.sqrt(o.mp * 1e6 / (W * H * d * d))); return [d, s * this.scale]; }
  /** pictures a second to aim for: the wish, unless the device has shown that it will not go that fast */
  get pace() { return Math.min(this.goal, this.cap); }
  /** after a break: the phone may have cooled, or left its battery saver */
  fresh() { this.cap = 999; this.good = this.bad = 0; this.win = { n: 0, late: 0, t: 0 }; }
  /** called at every refresh of the screen; says whether to draw this time. idle: nothing moves much, so half the pace will do */
  due(now, idle) {
    const raw = now - this.prev; this.prev = now; if (raw > 0 && raw < 100) { this.raf.push(raw); if (this.raf.length > 90) this.raf.shift(); } if (++this.n % 45 === 0 && this.raf.length > 30) this.hz = clamp(1000 / [...this.raf].sort((a, b) => a - b)[this.raf.length >> 2], 24, 250); if (this.hz > this.fast + 3) this.fast = this.hz;
    const goal = idle ? 30 : this.pace, every = this.every = Math.max(1, Math.floor(this.hz / goal + .2)); this.turn = (this.turn || 0) + 1; if (this.turn < every) return false; this.turn = 0; return true;
  }
  begin() { this.t0 = performance.now(); const g = this.gl, x = this.timer; if (!x) return; if (this.asked.length) { const q = this.asked[0]; if (g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE)) { if (!g.getParameter(x.GPU_DISJOINT_EXT)) { const ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.gpuMs = this.gpuMs === null ? ms : this.gpuMs + (ms - this.gpuMs) * .15; } g.deleteQuery(q); this.asked.shift(); } } if (this.n % 6 === 0 && this.asked.length < 3) { this.q = g.createQuery(); g.beginQuery(x.TIME_ELAPSED_EXT, this.q); } }
  end() { if (this.q) { this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.asked.push(this.q); this.q = null; } const ms = performance.now() - this.t0; this.cpu += (ms - this.cpu) * .08; }
  /** after each picture. ms: since the one before */
  tick(ms, idle) {
    if (ms > 400) { this.win = { n: 0, late: 0, t: 0 }; return; } this.ran += ms / 1000; this.shown.push(ms); if (this.shown.length > 7200) this.shown.splice(0, 1200); if (idle) return;
    const w = this.win, want = 1000 / this.fast * Math.max(1, Math.floor(this.fast / this.pace + .2)), slowest = this.scale > .84 && !this.heat ? want : Math.max(want, 1000 / this.pace); w.n++; w.t += ms; if (ms > slowest * 1.45) w.late++; if (w.t < 1500) return; const late = w.late / w.n; this.win = { n: 0, late: 0, t: 0 }; if (this.ran < 5) return;   // the first seconds are always busy
    if (late > .12) { this.good = 0; if (++this.bad >= 2 || late > .6) { this.bad = 0; if (this.raised && this.ran - this.raised < 25) this.wait = Math.min(480, this.wait * 2); this.down(late); } }
    else { this.bad = 0; this.good += 1.5; const room = this.gpuMs === null || this.gpuMs < slowest * .62; if (this.good > this.wait && late < .02 && room && (this.scale < 1 || this.heat)) { this.good = 0; this.raised = this.ran; if (this.scale < 1) this.scale = Math.min(1, this.scale * 1.07); else this.heat--; this.change?.(); } }
  }
  down(late = .5) {
    if (late > .6 && this.pace > 60) this.cap = this.pace > 90 ? 90 : 60;                       // nowhere near: aim lower rather than spoil the picture
    else if (this.scale > .74) this.scale = Math.max(.72, this.scale * (late > .6 ? .86 : .92)); else if (this.heat < COOLER.length - 1) this.heat++; else if (this.scale > .56) this.scale *= .9;
    else if (late > .6 && this.pace > 30) { this.cap = 30; this.scale = 1; this.heat = 0; }        // less work changed nothing: the browser itself is holding back, as battery savers do
    else return; this.change?.(); }
  /** remember for next time how this device got on */
  learn() { if (this.pick >= 0 || this.ran < 150 || this.taught) return; this.taught = true; let t = this.auto; if (this.heat >= 2 || this.scale < .7) t--; else if (t < (store.get('auto')?.cap ?? 3) && !this.heat && this.scale === 1 && this.gpuMs !== null && this.gpuMs < 1000 / this.pace * .4) t++; const cap = t < this.auto ? t : store.get('auto')?.cap ?? 3; store.set('auto', { gpu: this.gpu, tier: clamp(t, 0, 3), cap: Math.max(0, cap) }); /* never climbs back to what was too much */ }
  figures(n = 1800) { const a = this.shown.slice(-n); if (a.length < 20) return null; const s = [...a].sort((x, y) => y - x), k = Math.max(1, Math.round(a.length / 100)), avg = q => q.reduce((x, y) => x + y, 0) / q.length; return { fps: 1000 / avg(a), low: 1000 / avg(s.slice(0, k)) }; }
}
