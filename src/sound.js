// Everything you hear. Short sounds (bells, birds, cows, church, owl) are mixed once, away from the picture, and only played back; what
// never stops (wind, tyres, freewheel, motor, cars, rain) runs by itself and is steered a few times a second. Nothing here waits for a
// picture to be drawn, so a slow picture cannot be heard. The moos are real cows (CC0), all the rest is made here.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, STEP = .06, LEVEL = .9, RATE = 44100, Offline = () => window.OfflineAudioContext || window.webkitOfflineAudioContext, breath = () => new Promise(r => setTimeout(r));

/** a short sound mixed ahead of time, on the browser's own sound thread */
const bake = (rate, seconds, channels, build) => { const O = new (Offline())(channels, Math.ceil(seconds * rate), rate); build(O, O.destination); return O.startRendering(); };
/** noise whose end runs into its beginning without a seam. tilt 0: white, 1: pink-ish, deeper and softer */
function hiss(C, seconds, tilt, channels = 1) {
  const R = C.sampleRate, n = R * seconds | 0, x = R * .5 | 0, B = C.createBuffer(channels, n, R); for (let c = 0; c < channels; c++) { const d = B.getChannelData(c), a = new Float32Array(n + x); let p = 0, q = 0, r = 0, e = 0; for (let i = 0; i < n + x; i++) { const w = Math.random() * 2 - 1; if (tilt) { p = .99765 * p + w * .0990460; q = .963 * q + w * .2965164; r = .57 * r + w * 1.0526913; a[i] = (p + q + r + w * .1848) * .22; } else a[i] = w * .6; }
    for (let i = 0; i < n; i++) { if (i < x) { const f = i / x * Math.PI / 2; d[i] = a[i] * Math.sin(f) + a[n + i] * Math.cos(f); } else d[i] = a[i]; e += d[i] * d[i]; } e = .2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= e; } return B; }
/** the open air round a sound: a short decaying tail */
function room(O, seconds, wet, to) { const R = O.sampleRate, b = O.createBuffer(2, R * seconds | 0, R), v = O.createConvolver(), g = O.createGain(), i = O.createGain(), l = O.createBiquadFilter(); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < d.length; k++) { const t = k / d.length; d[k] = (Math.random() * 2 - 1) * Math.exp(-t * 6.5) * Math.min(1, k / (R * .012)); } } v.buffer = b; g.gain.value = wet; l.type = 'lowpass'; l.frequency.value = 5200; i.connect(to); i.connect(l).connect(v).connect(g).connect(to); return i; }
/** a whistled note that glides through the given pitches; rises and falls away without a corner */
function note(O, to, t, len, f, v, o = {}) {
  const a = O.createOscillator(), g = O.createGain(), n = 24, env = new Float32Array(n), up = o.up ?? .25; for (let i = 0; i < n; i++) { const x = i / (n - 1); env[i] = v * Math.min(1, Math.sin(Math.min(x / up, 1) * Math.PI / 2) ** 2) * (x > up ? Math.cos((x - up) / (1 - up) * Math.PI / 2) ** 1.3 : 1); } env[n - 1] = 0;
  a.frequency.setValueAtTime(f[0], t); f.slice(1).forEach((q, i) => a.frequency.exponentialRampToValueAtTime(q, t + len * (i + 1) / (f.length - 1))); if (o.shake) { const w = O.createOscillator(), d = O.createGain(); w.frequency.value = o.shake; d.gain.value = f[0] * (o.deep ?? .03); w.connect(d).connect(a.frequency); w.start(t); w.stop(t + len); }
  g.gain.value = 0; g.gain.setValueCurveAtTime(env, t, len); a.connect(g).connect(to); a.start(t); a.stop(t + len + .02); if (o.reed) note(O, to, t, len, f.map(x => x * 2), v * o.reed, { up, shake: o.shake, deep: o.deep });
}
/** a struck bell: partials that die away at their own pace */
const strike = (O, to, t, f, v, P) => { for (const [k, a, d] of P) { const o = O.createOscillator(), g = O.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .003); g.gain.setTargetAtTime(0, t + .003, d / 5); o.connect(g).connect(to); o.start(t); o.stop(t + d * 1.6); } };

/** birds one really hears in these lanes, each a phrase of its own: [name, seconds, loudness, the tune] */
const BIRDS = [
  ['great tit', 2.6, .20, (O, o) => { for (let i = 0; i < 5; i++) { note(O, o, .05 + i * .36, .13, [4350, 4250], .8); note(O, o, .22 + i * .36, .12, [3350, 3250], .7); } }],
  ['chiffchaff', 3.4, .16, (O, o) => { [0, 1, 0, 1, 1, 0, 1, 0, 0, 1].forEach((h, i) => note(O, o, .05 + i * .29, .11, h ? [5200, 4300, 4150] : [4500, 3700, 3550], .7, { up: .12 })); }],
  ['blackbird', 3.6, .24, (O, o) => { for (const [t, l, f] of [[.05, .22, [1900, 2250, 2100]], [.32, .30, [2500, 2050]], [.66, .16, [2300, 2650]], [.86, .42, [2150, 1750, 1850]], [1.34, .20, [2700, 2400]]]) note(O, o, t, l, f, .8, { reed: .10 }); for (let i = 0; i < 9; i++) note(O, o, 1.62 + i * .075, .06, [5200 + (i * 37 % 5) * 420, 4300 + (i * 53 % 7) * 330], .16); }],
  ['blackbird, answering', 3.2, .24, (O, o) => { for (const [t, l, f] of [[.05, .34, [2050, 2400, 2350]], [.44, .18, [1800, 1950]], [.66, .30, [2600, 2200, 2300]], [1.02, .36, [1950, 1650]]]) note(O, o, t, l, f, .8, { reed: .10 }); for (let i = 0; i < 7; i++) note(O, o, 1.46 + i * .085, .06, [6000 - (i * 29 % 5) * 380, 4700 + (i * 41 % 6) * 300], .14); }],
  ['robin', 3.4, .16, (O, o) => { let t = .05; [[.10, 6200, 5600], [.05, 4200, 4600], [.05, 4900, 4500], [.05, 4200, 4600], [.24, 5900, 3900], [.09, 3300, 3700], [.05, 5200, 5600], [.05, 5600, 5200], [.30, 4600, 3000], [.12, 6400, 5900], [.05, 3900, 4300], [.05, 4400, 4000], [.26, 3500, 2700]].forEach(([l, a, b], i) => { note(O, o, t, l, [a, b], .6); t += l + .035 + (i % 4 === 3 ? .16 : 0); }); }],
  ['wood pigeon', 7.2, .30, (O, o) => { for (const s of [0, 3.35]) for (const [t, l, f, v] of [[.05, .34, 470, .6], [.48, .62, 505, 1], [1.20, .48, 480, .8], [1.86, .26, 490, .7], [2.20, .34, 465, .6]]) note(O, o, s + t, l, [f * .97, f, f * .96], v, { up: .3, reed: .12, shake: 24, deep: .012 }); }],
  ['buzzard', 3.4, .15, (O, o) => { note(O, o, .05, .95, [2500, 3050, 2700, 2150], .8, { up: .12, reed: .25 }); note(O, o, 1.75, .8, [2450, 2900, 2600, 2100], .55, { up: .12, reed: .25 }); }]];
const OWL = (O, o) => { note(O, o, .05, .85, [760, 800, 770], .8, { up: .3, reed: .06 }); note(O, o, 2.9, .16, [730, 760], .4, { reed: .05 }); note(O, o, 3.35, 1.75, [740, 830, 800, 760], .9, { up: .45, reed: .06, shake: 13, deep: .035 }); };

export class Sound {
  muted = false; moos = []; birds = []; lanes = []; hushed = false; next = 0;
  /** the page is hidden or interrupted, and back again */
  pause() { const C = this.C; if (!C?.suspend) return; this.out.gain.setTargetAtTime(0, C.currentTime, .02); clearTimeout(this.nap); this.nap = setTimeout(() => C.suspend(), 130); }
  wake() { const C = this.C; if (!C) return; clearTimeout(this.nap); if (C.state !== 'running') C.resume(); this.out.gain.setTargetAtTime(this.muted ? 0 : LEVEL, C.currentTime + .03, .08); }
  mute(m) { this.muted = m; if (this.C) this.out.gain.setTargetAtTime(m ? 0 : LEVEL, this.C.currentTime, .05); }
  /** while the world stands still (menu, photograph, the end) nothing that moves is heard, and the birds sing on quietly */
  hush(on) { if (on === this.hushed || !this.C) return; this.hushed = on; const t = this.C.currentTime; this.move.gain.setTargetAtTime(on ? 0 : 1, t, on ? .07 : .18); this.life.gain.setTargetAtTime(on ? .45 : 1, t, .2); }

  /** everything that can be made before the first tap, in small portions, so that neither the start screen nor the start of a ride hitches */
  prepare() {
    return this.kit ||= (async () => {
      const O = new (Offline())(1, 1, RATE), kit = {}; kit.deep = hiss(O, 7, 1); await breath(); kit.white = hiss(O, 4, 0); await breath();
      // loose stones: many small knocks, never in step with the pictures
      const b = kit.stones = O.createBuffer(1, RATE * 3, RATE), d = b.getChannelData(0); for (let i = 0; i < 520; i++) { const a = Math.random() * d.length | 0, f = 900 + Math.random() * 3200, v = Math.random() ** 3 * .5, n = RATE * (.003 + Math.random() * .006) | 0; for (let j = 0; j < n * 4; j++) d[(a + j) % d.length] += v * Math.sin(j / RATE * f * 6.283) * Math.exp(-j / n) * Math.min(1, j / 12); if (i % 130 === 129) await breath(); }
      this.baked = this.mix(); return kit;
    })();
  }
  /** the first tap: browsers allow no sound before it. phone: ask for a steadier, slightly later sound */
  start(phone = matchMedia('(pointer:coarse)').matches, ctx = null) {
    if (this.C) { if (this.C.state !== 'running') this.wake(); return this.ready; } const C = this.C = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: phone ? 'playback' : 'balanced' }), G = this.G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = this.F = (type, f, q, to) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    // peaks are rounded off instead of turning everything down for a moment
    const soft = C.createWaveShaper(), k = new Float32Array(2049); for (let i = 0; i < k.length; i++) { const x = (i / 1024 - 1) * 1.6, a = Math.abs(x); k[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); } soft.curve = k; const into = G(1 / 1.6, soft); soft.connect(C.destination); this.out = G(0, into); this.out.gain.setTargetAtTime(this.muted ? 0 : LEVEL, C.currentTime + .02, .25); const low = F('highpass', 95, .5, this.out); this.move = G(1, low); this.life = G(1, F('highpass', 60, .5, this.out));
    return this.ready = this.prepare().then(kit => { this.build(kit); return this.baked; });
  }
  /** what never stops */
  build({ deep, white, stones }) {
    const { C, G, F } = this;
    const loop = (buf, chain, v = 0, to = this.move) => { const s = C.createBufferSource(), g = G(v, to); s.buffer = buf; s.loop = true; let e = s; for (const f of chain) { e.connect(f); e = f; } e.connect(g); s.start(0, Math.random() * buf.duration * .9); return { s, f: chain[0], g }; };
    this.breeze = loop(deep, [F('lowpass', 520, .1)], .05, this.life); this.wind = loop(deep, [F('lowpass', 420, .15)]); this.whistle = loop(deep, [F('bandpass', 1300, .5)]); this.tyre = loop(white, [F('bandpass', 1500, .45), F('lowpass', 4200, .1)]); this.rain = loop(white, [F('highpass', 1100, .1), F('lowpass', 7500, .1)], 0, this.life); this.drip = loop(deep, [F('bandpass', 700, .4)], 0, this.life);
    this.stones = loop(stones, [F('lowpass', 5200, .1)]);
    // the freewheel: a train of four slightly uneven ticks as one wave, so its pace is exact at any speed; the hub rings at fixed pitches
    { const N = 2048, re = new Float32Array(N), im = new Float32Array(N); for (const [at, v] of [[0, 1], [.253, .72], [.497, .90], [.752, .64]]) for (let n = 1; n < N; n++) { const w = v * Math.exp(-((n / 1300) ** 2)); re[n] += w * Math.cos(6.28319 * n * at); im[n] += w * Math.sin(6.28319 * n * at); } const o = C.createOscillator(), g = G(0, this.move); o.setPeriodicWave(C.createPeriodicWave(re, im)); o.frequency.value = 4; for (const [f, q, v] of [[2300, 5, .9], [3900, 7, .7], [6100, 6, .35]]) { const b = F('bandpass', f, q), a = G(v, g); o.connect(b).connect(a); } o.start(); this.pawls = { o, g }; }
    // the motor: a faint whirr that follows the legs, well below the wind and the tyres
    { const o = C.createOscillator(), o2 = C.createOscillator(), l = F('lowpass', 900, .3), g = G(0, this.move), a = G(.22, l), w = loop(deep, [F('bandpass', 1100, .9)], 0); o.setPeriodicWave(C.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, .34, .10, .05]))); o2.type = 'sine'; o.connect(l); o2.connect(a); l.connect(g); o.frequency.value = o2.frequency.value = 180; o.start(); o2.start(); this.motor = { o, o2, l, g, w }; }
    const engine = C.createPeriodicWave(new Float32Array(9), new Float32Array([0, .5, 1, .35, .55, .16, .24, .08, .10])); for (let i = 0; i < 3; i++) { const p = C.createStereoPanner ? C.createStereoPanner() : G(1), m = G(1, p), hum = G(0, m), l = F('lowpass', 260, .2, hum), o = C.createOscillator(); p.connect(this.move); o.setPeriodicWave(engine); o.frequency.value = 45; o.connect(l); o.start(); const far = F('lowpass', 2600, .1), r = loop(deep, [F('bandpass', 800, .3), far], 0, m); this.lanes.push({ p, o, hum, r, far, id: 0, gear: 2, d: 0, vr: 0, free: 0 }); }
  }
  /** one after the other, so that the start of a ride stays smooth */
  async mix() {
    const R = RATE; try {
      this.ding = await bake(R, 2.4, 2, (O, to) => { const o = room(O, 1.1, .10, to), P = [[1, 1, 1.5], [1.004, .5, 1.4], [2.74, .42, .8], [5.35, .16, .35], [8.1, .05, .15]]; for (const [t, v] of [[.004, .20], [.135, .26]]) strike(O, o, t, 1660, v, P); });
      await Promise.all(['513558', '513562', '513563'].map(async f => { try { const raw = await new (Offline())(1, 1, R).decodeAudioData(await (await fetch(`sound/${f}.mp3`)).arrayBuffer()), d = raw.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i += 3) pk = Math.max(pk, Math.abs(d[i])); let i = 0; while (i < d.length && Math.abs(d[i]) < pk * .3) i++; const from = Math.max(0, i / raw.sampleRate - .3), len = Math.min(4.6, raw.duration - from);   // field recordings: find how loud each is and where the cow begins, and give it soft ends
        this.moos.push(await bake(R, len + .8, 2, (O, to) => { const o = room(O, .9, .12, to), s = O.createBufferSource(), g = O.createGain(); s.buffer = raw; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.5 / pk, .09); g.gain.setValueAtTime(.5 / pk, Math.max(.1, len - .5)); g.gain.linearRampToValueAtTime(0, len); s.connect(g).connect(o); s.start(0, from, len); })); } catch { /* this one stays silent */ } }));
      for (const [name, len, v, tune] of BIRDS) this.birds.push({ name, v, b: await bake(R, len + .9, 2, (O, to) => tune(O, room(O, 1.0, .30, to))) });
      this.owl = await bake(R, 7, 2, (O, to) => OWL(O, room(O, 1.8, .5, to)));
      // six bells rung down the scale, three times, a little uneven, as ringers are
      this.peal = await bake(R, 13, 2, (O, to) => { const o = room(O, 2.2, .35, to), P = [[.5, .45, 5.5], [1, .8, 3.8], [1.19, .55, 3], [1.5, .22, 2.4], [2, .75, 2.2], [2.51, .20, 1.4], [3.01, .22, 1.1], [4.1, .10, .7]]; let t = .05; for (let r = 0; r < 3; r++) { [587, 523, 494, 440, 392, 349].forEach((f, i) => { strike(O, o, t + Math.random() * .022, f, .085 + i * .006, P); t += .30; }); if (r % 2) t += .30; } });
    } catch (e) { this.fault = String(e); }
  }
  /** play a ready sound: loudness, side -1..1, how dull distance makes it. Starts a moment ahead, never in the past */
  play(b, v, pan = 0, dull = 20000, to = this.life, delay = 0, rate = 1) { if (!b || !this.C) return null; const C = this.C, s = C.createBufferSource(), g = C.createGain(), l = C.createBiquadFilter(), p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); s.buffer = b; s.playbackRate.value = rate; l.type = 'lowpass'; l.frequency.value = Math.min(dull, C.sampleRate * .45); l.Q.value = .1; g.gain.value = v; if (p.pan) p.pan.value = clamp(pan, -1, 1); s.connect(l).connect(g).connect(p).connect(to); s.start(C.currentTime + .012 + delay); s.onended = () => p.disconnect(); return { s, g, l, p }; }
  bell() { this.play(this.ding, .85, .05, 20000, this.out); }
  /** pan -1..1, distance in metres. Never more than three cows at once */
  moo(pan, dist, rate = 1, delay = 0) { if (!this.C || !this.moos.length) return; const t = this.C.currentTime; this.lowing = (this.lowing || []).filter(x => x > t); if (this.lowing.length > 2) return; this.lowing.push(t + delay + 3.2); this.play(this.moos[Math.random() * this.moos.length | 0], .95 / (1 + dist / 18), pan, 9000 / (1 + dist / 40), this.life, delay, rate); }

  /** s: how the ride is going. Called with every picture, acts about sixteen times a second by the sound's own clock */
  update(s) {
    const C = this.C; if (!C || !this.motor) return; const t = C.currentTime; if (t < this.next) return; const dt = clamp(t - (this.was ?? t - STEP), .01, .5); this.was = t; this.next = t + STEP;
    const v = s.v, set = (p, x, k = .12) => { if (p.x !== undefined && Math.abs(p.x - x) < Math.abs(p.x) * .004 + 1e-5) return; p.x = x; p.setTargetAtTime(x, t + .005, k); };
    // the air: a breeze that is always there and swells now and then, and the wind of riding
    this.gust = (this.gust ?? 0) + dt; const g = .5 + .5 * Math.sin(this.gust * .37 + 1.3 * Math.sin(this.gust * .11)), fast = clamp(v / 17); set(this.breeze.g.gain, .05 + .05 * g, .8); set(this.breeze.f.frequency, 380 + 260 * g, .8); set(this.wind.g.gain, fast ** 1.7 * (.38 + .12 * g), .25); set(this.wind.f.frequency, 280 + fast * 900, .25); set(this.whistle.g.gain, clamp((v - 6) / 12) ** 2 * .16, .3);
    const rough = this.rough = (this.rough ?? 0) + ((s.rough ? 1 : 0) - (this.rough ?? 0)) * Math.min(1, dt * 5), wet = s.rain || 0, roll = clamp(v / 13) ** .8; set(this.tyre.g.gain, roll * (.050 + .030 * rough + .055 * wet)); set(this.tyre.f.frequency, 1500 - 800 * rough + 900 * wet, .25); set(this.stones.g.gain, roll * rough * .42); set(this.stones.s.playbackRate, .55 + clamp(v / 12) * .75, .2); set(this.rain.g.gain, wet * .11, .8); set(this.drip.g.gain, wet * .07, .8);
    // legs stop and start all the time; the ear should hear a rider, not a switch
    const legs = s.cadence > 5; this.still = legs ? 0 : (this.still || 0) + dt; if (legs) this.spin = (this.spin ?? s.cadence) + (s.cadence - (this.spin ?? s.cadence)) * Math.min(1, dt * 3.2); const hz = 105 + (this.spin ?? 60) * 2.1, m = clamp(s.motor / 420) ** .7, M = this.motor; set(M.o.frequency, hz, .1); set(M.o2.frequency, hz * 3, .1); set(M.l.frequency, 420 + 900 * m, .15); set(M.g.gain, m * .0025, .3); set(M.w.g.gain, m * .020, .3); set(M.w.f.frequency, hz * 5, .15);
    const coast = this.still > .16 && v > .7; set(this.pawls.o.frequency, Math.max(1.5, v / 2.1 * 28 / 4), .06); set(this.pawls.g.gain, coast ? .42 * (1 - .5 * clamp(v / 14)) : 0, coast ? .05 : .025);
    this.cars(s.cars || [], dt, t, set);
    // near a church the bells ring now and then, louder or softer as one rides by
    this.toll = (this.toll ?? 5) - dt; if (s.church < 360 && this.toll < 0 && this.peal && s.night < .6) { this.toll = 58; this.rung = { ...this.play(this.peal, 0, s.side || 0, 2500), till: t + 13 }; } if (this.rung) { if (t > this.rung.till) this.rung = null; else { set(this.rung.g.gain, .42 / (1 + (s.church / 85) ** 1.5), .4); set(this.rung.l.frequency, 900 + 5200 / (1 + s.church / 90), .4); if (this.rung.p.pan) set(this.rung.p.pan, clamp((s.side || 0) * .8, -1, 1), .4); } }
    this.bird = (this.bird ?? 1.2) - dt; if (this.bird < 0) { if (s.night > .55) { this.bird = 11 + Math.random() * 16; this.play(this.owl, .10 + Math.random() * .12, Math.random() * 1.6 - .8, 1800 + Math.random() * 2500); } else if (this.birds.length) { let i; do i = Math.random() * this.birds.length | 0; while (i === this.lastBird && this.birds.length > 1); this.lastBird = i; const b = this.birds[i], near = Math.random() ** 1.6; this.bird = (2.2 + Math.random() * 6) * (1 + wet * 1.5); this.play(b.b, b.v * (.16 + .62 * near), Math.random() * 1.7 - .85, 3000 + 9000 * near, this.life, 0, .97 + Math.random() * .06); } }
  }
  /** the three nearest vehicles, each on its own lane of sound until it has faded away */
  cars(list, dt, t, set) {
    for (const L of this.lanes) if (L.id && !list.some(c => c.id === L.id)) { L.id = 0; L.free = t + .6; set(L.r.g.gain, 0, .14); set(L.hum.gain, 0, .14); }
    for (const c of list) if (!this.lanes.some(L => L.id === c.id)) { const L = this.lanes.find(l => !l.id && l.free <= t); if (!L) continue; L.id = c.id; L.d = c.d; L.vr = 0; L.gear = clamp(Math.floor(c.v / 6.5), 0, 4); L.new = true; }
    for (const L of this.lanes) { const c = list.find(q => q.id === L.id); if (!c || !L.id) continue; const k = L.new ? .01 : .12; L.vr += ((c.d - L.d) / dt - L.vr) * Math.min(1, dt * 5); L.d = c.d; const n = 1 / (1 + (c.d / 6.5) ** 1.8), shift = 1 - clamp(L.vr, -25, 25) / 343;
      if (c.v > (L.gear + 1) * 6.5 + 1) L.gear++; else if (L.gear && c.v < L.gear * 6.5 - 1) L.gear--; const revs = 34 + (c.v - L.gear * 6.5 + 1) * 4.2 + clamp(c.a || 0) * 8;   // a gear is kept until it really has to change
      set(L.p.pan ?? L.r.g.gain, L.p.pan ? c.pan : 0, k); set(L.r.f.frequency, (380 + c.v * 34 + 420 * n) * shift, k); set(L.far.frequency, 700 + 4800 * n, k); set(L.o.frequency, revs * (c.van ? .8 : 1) * shift, L.new ? .01 : .16); set(L.r.g.gain, n * clamp(c.v / 13) ** 1.2 * .80, .12); set(L.hum.gain, n * (.10 + .10 * clamp((c.a || 0) / 1.5)) * (c.van ? 1.3 : 1), .14); L.new = false; }
  }
}
