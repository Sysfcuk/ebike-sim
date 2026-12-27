// Wind, tyres, motor, freewheel, bell, a few birds: made here. The moos are real cows (CC0).
import { clamp } from './gl.js';
export class Sound {
  muted = false; moos = [];
  /** the page is hidden or interrupted, and back again */
  pause() { this.C?.suspend?.(); }
  wake() { if (this.C && this.C.state !== 'running') this.C.resume(); }
  start() {
    if (this.C) { this.C.resume(); return; } const C = this.C = new (window.AudioContext || window.webkitAudioContext)(); this.out = C.createGain(); this.out.gain.value = this.muted ? 0 : .8; const lim = C.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; this.out.connect(lim).connect(C.destination);
    const n = C.createBuffer(1, C.sampleRate * 4, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const loop = (type, f, q) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random() * 3); return { b, g }; }; this.wind = loop('lowpass', 400, .3); this.tyre = loop('bandpass', 900, .5); this.air = loop('bandpass', 2600, .4); this.air.g.gain.value = .006;
    this.motor = [1, 2.01].map((k, i) => { const o = C.createOscillator(), g = C.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 200 * k; g.gain.value = 0; o.connect(g).connect(this.out); o.start(); return { o, g, k }; });
    for (const f of ['513558', '513562', '513563']) fetch(`sound/${f}.mp3`).then(r => r.arrayBuffer()).then(b => C.decodeAudioData(b)).then(b => { // field recordings: find how loud each is and where the cow begins
      const d = b.getChannelData(0); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); let i = 0; while (i < d.length && Math.abs(d[i]) < pk * .3) i++; this.moos.push({ b, gain: .62 / pk, from: Math.max(0, i / b.sampleRate - .35) }); }).catch(() => { }); this.click = 0; this.bird = 2;
  }
  mute(m) { this.muted = m; if (this.C) this.out.gain.setTargetAtTime(m ? 0 : .8, this.C.currentTime, .05); }
  ping(f, t, d, v, type = 'sine') { const C = this.C, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d + .05); return o; }
  bell() { if (!this.C) return; const t = this.C.currentTime; for (const w of [0, .13]) for (const [k, v] of [[1, .12], [2.76, .06], [5.4, .03]]) this.ping(1980 * k * .8, t + w, .9 / k ** .4, v); }
  /** pan -1..1, distance in metres */
  moo(pan, dist, rate = 1, delay = 0) { if (!this.C || !this.moos.length) return; const C = this.C, s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), b = C.createBiquadFilter(); const m = this.moos[Math.random() * this.moos.length | 0]; s.buffer = m.b; s.playbackRate.value = rate; b.type = 'lowpass'; b.frequency.value = 9000 / (1 + dist / 40); g.gain.value = m.gain / (1 + dist / 22); p.pan.value = clamp(pan, -1, 1); s.connect(b).connect(g).connect(p).connect(this.out); s.start(C.currentTime + delay, m.from, 5); }
  update(dt, s) {
    if (!this.C) return; const t = this.C.currentTime, v = s.v, set = (p, x, k = .12) => p.setTargetAtTime(x, t, k); set(this.wind.g.gain, Math.min(.30, (v / 17) ** 2 * .34)); set(this.wind.b.frequency, 260 + v * 55); set(this.tyre.g.gain, clamp(v / 14) * (s.rough ? .10 : .03)); set(this.tyre.b.frequency, s.rough ? 520 : 1100);
    // passing cars: mostly tyres on tar, and a little engine
    this.lanes ||= [0, 1, 2].map(() => { const C = this.C, src = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(), o = C.createOscillator(), e = C.createGain(), p = C.createStereoPanner(); src.buffer = this.noise; src.loop = true; b.type = 'bandpass'; b.Q.value = .45; g.gain.value = e.gain.value = 0; o.type = 'sawtooth'; const lo = C.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 190; src.connect(b).connect(g).connect(p); o.connect(lo).connect(e).connect(p); p.connect(this.out); src.start(0, Math.random() * 3); o.start(); return { b, g, o, e, p, id: 0 }; });
    const list = s.cars || []; for (const L of this.lanes) if (!list.some(c => c.id === L.id)) L.id = 0; for (const c of list) if (!this.lanes.some(L => L.id === c.id)) { const L = this.lanes.find(l => !l.id); if (L) L.id = c.id; } for (const L of this.lanes) { const c = list.find(q => q.id === L.id); if (!c) { set(L.g.gain, 0, .2); set(L.e.gain, 0, .2); continue; } const n = 1 / (1 + (c.d / 6) ** 1.7); set(L.g.gain, n * clamp(c.v / 13) * .42, .1); set(L.b.frequency, 420 + c.v * 48 + 500 * n, .1); set(L.e.gain, n * (.05 + .07 * clamp(c.a / 1.5)), .1); set(L.o.frequency, (c.van ? 34 : 42) + (c.v % 6.5) * 7 + clamp(c.a) * 12, .12); set(L.p.pan, c.pan, .06); }
    const m = clamp(s.motor / 500); for (const q of this.motor) { set(q.o.frequency, (150 + s.cadence * 5.2) * q.k, .08); set(q.g.gain, Math.sqrt(m) * (q.k > 1.5 ? .022 : .040)); }
    if (s.cadence < 5 && v > .6) { this.click += dt * v * 11; if (this.click > 1) { this.click %= 1; this.ping(3200, t, .012, .02 + .015 * Math.random(), 'square'); } }
    this.bird -= dt; if (this.bird < 0) { this.bird = 1.5 + Math.random() * 6; const f = 2600 + Math.random() * 2200, n = 2 + Math.random() * 5 | 0; for (let i = 0; i < n; i++) { const o = this.ping(f, t + i * .13, .1, .022); o.frequency.setValueAtTime(f * (1 + Math.random() * .3), t + i * .13); o.frequency.exponentialRampToValueAtTime(f * (.8 + Math.random() * .5), t + i * .13 + .09); } }
  }
}
